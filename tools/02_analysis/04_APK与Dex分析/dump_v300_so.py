# -*- coding: utf-8 -*-
"""提取 v300 的 librvault.so / classes.dex 中含业务关键词的字符串"""
import re
import struct
import zipfile

APK = r"C:\Users\Ming\Desktop\逆向抖音\搬运软件\系统设置-v300.0.apk"
KW = ('aweme', 'publish', 'param', 'story', 'exchange', 'alien', 'label', 'vault',
      'hook', 'gson', 'json', 'activity', 'share', 'scale', 'sticker', 'cover',
      'edit', 'create', 'sign', 'gorgon', 'x-', 'http', 'keys=', 'rparam', 'tjx')

z = zipfile.ZipFile(APK)


def printable(data, minlen=6):
    out = []
    cur = bytearray()
    for b in data:
        if 32 <= b < 127:
            cur.append(b)
        else:
            if len(cur) >= minlen:
                out.append(cur.decode('ascii'))
            cur = bytearray()
    if len(cur) >= minlen:
        out.append(cur.decode('ascii'))
    return out


for name in ('lib/arm64-v8a/librvault.so', 'assets/xposed_init'):
    if name not in z.namelist():
        continue
    print('=' * 30, name)
    ss = printable(z.read(name))
    hits = [s for s in ss if any(k in s.lower() for k in KW)]
    print('字符串总数 %d, 命中 %d' % (len(ss), len(hits)))
    seen = set()
    for s in hits:
        if s in seen:
            continue
        seen.add(s)
        print('  ', s[:150])
