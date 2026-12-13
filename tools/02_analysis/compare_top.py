# -*- coding: utf-8 -*-
"""逐作品对比顶层 share/story 字段（排除 share_post_origin_item 与噪声）"""
import json, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
SRC = r"c:\Users\Ming\.trae-cn\attachments\7133fb4f-caa5-4d38-bba6-d381d63bd907_f92dc0bc-e4f1-42f8-a64e-28cdd34cfa6d_新建 文本文档 (2).json"
data = json.load(open(SRC, 'r', encoding='utf-8-sig'))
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

def g(o, path):
    cur=o
    for p in path.split('.'):
        if isinstance(cur,list):
            try: cur=cur[int(p)]
            except: return None
        elif isinstance(cur,dict) and p in cur: cur=cur[p]
        else: return None
    return cur

FIELDS = [
 ('aweme_type','aweme_type'),
 ('shoot_way','shoot_way'),
 ('story_source_type','story_source_type'),
 ('share_from','share_from'),
 ('is_story','is_story'),
 ('is_25_story','is_25_story'),
 ('is_moment_story','is_moment_story'),
 ('story_ttl','story_ttl'),
 ('video_share_edit_status','video_share_edit_status'),
 ('follow_material_info','follow_material_info'),
 ('create_scale_type','create_scale_type'),
 ('item_aigc_follow_shot','item_aigc_follow_shot'),
 ('share_post_info','share_post_info'),
 ('has_origin','share_post_origin_item.aweme_id'),
 ('origin_type','share_post_origin_item.aweme_type'),
 ('origin_shoot','share_post_origin_item.shoot_way'),
 ('origin_follow','share_post_origin_item.follow_material_info'),
 ('duet','video_control.duet_info.fail_info.reason'),
 ('allow_duet','video_control.allow_duet'),
 ('allow_share','video_control.allow_share'),
 ('prevent_download','video_control.prevent_download_type'),
 ('visibility','status.visibility'),
 ('is_prohibited','status.is_prohibited'),
 ('private_status','status.private_status'),
 ('part_see','status.part_see'),
 ('video_labels','video_labels'),
 ('anchor_type','anchor_info.type'),
 ('media_type','media_type'),
 ('is_life_item','is_life_item'),
 ('item_title','item_title'),
 ('caption','caption'),
]

for a in sorted(us, key=lambda x: (str(x.get('aweme_type')), str(x.get('aweme_id')))):
    t=a.get('aweme_type'); aid=a.get('aweme_id') or a.get('aid')
    if t not in (12,109,0): continue
    print("\n" + "="*80)
    print("aweme_type=%s id=%s desc=%s" % (t, aid, str(a.get('desc'))[:40]))
    for label,path in FIELDS:
        v=g(a,path)
        if v is None: continue
        s=json.dumps(v,ensure_ascii=False) if isinstance(v,(dict,list)) else str(v)
        if s in ('','0','False','[]','{}') and label not in ('is_story','is_25_story','story_source_type','share_from','video_share_edit_status'):
            continue
        print("  %-22s = %s" % (label, s[:200]))
