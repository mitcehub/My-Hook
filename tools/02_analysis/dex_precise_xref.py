# -*- coding: utf-8 -*-
"""精确 DEX xref：字段字符串 -> 引用它的类.方法。
原理：
 1) 解析 string_ids，建立 string->index 映射
 2) 解析 proto_id/method_id/type_id/class_def，建立 code_off -> (class, method)
 3) 扫描每个 class 的所有 method code_item，找 const-string/op 引用的 string index
 4) 若该 string index 命中目标字段，则记录 (class, method)
这样得到"抖音哪个类的哪个方法真正使用了该参数字符串"。
"""
import zipfile, re, struct, collections, sys

APK = r"C:/Users/Ming/Desktop/逆向抖音/analysis/douyin-41.5.0.apk"
FIELDS = ["story_ttl", "is_story", "text_info", "user_declare_info", "is_edit_text",
          "charge_info", "shareInfo", "aweme_id", "aweme_type"]

def uleb(d, o):
    r = 0; s = 0
    while True:
        b = d[o]; o += 1; r |= (b & 0x7f) << s
        if not b & 0x80: break
        s += 7
    return r, o

class Dex:
    def __init__(self, d):
        self.d = d
        self.string_ids_off, = struct.unpack_from("<I", d, 0x38)
        self.string_ids_size, = struct.unpack_from("<I", d, 0x3c)
        self.type_ids_off, = struct.unpack_from("<I", d, 0x40)
        self.type_ids_size, = struct.unpack_from("<I", d, 0x44)
        self.proto_ids_off, = struct.unpack_from("<I", d, 0x48)
        self.method_ids_off, = struct.unpack_from("<I", d, 0x58)
        self.method_ids_size, = struct.unpack_from("<I", d, 0x5c)
        self.class_defs_off, = struct.unpack_from("<I", d, 0x60)
        self.class_defs_size, = struct.unpack_from("<I", d, 0x64)
        # string index -> decoded
        self.strings = []
        for i in range(self.string_ids_size):
            (so,) = struct.unpack_from("<I", d, self.string_ids_off + i*4)
            n, p = uleb(d, so)
            raw = d[p:p+n]
            try:
                s = raw.decode("utf-8")
            except:
                s = raw.decode("utf-8", "ignore")
            self.strings.append(s)
        self.sidx = {}
        for i, s in enumerate(self.strings):
            self.sidx.setdefault(s, i)
        # type index -> descriptor
        self.types = []
        for i in range(self.type_ids_size):
            (si,) = struct.unpack_from("<I", d, self.type_ids_off + i*4)
            self.types.append(self.strings[si] if si < len(self.strings) else str(si))
        # method index -> (class_desc, name)
        self.methods = []
        for i in range(self.method_ids_size):
            o = self.method_ids_off + i*8
            ci, ti, ni = struct.unpack_from("<HHI", d, o)
            cls = self.types[ci] if ci < len(self.types) else str(ci)
            nm = self.strings[ni] if ni < len(self.strings) else str(ni)
            self.methods.append((cls, nm))

    def parse_uleb128(self, o):
        return uleb(self.d, o)

    def class_methods(self):
        """yield (class_desc, method_name, code_off)"""
        d = self.d
        for i in range(self.class_defs_size):
            cd = self.class_defs_off + i*32
            (class_idx,) = struct.unpack_from("<I", d, cd)
            (co,) = struct.unpack_from("<I", d, cd+24)  # class_data_off at +24
            if not co: continue
            cls = self.types[class_idx] if class_idx < len(self.types) else str(class_idx)
            o = co
            sf, o = self.parse_uleb128(o)  # static_fields_size
            inf, o = self.parse_uleb128(o) # instance_fields_size
            dm, o = self.parse_uleb128(o)  # direct_methods_size
            vm, o = self.parse_uleb128(o)  # virtual_methods_size
            # skip encoded fields
            for _ in range(sf+inf):
                _, o = self.parse_uleb128(o)  # field_idx_diff
                _, o = self.parse_uleb128(o)  # access_flags
            prev = 0
            for mi in range(dm+vm):
                midx_diff, o = self.parse_uleb128(o)
                _, o = self.parse_uleb128(o)  # access
                cof, o = self.parse_uleb128(o)  # code_off
                prev += midx_diff
                if cof and prev < len(self.methods):
                    mcls, mnm = self.methods[prev]
                    yield cls, mnm, cof

    def method_string_refs(self, co):
        """解析 code_item，返回 const-string 引用的 string index 集合。
        code_item: registers_size(u2), ins(u2), outs(u2), tries(u2), debug_off(u4), insns_size(u4), insns..."""
        d = self.d
        insns_size, = struct.unpack_from("<I", d, co+12)
        p = co + 16
        refs = set()
        end = p + insns_size*2
        while p < end:
            op = d[p]
            # const-string 0x1a, const-string/jumbo 0x1b
            if op == 0x1a:
                idx, = struct.unpack_from("<H", d, p+2)
                refs.add(idx)
                p += 2  # +1 width handled below
            elif op == 0x1b:
                idx, = struct.unpack_from("<I", d, p+2)
                refs.add(idx)
                p += 2
            # simple width table for common ops (approx; enough to not skip const-string)
            w = OPW.get(op, 1)
            p += w*2
        return refs

