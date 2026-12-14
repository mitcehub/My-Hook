# -*- coding: utf-8 -*-
"""查看目标字段在抖音 dex 中前后相邻的可读字符串，判断参数体系归属。"""
import zipfile, re

APK = r"C:/Users/Ming/Desktop/逆向抖音/analysis/douyin-41.5.0.apk"
FIELDS = ["story_ttl", "is_story", "text_info", "user_declare_info", "charge_info", "common_info"]

def printable_runs(data, lo, hi, minlen=4):
    """提取 [lo,hi) 区间内长度>=minlen的可读 ASCII/MUTF-8 串"""
    out = []
    pat = re.compile(rb"[\x20-\x7e]{%d,}" % minlen)
    for m in pat.finditer(data, lo, hi):
        s = m.group().decode("ascii", "ignore")
        out.append((m.start(), s))
    return out

def main():
    z = zipfile.ZipFile(APK)
    dexnames = sorted([n for n in z.namelist() if re.match(r"classes\d*\.dex$", n)],
                      key=lambda x: (len(x), x))
    for f in FIELDS:
        print("\n" + "=" * 78)
        print("### 字段:", f)
        print("=" * 78)
        shown = 0
        for n in dexnames:
            data = z.read(n)
            needle = f.encode()
            for m in re.finditer(re.escape(needle), data):
                lo = max(0, m.start() - 300)
                hi = min(len(data), m.end() + 300)
                runs = printable_runs(data, lo, hi, 5)
                ctx = " | ".join(s for _, s in runs)
                ctx = ctx[:400]
                print("  [%s @%d] %s" % (n.replace("classes", "c").replace(".dex", ""), m.start(), ctx))
                shown += 1
                if shown >= 6:
                    break
            if shown >= 6:
                break

if __name__ == "__main__":
    main()
