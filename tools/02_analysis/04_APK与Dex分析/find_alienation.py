# -*- coding: utf-8 -*-
"""在抓包日志里找 alienation 上下文（纯本地）"""
import re, sys, io, glob, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

files = glob.glob(r'c:\Users\Ming\Desktop\逆向抖音\analysis\capture\**\*.txt', recursive=True)
files += glob.glob(r'c:\Users\Ming\Desktop\逆向抖音\analysis\*.txt')
pat = re.compile(r'alienat\w*', re.I)
hit = 0
for fp in files:
    try:
        txt = open(fp, 'r', encoding='utf-8', errors='replace').read()
    except Exception:
        continue
    for m in pat.finditer(txt):
        s = max(0, m.start()-180); e = min(len(txt), m.end()+220)
        seg = txt[s:e].replace('\\n', ' ')
        print("\n[%s] ...%s..." % (os.path.basename(fp), seg))
        hit += 1
        if hit >= 25:
            print("\n... capped ...")
            sys.exit(0)
print("\ntotal shown:", hit)
