# -*- coding: utf-8 -*-
"""导出指定 dex 中所有“像表单参数名”的字符串"""
import re
import struct
import sys
import zipfile

APK = r"C:\Users\Ming\Desktop\逆向抖音\抖音\40.6.apk"
DEX = sys.argv[1] if len(sys.argv) > 1 else 'classes4.dex'
PAT = re.compile(r'^[a-z][a-z0-9_]{2,38}$')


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


z = zipfile.ZipFile(APK)
d = z.read(DEX)
sid_size, sid_off = struct.unpack_from('<II', d, 0x38)
out = set()
for i in range(sid_size):
    (so,) = struct.unpack_from('<I', d, sid_off + i * 4)
    n, p = uleb(d, so)
    if n == 0 or n > 60:
        continue
    try:
        s = d[p:p + n].decode('utf-8')
    except Exception:
        continue
    if PAT.match(s):
        out.add(s)

print(DEX, '候选参数名:', len(out))
KEY = ('type', 'info', 'uri', 'url', 'id', 'mode', 'flag', 'enable', 'ignore',
       'visibility', 'prop', 'meta', 'cover', 'video', 'text', 'music', 'sticker',
       'scale', 'declare', 'permission', 'download', 'share', 'duet', 'mixed')
hits = sorted([s for s in out if any(k in s for k in KEY)])
print('过滤后:', len(hits))
for s in hits:
    print(s)