# 简化的 dalvik 指令宽度表（16-bit units）
OPW = {}
def _initw():
    # width 1 (most 0x00-0x1f except const-string variants & const/jumbo)
    for op in range(0x00, 0x20): OPW[op] = 1
    OPW[0x1a] = 1; OPW[0x1b] = 1
    # 0x21-0x25 const* (literal, 1 unit for /4 etc but 2 for 0x21 const)
    OPW[0x21] = 2; OPW[0x22] = 3; OPW[0x23] = 2; OPW[0x24] = 2; OPW[0x25] = 2
    OPW[0x1c] = 2; OPW[0x1d] = 3; OPW[0x1e] = 2; OPW[0x1f] = 2  # const-class, monitor-enter, check-cast, instance-of
    # 0x44+ are mostly 1 unit for 12x/23x; invoke 35c/3rc vary
    for op in range(0x44, 0x79): OPW[op] = 1
    for op in [0x35,0x36,0x37,0x38]: OPW[op] = 1  # 23c
    OPW[0x6e]=2; OPW[0x6f]=2; OPW[0x70]=2; OPW[0x71]=2; OPW[0x72]=2; OPW[0x73]=2; OPW[0x74]=2; OPW[0x75]=2; OPW[0x76]=2; OPW[0x77]=2; OPW[0x78]=2
_initw()

def main():
    z = zipfile.ZipFile(APK)
    dexnames = sorted([n for n in z.namelist() if re.match(r"classes\d*\.dex$", n)],
                      key=lambda x: (len(x), x))
    # 每个字段 -> (class, method, dex) 计数
    xref = {f: collections.Counter() for f in FIELDS}
    field_idx = {}
    for f in FIELDS:
        field_idx[f] = None
    for n in dexnames:
        data = z.read(n)
        try:
            dex = Dex(data)
        except Exception as e:
            print("skip", n, e); continue
        # 目标 string index（在该 dex 内）
        tgt = {}
        for f in FIELDS:
            if f in dex.sidx:
                tgt[dex.sidx[f]] = f
        if not tgt: continue
        for cls, mnm, co in dex.class_methods():
            refs = dex.method_string_refs(co)
            for idx in refs:
                if idx in tgt:
                    f = tgt[idx]
                    xref[f][(cls, mnm, n)] += 1

    lines = []
    lines.append("=" * 80)
    lines.append("抖音 41.5.0 精确 XREF：篡改参数被哪些类/方法使用")
    lines.append("=" * 80)
    for f in FIELDS:
        lines.append("")
        lines.append("### %s  (%d 处方法引用)" % (f, sum(xref[f].values())))
        for (cls, mnm, dex), cnt in sorted(xref[f].items(), key=lambda x: -x[1])[:20]:
            lines.append("   %-62s %-28s %s" % (cls[:62], mnm[:28], dex.replace("classes", "c").replace(".dex", "")))
    txt = "\n".join(lines)
    open("douyin_param_xref.txt", "w", encoding="utf-8").write(txt)
    print(txt)

if __name__ == "__main__":
    main()
