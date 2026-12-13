# -*- coding: utf-8 -*-
"""流式扫描 APK 内所有 dex 的明文字符串（不反编译），定位关键词所在 dex 与上下文。"""
import zipfile, re, sys, io, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
APK = r"c:\Users\Ming\Desktop\逆向抖音\抖音\40.6.apk"

KEYS = [b'alienation', b'story/aweme/exchange', b'publish_plus_alienation',
        b'video_share_edit_status', b'share_post_origin_item', b'follow_material_info',
        b'is_share_post', b'story_source_type']

# 提取 dex 中可打印 ASCII 串（长度>=5）
STR_RE = re.compile(rb'[\x20-\x7e]{5,}')

def main():
    z = zipfile.ZipFile(APK)
    dex_names = [n for n in z.namelist() if n.endswith('.dex')]
    print("dex count:", len(dex_names))
    hits = {k: [] for k in KEYS}
    ctx = {k: [] for k in KEYS}
    for di, name in enumerate(dex_names):
        data = z.read(name)
        low = data.lower()
        for k in KEYS:
            kl = k.lower()
            pos = 0
            cnt = 0
            while True:
                p = low.find(kl, pos)
                if p < 0: break
                cnt += 1
                if len(ctx[k]) < 12:
                    s = max(0, p-90); e = min(len(data), p+len(k)+120)
                    seg = data[s:e]
                    # 只保留可打印部分
                    txt = ''.join(chr(c) if 32 <= c < 127 else '.' for c in seg)
                    ctx[k].append((name, txt))
                pos = p + len(kl)
                if cnt > 5000: break
            if cnt:
                hits[k].append((name, cnt))
        if (di+1) % 10 == 0:
            print("  scanned %d/%d" % (di+1, len(dex_names)), flush=True)

    print("\n===== 命中统计 =====")
    for k in KEYS:
        print("\n### %s" % k.decode())
        if not hits[k]:
            print("   (无)")
        else:
            for n, c in hits[k][:20]:
                print("   %s x%d" % (n, c))
        for n, txt in ctx[k][:6]:
            print("   [%s] ...%s..." % (n, txt[:260]))

if __name__ == '__main__':
    main()
