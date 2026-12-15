# -*- coding: utf-8 -*-
"""定位 video_labels / label_type 被哪些类.方法引用，判断它属于响应模型还是发布请求模型。"""
import re
import sys
import zipfile
import collections

sys.path.insert(0, r"C:\Users\Ming\Desktop\逆向抖音\analysis")
from dex_precise_xref import Dex  # noqa: E402

APK = r"C:/Users/Ming/Desktop/逆向抖音/抖音/40.6.apk"
FIELDS = ["video_labels", "label_type", "label_url", "video_label"]


def main():
    z = zipfile.ZipFile(APK)
    dexnames = sorted([n for n in z.namelist() if re.match(r"classes\d*\.dex$", n)],
                      key=lambda x: (len(x), x))
    xref = {f: collections.Counter() for f in FIELDS}
    for n in dexnames:
        data = z.read(n)
        try:
            dex = Dex(data)
        except Exception as e:
            print("skip", n, e)
            continue
        tgt = {}
        for f in FIELDS:
            if f in dex.sidx:
                tgt[dex.sidx[f]] = f
        if not tgt:
            continue
        for cls, mnm, co in dex.class_methods():
            try:
                refs = dex.method_string_refs(co)
            except Exception:
                continue
            for idx in refs:
                if idx in tgt:
                    xref[tgt[idx]][(cls, mnm, n)] += 1

    out = []
    for f in FIELDS:
        out.append("")
        out.append("### %s  (%d 处方法引用)" % (f, sum(xref[f].values())))
        for (cls, mnm, dex), cnt in sorted(xref[f].items(), key=lambda x: -x[1])[:25]:
            out.append("   %-70s %-30s %s" % (cls[:70], mnm[:30],
                                              dex.replace("classes", "c").replace(".dex", "")))
    txt = "\n".join(out)
    open(r"C:\Users\Ming\Desktop\逆向抖音\analysis\xref_video_labels.txt", "w",
         encoding="utf-8").write(txt)
    print(txt)


if __name__ == "__main__":
    main()
