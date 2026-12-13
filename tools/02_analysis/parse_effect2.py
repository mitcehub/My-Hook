# -*- coding: utf-8 -*-
import io, os, re, json, urllib.parse

CAP = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture"
OUT = os.path.join(CAP, 'effect_path2')
os.makedirs(OUT, exist_ok=True)
raw = io.open(os.path.join(CAP, 'lite_effect2.txt'), encoding='utf-8', errors='replace').read()

items = []
for b in raw.split('=== #')[1:]:
    head = b.split('\n', 1)[0]
    if 'POST' not in head or 'create/aweme' not in head:
        continue
    m = re.search(r'--- bodylen=(\d+)\n', b)
    if not m:
        continue
    body = b[m.end():].split('\n=== #')[0].rstrip('\n')
    items.append((head.split(' ')[0], body))

print('create/aweme:', len(items))

seen = set()
for num, body in items:
    d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))
    sig = (d.get('aweme_type'), d.get('follow_material_info'), d.get('shoot_way'), len(d))
    print('#%s len=%d type=%s shoot_way=%s follow=%s stickers=%s' % (
        num, len(d), d.get('aweme_type'), d.get('shoot_way'),
        str(d.get('follow_material_info'))[:80], d.get('stickers')))
    if sig in seen:
        continue
    seen.add(sig)
    io.open(os.path.join(OUT, 'body_%s.txt' % num), 'w', encoding='utf-8').write(body)
    jd = os.path.join(OUT, 'json_%s' % num)
    os.makedirs(jd, exist_ok=True)
    for k, v in d.items():
        vv = v.strip()
        if (vv.startswith('{') or vv.startswith('[')) and len(vv) > 8:
            try:
                obj = json.loads(vv)
            except Exception:
                continue
            io.open(os.path.join(jd, re.sub(r'[^0-9A-Za-z_]', '_', k) + '.json'), 'w', encoding='utf-8').write(
                json.dumps(obj, ensure_ascii=False, indent=2))

# 打印最新一条（视频）的详细字段
if items:
    num, body = items[-1]
    d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))
    print('\n=== 最新 #%s (len=%d) ===' % (num, len(d)))
    for k in ['aweme_type', 'shoot_way', 'shoot_enter_from', 'shoot_enter_method',
              'follow_material_info', 'follow_shoot_property',
              'is_story', 'is_25_story', 'story_group_info',
              'stickers', 'edit_page_stickers', 'sticker_provider', 'zip_url',
              'anchor', 'anchor_business_type', 'creation_duration_info',
              'create_scale_type', 'publish_plus_alienation', 'item_duet', 'item_share',
              'download_type', 'publish_insert_tab', 'publish_tool_tag', 'clip_data',
              'content_source', 'creation_source_from', 'prop_selected_from',
              'video_id', 'music_id', 'text', 'create_aweme_text']:
        v = d.get(k, '<MISSING>')
        print('%-26s = %s' % (k, v[:480]))
    n = dict(urllib.parse.parse_qsl(io.open(os.path.join(CAP, 'uniques', 'body_2278_video.txt'),
                                            encoding='utf-8').read(), keep_blank_values=True))
    print('\n[本路径独有] %s' % sorted([k for k in d if k not in n]))
