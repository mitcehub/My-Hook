# -*- coding: utf-8 -*-
import io, re, sys
p = r'c:\Users\Ming\Desktop\逆向抖音\analysis\ui4.xml'
s = io.open(p, encoding='utf-8', errors='replace').read()
for m in re.finditer(r'<node[^>]*?/?>', s):
    t = m.group(0)
    if ('下一步' in t) or ('发作品' in t) or ('发布' in t) or ('草稿' in t):
        d = dict(re.findall(r'([\w-]+)="([^"]*)"', t))
        print(repr(d.get('text')), d.get('content-desc'), d.get('bounds'), d.get('clickable'))
