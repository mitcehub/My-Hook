# -*- coding: utf-8 -*-
"""对比两个账号抓取的 aweme/post 返回：找出 aweme_type=12 作品与 0 作品的字段差异"""
import os, json
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "capture")

def load(name):
    p = os.path.join(OUT, name)
    return json.load(open(p, encoding="utf-8"))

# —— 我们关注的字段（转发/来源/标签相关）——
FOCUS = [
    "aweme_type", "aweme_id", "desc", "create_time",
    "is_share_post", "shoot_way", "story_source_type", "share_from",
    "share_from_user_id", "is_story", "is_25_story", "is_new_share",
    "share_to_story_type", "is_share_from_share",
    "aweme_type_str", "label", "video_labels",
    "follow_material_info", "create_scale_type", "origin_type",
    "is_original", "原创类型", "is_top",
    "statistics", "video", "music", "text_extra", "interaction_stickers",
    "misc_info", "sticker_text", "related_review_content",
]

def brief(v):
    s = json.dumps(v, ensure_ascii=False)
    return s if len(s) <= 300 else s[:300] + "...(%d)" % len(s)

def dump_account(tag, data, only_ids=None):
    lst = data.get("aweme_list", [])
    print("\n========== 账号 %s : %d 条 ==========" % (tag, len(lst)))
    for a in lst:
        aid = a.get("aweme_id")
        if only_ids and aid not in only_ids:
            continue
        at = a.get("aweme_type")
        print("\n--- aid=%s aweme_type=%s ---" % (aid, at))
        print("  desc=%r create_time=%s" % (a.get("desc"), a.get("create_time")))
        for k in ["is_share_post","shoot_way","story_source_type","share_from",
                  "is_story","is_25_story","is_new_share","share_to_story_type",
                  "is_share_from_share","aweme_type_str","origin_type","is_original",
                  "follow_material_info","create_scale_type","label","video_labels",
                  "misc_info","sticker_text","related_review_content"]:
            if k in a:
                print("  %s = %s" % (k, brief(a[k])))
        # text_extra 里的 type15 / video_share_info
        te = a.get("text_extra") or []
        hits = [x for x in te if x.get("type") in (1, 15) or "video_share_info" in x or "share_from" in str(x)]
        if hits:
            print("  text_extra(hits) = %s" % brief(hits[:3]))
        # interaction_stickers
        ist = a.get("interaction_stickers")
        if ist:
            print("  interaction_stickers = %s" % brief(ist[:2]))
        # 作者
        au = a.get("author") or {}
        print("  author: nick=%r uid=%s sec_uid=%s" % (au.get("nickname"), au.get("uid"), (au.get("sec_uid") or "")[:30]))

def top_keys_diff(a, b):
    ka, kb = set(a.keys()), set(b.keys())
    print("\n  只在12号作品有的顶层字段:", sorted(ka - kb))
    print("  只在0号作品有的顶层字段:", sorted(kb - ka))

A = load("web_posts_A.json")
B = load("web_posts_B.json")

# 全部作品概览
for tag, data in [("A(YUeNfO)", A), ("B(y5VbiEH)", B)]:
    lst = data.get("aweme_list", [])
    print("\n===== %s 概览: status=%s has_more=%s 共%d条 =====" % (
        tag, data.get("status_code"), data.get("has_more"), len(lst)))
    for a in lst:
        print("  aid=%s type=%-3s nick=%-12r desc=%r" % (
            a.get("aweme_id"), a.get("aweme_type"),
            (a.get("author") or {}).get("nickname"), a.get("desc")))

# 12号作品 vs 0号作品 diff
target12 = "7718771942447086963"
b12 = None
b0 = None
for a in B.get("aweme_list", []):
    if a.get("aweme_id") == target12:
        b12 = a
    if a.get("aweme_type") == 0 and b0 is None:
        b0 = a

dump_account("B-12号", B, only_ids={target12})
if b0:
    dump_account("B-0号样本", B, only_ids={b0.get("aweme_id")})
if b12 and b0:
    top_keys_diff(b12, b0)
