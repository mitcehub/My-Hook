# -*- coding: utf-8 -*-
"""分账号解析 FeedItemList，对比作品类型/音频/封面"""
import json, collections, datetime

F = r'C:\Users\Ming\Desktop\逆向抖音\analysis\aweme_list_dump.jsonl'

def ts(t):
    try: return datetime.datetime.fromtimestamp(int(t)).strftime('%Y-%m-%d %H:%M')
    except: return str(t)

accounts = collections.defaultdict(dict)
seq_order = []
for ln in open(F, encoding='utf-8', errors='ignore'):
    ln = ln.strip()
    if not ln or ln.startswith('###'): continue
    try: d = json.loads(ln)
    except: continue
    for a in d.get('aweme_list', []):
        aid = a.get('aweme_id')
        if not aid: continue
        au = a.get('author') or {}
        nick = au.get('nickname') or '?'
        if aid in accounts[nick]: continue
        accounts[nick][aid] = a
        seq_order.append((nick, aid, a.get('create_time')))

print('=== 账号作品数 ===')
for nick, aws in accounts.items():
    print(f'{nick}: {len(aws)} 个作品')

for nick, aws in accounts.items():
    print(f'\n{"="*70}\n账号: {nick}  (共 {len(aws)})\n{"="*70}')
    aweme_t = collections.Counter(a.get('aweme_type') for a in aws.values())
    media_t = collections.Counter(a.get('media_type') for a in aws.values())
    story_src = collections.Counter(a.get('story_source_type') for a in aws.values())
    alienation = collections.Counter(str((a.get('publish_plus_alienation') or {}).get('alienation_type')) for a in aws.values())
    music_auth = collections.Counter(((a.get('music') or {}).get('author') or '')[:30] for a in aws.values())
    share_from = collections.Counter(str(a.get('share_from')) for a in aws.values())
    cover_empty = sum(1 for a in aws.values() if not ((a.get('video') or {}).get('cover') or {}).get('url_list'))
    vlabels = collections.Counter()
    for a in aws.values():
        for lb in a.get('video_labels') or []:
            vlabels[lb.get('label_type')] += 1
    print(f'  aweme_type 分布: {dict(aweme_t)}')
    print(f'  media_type 分布: {dict(media_t)}')
    print(f'  story_source_type: {dict(story_src)}')
    print(f'  alienation_type: {dict(alienation)}')
    print(f'  音乐作者: {dict(music_auth)}')
    print(f'  share_from: {dict(share_from)}')
    print(f'  封面为空的作品数: {cover_empty}/{len(aws)}')
    print(f'  video_labels label_type: {dict(vlabels)}')
    print(f'\n  {"id":<21}{"时间":<18}{"atype":<7}{"mtype":<7}{"story":<7}{"音乐作者":<22}{"封面":<6}{"全景标"}')
    for aid, a in sorted(aws.items(), key=lambda x: -(x[1].get('create_time') or 0)):
        mu = a.get('music') or {}
        cover = (a.get('video') or {}).get('cover') or {}
        cv = '空' if not cover.get('url_list') else str(len(cover['url_list']))
        pano = sum(1 for lb in (a.get('video_labels') or []) if lb.get('label_type') == 2)
        print(f'  {aid:<21}{ts(a.get("create_time")):<18}{str(a.get("aweme_type")):<7}{str(a.get("media_type")):<7}{str(a.get("story_source_type")):<7}{str((mu.get("author") or "")[:20]):<22}{cv:<6}{pano}')
