# -*- coding: utf-8 -*-
import io, re
s = io.open(r'c:\Users\Ming\Desktop\逆向抖音\analysis\ui2.xml', encoding='utf-8', errors='replace').read()
for m in re.finditer(r'<node[^>]*?/?>', s):
    t = m.group(0)
    if ('转发到日常' in t) or ('拍同款' in t) or ('同款' in t):
        d = dict(re.findall(r'([\w-]+)="([^"]*)"', t))
        print('text=%r desc=%r id=%s bounds=%s clickable=%s' % (
            d.get('text'), d.get('content-desc'), d.get('resource-id'), d.get('bounds'), d.get('clickable')))
