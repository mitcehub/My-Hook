# -*- coding: utf-8 -*-
"""分析 create_scale_type f_h/f_w 的成因：与特效(follow_material_info)、视频尺寸/编码的相关性"""
import os, json
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "capture")
def load(n): return json.load(open(os.path.join(OUT, n), encoding="utf-8"))

def dig(o, path):
    for p in path.split("."):
        if not isinstance(o, dict): return None
        o = o.get(p)
    return o

def brief(v, n=120):
    s = json.dumps(v, ensure_ascii=False)
    return s if len(s) <= n else s[:n] + "..."

A = load("web_posts_A.json")["aweme_list"]
B = load("web_posts_B.json")["aweme_list"]

print("="*100)
print("A账号「那小子真帅」18条：create_scale_type vs 特效字段 vs 视频尺寸")
print("="*100)
print("%-20s %-7s %-38s %-14s %s" % ("aid","scale","follow_material_info","video(wxh)","bitrate/format"))
for a in A:
    scale = a.get("create_scale_type")
    fmi = a.get("follow_material_info")
    v = a.get("video") or {}
    w, h = v.get("width"), v.get("height")
    # 找 main 或 play_addr 里的 dpi
    br = None
    for key in ("bitrate_info","download_addr","play_addr"):
        b = v.get(key)
        if isinstance(b, dict) and b.get("data_size"):
            br = b.get("data_size"); break
    print("%-20s %-7s %-38s %-14s %s" % (
        a.get("aweme_id"), brief(scale,12), brief(fmi,36),
        "%sx%s"%(w,h), br))

print("\n" + "="*100)
print("分组统计：f_h 组 vs f_w 组 的特效值集合")
print("="*100)
for grp in ("f_h","f_w"):
    rows = [a for a in A if a.get("create_scale_type")==[grp]]
    print("\n[%s] 共%d条" % (grp, len(rows)))
    eff = {}
    for a in rows:
        fmi = a.get("follow_material_info") or {}
        if isinstance(fmi, str):
            try: fmi = json.loads(fmi)
            except: fmi = {}
        for k in ("edit_effect_list","shoot_effect_list"):
            for eid in (fmi.get(k) or []):
                eff[eid] = eff.get(eid,0)+1
        v = a.get("video") or {}
        print("  aid=%s size=%sx%s fmi=%s anchor=%s" % (
            a.get("aweme_id"), v.get("width"), v.get("height"),
            brief(fmi,70), bool(a.get("anchor_info"))))
    print("  特效id统计:", eff)

print("\n" + "="*100)
print("B账号「麦麦田野」注入12：特效/尺寸状态")
print("="*100)
for a in B:
    v = a.get("video") or {}
    print("  aid=%s scale=%s fmi=%s size=%sx%s" % (
        a.get("aweme_id"), a.get("create_scale_type"),
        a.get("follow_material_info"), v.get("width"), v.get("height")))

print("\n" + "="*100)
print("结论辅助：非12作品(若有)的 scale 值")
print("="*100)
non12 = [a for a in A+B if a.get("aweme_type")!=12]
print("  非12作品数:", len(non12))
