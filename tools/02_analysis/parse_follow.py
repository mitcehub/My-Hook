# -*- coding: utf-8 -*-
import io, os, re, json, urllib.parse

CAP = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture"
SRC = os.path.join(CAP, 'lite_follow.txt')
OUT = os.path.join(CAP, 'follow_shoot')
os.makedirs(OUT, exist_ok=True)

raw = io.open(SRC, encoding='utf-8', errors='replace').read()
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
if not items:
    raise SystemExit

for num, body in items:
    d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))
    print('\n#%s fields=%d bytes=%d' % (num, len(d), len(body)))

num, body = items[0]
fn = os.path.join(OUT, 'body_%s.txt' % num)
io.open(fn, 'w', encoding='utf-8').write(body)
d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))

print('\n=== 跟拍/12 关键字段 ===')
for k in ['aweme_type', 'shoot_way', 'shoot_enter_from', 'shoot_enter_method',
          'follow_material_info', 'follow_shoot_property', 'follow_shot_assets',
          'follow_shoot_prop', 'follow_shoot_effect', 'follow_shoot_prop_id',
          'is_story', 'is_25_story', 'story_group_info', 'user_story_ttl',
          'share_to_story_type', 'share_from', 'share_story_ui_info', 'is_new_share',
          'is_share_text', 'video_share_edit_status', 'story_source_type',
          'stickers', 'anchor', 'anchor_business_type', 'creation_duration_info',
          'create_scale_type', 'publish_plus_alienation', 'item_duet', 'item_share',
          'download_type', 'publish_insert_tab', 'publish_tool_tag', 'clip_data',
          'content_source', 'creation_source_from', 'music_id', 'video_id']:
    v = d.get(k, '<MISSING>')
    print('%-26s = %s' % (k, v[:460]))

# 与普通视频对比
npath = os.path.join(CAP, 'uniques', 'body_2278_video.txt')
if os.path.exists(npath):
    n = dict(urllib.parse.parse_qsl(io.open(npath, encoding='utf-8').read(), keep_blank_values=True))
    print('\n[本路径独有] %s' % sorted([k for k in d if k not in n]))
    print('[普通有而本路径没有] %s' % sorted([k for k in n if k not in d]))

jd = os.path.join(OUT, 'json_fields')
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
print('\njson dumped')
