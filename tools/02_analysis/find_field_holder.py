# -*- coding: utf-8 -*-
"""在 APK 的 dex field_ids / method proto 里找“哪个类持有 PublishPlusAlienation 类型”。
只解析 string_id / type_id / proto_id / field_id / method_id 的固定布局，不解析指令。
"""
import re
import struct
import sys
import zipfile

APK = r"C:/Users/Ming/Desktop/逆向抖音/抖音/40.6.apk"
TARGET = sys.argv[1] if len(sys.argv) > 1 else 'com/ss/ugc/aweme/PublishPlusAlienation'


def uleb(d, o):
    r = 0
    s = 0
    while True:
        b = d[o]
        o += 1
        r |= (b & 0x7f) << s
        if not b & 0x80:
            break
        s += 7
    return r, o


def parse(d):
    sid_size, sid_off = struct.unpack_from('<II', d, 0x38)
    tid_size, tid_off = struct.unpack_from('<II', d, 0x40)
    proto_size, proto_off = struct.unpack_from('<II', d, 0x48)
    fid_size, fid_off = struct.unpack_from('<II', d, 0x50)
    mid_size, mid_off = struct.unpack_from('<II', d, 0x58)

    def s(i):
        if i >= sid_size:
            return '?'
        (so,) = struct.unpack_from('<I', d, sid_off + i * 4)
        n, p = uleb(d, so)
        return d[p:p + n].decode('utf-8', 'ignore')

    types = [s(struct.unpack_from('<I', d, tid_off + i * 4)[0]) for i in range(tid_size)]

    target_idx = None
    for i, t in enumerate(types):
        if TARGET in t:
            target_idx = i
            break
    if target_idx is None:
        return None

    holders = []
    for i in range(fid_size):
        ci, ti, ni = struct.unpack_from('<HHI', d, fid_off + i * 8)
        if ti == target_idx:
            holders.append(('FIELD', types[ci], s(ni)))
    for i in range(mid_size):
        ci, pi, ni = struct.unpack_from('<HHI', d, mid_off + i * 8)
        if pi >= proto_size:
            continue
        (ret_i, par_off) = struct.unpack_from('<II', d, proto_off + pi * 12)
        if ret_i == target_idx:
            holders.append(('RET', types[ci], s(ni)))
        if par_off:
            n, p = uleb(d, par_off)
            for _ in range(n):
                ti2, p = uleb(d, p)
                if ti2 == target_idx:
                    holders.append(('PARAM', types[ci], s(ni)))
                    break
    return holders


def main():
    z = zipfile.ZipFile(APK)
    names = sorted([n for n in z.namelist() if re.match(r'classes\d*\.dex$', n)],
                   key=lambda x: (len(x), x))
    total = 0
    for n in names:
        d = z.read(n)
        try:
            h = parse(d)
        except Exception as e:
            print('ERR', n, e)
            continue
        if not h:
            continue
        for kind, cls, mem in h:
            print('%-6s %-70s %-30s %s' % (kind, cls[:70], mem[:30], n))
            total += 1
    print('TOTAL', total)


if __name__ == '__main__':
    main()
