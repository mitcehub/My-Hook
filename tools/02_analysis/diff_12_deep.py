# -*- coding: utf-8 -*-
"""展开 A(真12) vs B(注入12) 的关键结构字段，确认两条子通道差异"""
import os, json
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "capture")
def load(n): return json.load(open(os.path.join(OUT, n), encoding="utf-8"))

Alist = load("web_posts_A.json")["aweme_list"]
Blist = load("web_posts_B.json")["aweme_list"]
A = Alist[0]
B = [a for a in Blist if a.get("aweme_id")=="7718771942447086963"]
B = B[0] if B else [a for a in Blist if a.get("aweme_id")=="7718771942447086963"]
if not B: B = Blist[0]

def dump(label, o, keys):
    print("\n##### %s #####" % label)
    for k in keys:
        v = o.get(k, "__MISSING__")
        s = json.dumps(v, ensure_ascii=False, indent=2) if not isinstance(v,str) else v
        print("\n--- %s ---\n%s" % (k, s[:2500]))

DEEP_A = ["is_share_post","follow_material_info","create_scale_type","original_anchor_type",
          "anchor_info","is_use_music","music_info","interaction_stickers","share_from",
          "group_id","category_da","vtag_search","original_images"]
DEEP_B = ["is_share_post","is_share_post_new","share_post_info","share_post_origin_item",
          "interaction_stickers","create_scale_type","is_use_music","music_info","share_from",
          "group_id","common_bar_info","recommend_chapter_info"]

print("="*30, "A = 那小子真帅 真12（拍同款/跟拍通道？）", "="*30)
dump("A aid=%s" % A.get("aweme_id"), A, DEEP_A)
print("\n" + "="*30, "B = 麦麦田野 注入12（转发通道）", "="*30)
B = [a for a in Blist if str(a.get("aweme_id",""))=="7718771942447086963"]
B = B[0] if B else Blist[0]
dump("B aid=%s" % B.get("aweme_id"), B, DEEP_B)

# A账号18条是否都是同一种子通道
print("\n\n########## A账号 18条 子通道一致性 ##########")
for a in Alist:
    print("  aid=%s share=%-5s follow_mat=%-6s scale=%-8s isticker=%-5s orig_anchor=%-5s anchor=%s" % (
        a.get("aweme_id"), a.get("is_share_post"),
        "Y" if a.get("follow_material_info") else "N",
        a.get("create_scale_type"),
        "Y" if a.get("interaction_stickers") else "N",
        a.get("original_anchor_type"),
        "Y" if a.get("anchor_info") else "N"))
