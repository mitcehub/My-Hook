# -*- coding: utf-8 -*-
"""深度对比：A账号(那小子真帅,天然真12) vs B账号(麦麦田野,我们注入的12)
递归找字段差异，过滤用户态字段（登录视角不同导致的噪声）"""
import os, json
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "capture")

def load(n): return json.load(open(os.path.join(OUT, n), encoding="utf-8"))

A = load("web_posts_A.json")["aweme_list"][0]   # 那小子真帅 真12
B = [a for a in load("web_posts_B.json")["aweme_list"] if a.get("aweme_id")=="7718771942447086963"][0]  # 我们注入的12

# 用户态/会话态噪声字段（登录视角不同必然不同，忽略）
NOISE = {
    "user_favorite_status","user_like","user_digg","user_comment","user_share",
    "is_top","favorite_status","digg_status","follow_status","user_follow_status",
    "avatar_thumb_extra","avatar_larger_extra","cover_extra","has_hot_music",
    "hook_task","shoot_way",  # shoot_way 单独看
}

# —— 关注的转发语义字段（重点展开）——
def show(tag, o, keys):
    print("\n### %s ###" % tag)
    for k in keys:
        v = o.get(k, "__MISSING__")
        s = json.dumps(v, ensure_ascii=False) if not isinstance(v,str) else v
        if len(s) > 500: s = s[:500] + "...(len=%d)" % len(json.dumps(v,ensure_ascii=False))
        print("  %-28s = %s" % (k, s))

KEY = ["aweme_type","aweme_id","shoot_way","is_share_post","story_source_type",
       "share_from","share_from_user_id","create_scale_type","origin_type",
       "is_story","is_25_story","is_new_share","share_to_story_type","is_share_from_share",
       "follow_material_info","video_labels","music_id","misc_info",
       "interaction_stickers","sticker_text","related_review_content","text_extra",
       "label","preinstall_words","video","statistics","risk_infos","author"]

show("A 那小子真帅 真12号 aid=%s" % A.get("aweme_id"), A, KEY)
show("B 麦麦田野 注入12号 aid=%s" % B.get("aweme_id"), B, KEY)

# 顶层字段集合差异
ka, kb = set(A), set(B)
print("\n========== 顶层字段集合差异 ==========")
print("只在A(真12):", sorted(ka-kb))
print("只在B(注入):", sorted(kb-ka))

# 全字段值差异（1层，跳过噪声和大对象）
print("\n========== 同名字段标量差异（前120项）==========")
cnt = 0
for k in sorted(ka & kb):
    if k in NOISE: continue
    va, vb = A[k], B[k]
    if isinstance(va,(dict,list)) or isinstance(vb,(dict,list)): continue
    if va != vb:
        print("  %-34s A=%r  B=%r" % (k, va, vb))
        cnt += 1
        if cnt > 120: break
