# -*- coding: utf-8 -*-
"""检查 12/109 作品：作者是谁、share_from 原作品的作者是谁"""
import json, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
SRC = r"c:\Users\Ming\.trae-cn\attachments\7133fb4f-caa5-4d38-bba6-d381d63bd907_f92dc0bc-e4f1-42f8-a64e-28cdd34cfa6d_新建 文本文档 (2).json"
data = json.load(open(SRC,'r',encoding='utf-8-sig'))
aw=[]
def walk(o):
    if isinstance(o,dict):
        if 'aweme_type' in o and ('aweme_id' in o or 'aid' in o): aw.append(o)
        for v in o.values(): walk(v)
    elif isinstance(o,list):
        for v in o: walk(v)
walk(data)
seen=set(); us=[]
for a in aw:
    aid=str(a.get('aweme_id') or a.get('aid'))
    if aid in seen: continue
    seen.add(aid); us.append(a)

print("idx type id | 本作品作者 | share_from | 原作品作者 | 原作品 desc")
for a in us:
    t=a.get('aweme_type')
    if t not in (12,109): continue
    me=(a.get('author') or {}).get('nickname')
    org=a.get('share_post_origin_item') or {}
    oa=(org.get('author') or {}).get('nickname')
    print("%s | %s | %s | %s | %s" % (
        t, me, a.get('share_from'), oa, str(org.get('desc'))[:30]))

# 建立 id->author 映射（JSON 里所有作品）
print("\n--- share_from 是否就是本账号自己的作品 ---")
id2author={}
for a in us:
    aid=str(a.get('aweme_id') or a.get('aid'))
    id2author[aid]=(a.get('author') or {}).get('nickname')
for a in us:
    if a.get('aweme_type') not in (12,109): continue
    sf=str(a.get('share_from'))
    print("type=%s share_from=%s -> 在本JSON中作者=%s" % (
        a.get('aweme_type'), sf, id2author.get(sf, '（不在本 JSON / 他人作品）')))
