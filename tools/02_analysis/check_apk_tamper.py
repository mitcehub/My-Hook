# -*- coding: utf-8 -*-
"""检查 APK 是否被重打包/篡改：
1) META-INF/MANIFEST.MF 里的 SHA-256-Digest 与真实文件内容是否一致（一致=签名后未改）
2) 是否有多余 dex / 可疑 so（frida、gadget、xposed、substrate）
3) 列出 META-INF 签名文件
"""
import base64
import hashlib
import re
import sys
import zipfile

APK = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\Ming\Desktop\逆向抖音\抖音\40.6.apk"
SUSPECT = ('frida', 'gadget', 'xposed', 'substrate', 'lspd', 'inlinehook', 'whale')

z = zipfile.ZipFile(APK)
names = z.namelist()
print('APK:', APK)
print('条目总数:', len(names))

dexes = [n for n in names if re.match(r'classes\d*\.dex$', n)]
sos = [n for n in names if n.startswith('lib/') and n.endswith('.so')]
print('dex 数:', len(dexes), '| so 数:', len(sos))

print('\n-- 可疑 so --')
bad = [s for s in sos if any(k in s.lower() for k in SUSPECT)]
print(bad if bad else '无')

print('\n-- META-INF --')
mi = [n for n in names if n.startswith('META-INF/')]
print(mi[:12])

mf = 'META-INF/MANIFEST.MF'
if mf not in names:
    print('\n!! 无 MANIFEST.MF')
    raise SystemExit

raw = z.read(mf).decode('utf-8', 'ignore')
entries = {}
cur = None
for line in raw.splitlines():
    m = re.match(r'^Name: (.+)$', line)
    if m:
        cur = m.group(1).strip()
        continue
    m = re.match(r'^SHA-256-Digest: (.+)$', line)
    if m and cur:
        entries[cur] = m.group(1).strip()
print('MANIFEST 记录条目数:', len(entries))

targets = [e for e in entries if e.endswith('.dex') or e.endswith('.so')
           or e == 'AndroidManifest.xml' or e == 'resources.arsc']
print('待校验:', len(targets))

ok = fail = 0
fails = []
for e in targets:
    if e not in names:
        fails.append(('MISSING', e))
        fail += 1
        continue
    h = hashlib.sha256(z.read(e)).digest()
    got = base64.b64encode(h).decode()
    if got == entries[e]:
        ok += 1
    else:
        fail += 1
        fails.append(('MISMATCH', e))

print('校验一致: %d  不一致: %d' % (ok, fail))
for f in fails[:15]:
    print('  ', f)

# CRC 对比：zip 条目 CRC 与 MANIFEST 无关，但重打包常改压缩参数
print('\n-- dex 实际大小 --')
for d in dexes:
    print('  %-16s %10d' % (d, z.getinfo(d).file_size))
