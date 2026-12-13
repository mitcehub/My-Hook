# -*- coding: utf-8 -*-
"""解析 ttnetKevaCookieStorage.blk，导出 .snssdk.com 域下的 cookie"""
import re, sys

path = sys.argv[1] if len(sys.argv) > 1 else r'analysis/ck.blk'
domain = sys.argv[2] if len(sys.argv) > 2 else '.snssdk.com'
d = open(path, 'rb').read()

out = {}
for m in re.finditer(rb'([A-Za-z0-9_.\-]+)\|/\|([A-Za-z0-9_]+)\|[01]', d):
    dom, name = m.group(1).decode(), m.group(2).decode()
    if dom != domain:
        continue
    tail = d[m.end():m.end() + 400]
    i = tail.find(b'\xac\xed\x00\x05')
    if i < 0:
        continue
    seg = tail[i:i + 400]
    j = seg.find(b't\x00', 10)
    if j < 0:
        continue
    n = int.from_bytes(seg[j + 2:j + 4], 'big')
    val = seg[j + 4:j + 4 + n].decode('utf-8', 'ignore')
    if name not in out:
        out[name] = val

for k, v in out.items():
    print('%s=%s' % (k, v))
