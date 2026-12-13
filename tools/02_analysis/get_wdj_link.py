# -*- coding: utf-8 -*-
"""抓豌豆荚 40.6.0 页面里的 APK 直链"""
import re
import urllib.request

URL = 'https://www.wandoujia.com/apps/7461948/history_v400601'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

req = urllib.request.Request(URL, headers={'User-Agent': UA})
h = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')
print('html len', len(h))

apk = set(re.findall(r'https?://[^"\'\s<>]+\.apk[^"\'\s<>]*', h))
print('APK 直链:', len(apk))
for m in list(apk)[:10]:
    print('  ', m[:200])

cands = set(re.findall(r'https?://[^"\'\s<>]*(?:download|dl|apk)[^"\'\s<>]*', h))
print('可疑下载链接:', len(cands))
for m in list(cands)[:15]:
    print('  ', m[:200])

print('体积提示:', re.findall(r'3\d\d\.\d+MB', h)[:3])
print('版本提示:', re.findall(r'40\.6\.0', h)[:3])
