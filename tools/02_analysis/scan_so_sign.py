# -*- coding: utf-8 -*-
"""扫描 APK 内所有 arm64 so，定位签名相关字符串宿主库（纯静态，流式解压）"""
import zipfile, sys, os

apk = sys.argv[1] if len(sys.argv) > 1 else 'douyin-41.5.0.apk'
keys = [b'x-gorgon', b'X-Gorgon', b'xgorgon', b'x-ladon', b'X-Ladon',
        b'x-argus', b'X-Argus', b'x-khronos', b'X-Khronos', b'x-ss-stub',
        b'getXGorgon', b'Gorgon', b'Ladon', b'Argus', b'medusa', b'Medusa',
        b'TTEncrypt', b'ttEncrypt']
results = {}
with zipfile.ZipFile(apk) as z:
    so_list = [n for n in z.namelist() if n.startswith('lib/arm64-v8a/') and n.endswith('.so')]
    print('arm64 so count:', len(so_list))
    for name in so_list:
        try:
            data = z.read(name)
        except Exception:
            continue
        hits = {}
        for k in keys:
            c = data.count(k)
            if c:
                hits[k.decode('ascii', 'ignore')] = c
        if hits:
            results[name] = (len(data), hits)

def score(item):
    _, (sz, hits) = item
    return sum(hits.values())

print('\n=== so hits (sorted) ===')
for name, (sz, hits) in sorted(results.items(), key=score, reverse=True)[:40]:
    print('%-45s %8dKB  %s' % (os.path.basename(name), sz // 1024, hits))
