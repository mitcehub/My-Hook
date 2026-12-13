# -*- coding: utf-8 -*-
"""解析 hook_aweme_list 抓到的 FeedItemList JSON，导出作品级关键字段"""
import json, sys, datetime

F = sys.argv[1] if len(sys.argv) > 1 else r'C:\Users\Ming\Desktop\逆向抖音\analysis\aweme_list_dump.jsonl'
OUT = sys.argv[2] if len(sys.argv) > 2 else r'C:\Users\Ming\Desktop\逆向抖音\analysis\aweme_parsed.json'

def g(d, *path, default=None):
    cur = d
    for p in path:
        if not isinstance(cur, dict): return default
        cur = cur.get(p)
        if cur is None: return default
    return cur

def ts(t):
    try: return datetime.datetime.fromtimestamp(int(t)).strftime('%Y-%m-%d %H:%M')
    except: return str(t)

rows = []
seen = set()
for ln in open(F, encoding='utf-8', errors='ignore'):
    ln = ln.strip()
    if not ln or ln.startswith('###'): continue
    try: d = json.loads(ln)
    except: continue
    al = d.get('aweme_list') or []
    for a in al:
        aid = a.get('aweme_id')
        if not aid or aid in seen: continue
        seen.add(aid)
        mu = a.get('music') or {}
        vd = a.get('video') or {}
        st = a.get('statistics') or {}
        si = a.get('share_info') or {}
        author = a.get('author') or {}
        # 封面 URL
        cover = g(vd, 'cover', 'url_list') or []
        origin_cover = g(vd, 'origin_cover', 'url_list') or []
        dyn = g(vd, 'dynamic_cover', 'url_list') or []
        # 封面首图
        c0 = cover[0] if cover else (origin_cover[0] if origin_cover else '')
        # 音频原始来源
        owner = mu.get('owner') or {}
        rows.append({
            'aweme_id': aid,
            'create_time': ts(a.get('create_time')),
            'desc': (a.get('desc') or '')[:80],
            'is_story': a.get('is_story'),
            'story_ttl': a.get('story_ttl'),
            'is_24_story': a.get('is_24_story'),
            'is_25_story': a.get('is_25_story'),
            'original': a.get('original'),
            'is_use_music': a.get('is_use_music'),
            'is_share_post': a.get('is_share_post'),
            'share_from': a.get('share_from'),
            'share_title': (si.get('share_title') or '')[:60],
            'aweme_type': a.get('aweme_type'),
            'shoot_way': a.get('shoot_way'),
            'is_aigc_media': a.get('is_aigc_media'),
            'item_aigc_follow_shot': a.get('item_aigc_follow_shot'),
            'music_mid': mu.get('mid'),
            'music_id': mu.get('id'),
            'music_title': (mu.get('title') or '')[:60],
            'music_author': (mu.get('author') or '')[:60],
            'music_owner_nick': (owner.get('nickname') or '')[:40],
            'music_is_original': mu.get('is_original'),
            'music_original_music': bool(mu.get('original_music')),
            'music_play_url': bool(mu.get('play_url')),
            'cover_url': c0[-90:] if c0 else '',
            'cover_cnt': len(cover) + len(origin_cover),
            'dynamic_cover': bool(dyn),
            'author': (author.get('nickname') or '')[:30],
            'digg': st.get('digg_count'),
            'comment': st.get('comment_count'),
            'share': st.get('share_count'),
        })

json.dump(rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('total unique aweme:', len(rows))
print('saved:', OUT)
# 摘要表
print('\n%-12s %-17s %-6s %-6s %-6s %-6s %-22s %-18s' % ('id','time','story','orig','useMu','share','music_title','music_author'))
for r in rows:
    print('%-12s %-17s %-6s %-6s %-6s %-6s %-22s %-18s' % (
        r['aweme_id'], r['create_time'], r['is_story'], r['original'],
        r['is_use_music'], r['is_share_post'],
        str(r['music_title'])[:22], str(r['music_author'])[:18]))
