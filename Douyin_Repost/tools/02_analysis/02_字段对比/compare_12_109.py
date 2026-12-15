# -*- coding: utf-8 -*-
"""对比 21-19 样本中 12 / 109 / 68 作品的 share/story 相关字段（纯本地分析）"""
import json, sys, io, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

SRC = r"c:\Users\Ming\.trae-cn\attachments\7133fb4f-caa5-4d38-bba6-d381d63bd907_f92dc0bc-e4f1-42f8-a64e-28cdd34cfa6d_新建 文本文档 (2).json"

with open(SRC, 'r', encoding='utf-8-sig') as f:
    data = json.load(f)

awemes = []
def walk(o):
    if isinstance(o, dict):
        if 'aweme_type' in o and ('aweme_id' in o or 'aid' in o):
            awemes.append(o)
        for v in o.values():
            walk(v)
    elif isinstance(o, list):
        for v in o:
            walk(v)
walk(data)

# 去重
seen = set(); uniq = []
for a in awemes:
    aid = str(a.get('aweme_id') or a.get('aid'))
    if aid in seen: continue
    seen.add(aid); uniq.append(a)

print("aweme count:", len(uniq))
from collections import Counter
print("types:", Counter(a.get('aweme_type') for a in uniq))

KEY_HINT = ('share', 'story', 'exchange', 'forward', 'repost', 'source', 'shoot_way',
            'follow_material', 'is_share', 'item_duet', 'item_share', 'download',
            'create_scale', 'video_label', 'anchor', 'stickers', 'mix', 'related')

def flat(o, prefix='', out=None, depth=0):
    if out is None: out = {}
    if depth > 4: return out
    if isinstance(o, dict):
        for k, v in o.items():
            p = prefix + '.' + k if prefix else k
            if isinstance(v, (dict, list)):
                flat(v, p, out, depth+1)
            else:
                out[p] = v
    elif isinstance(o, list):
        for i, v in enumerate(o[:3]):
            p = '%s[%d]' % (prefix, i)
            if isinstance(v, (dict, list)):
                flat(v, p, out, depth+1)
            else:
                out[p] = v
    return out

groups = {}
for a in uniq:
    t = a.get('aweme_type')
    groups.setdefault(t, []).append(a)

for t in sorted(groups, key=lambda x: (x is None, x)):
    rows = groups[t]
    print("\n" + "="*70)
    print("aweme_type=%s  n=%d" % (t, len(rows)))
    # 对每个作品提取关键字段，只打印非空/非默认
    for idx, a in enumerate(rows[:6]):
        aid = a.get('aweme_id') or a.get('aid')
        fl = flat(a)
        picks = {}
        for k, v in fl.items():
            kl = k.lower()
            if any(h in kl for h in KEY_HINT):
                sv = str(v)
                if sv not in ('', '0', 'None', '[]', '{}', 'False'):
                    picks[k] = sv[:160]
        print("\n-- #%d id=%s" % (idx, aid))
        for k in sorted(picks):
            print("   %s = %s" % (k, picks[k]))
