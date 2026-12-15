# -*- coding: utf-8 -*-
import io, os, re, json, urllib.parse, hashlib

CAP = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture"
SRC = os.path.join(CAP, 'lite_4735b.txt')
OUT = os.path.join(CAP, 'forward_story')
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

num, body = items[0]
fn = os.path.join(OUT, 'body_%s.txt' % num)
io.open(fn, 'w', encoding='utf-8').write(body)
d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))
print('#%s fields=%d bytes=%d' % (num, len(d), len(body)))

print('\n=== 12 相关关键字段 ===')
for k in ['is_story', 'is_25_story', 'story_group_info', 'user_story_ttl', 'user_story_interactive',
          'stickers', 'edit_page_stickers', 'sticker_provider', 'edit_page_stickers',
          'anchor', 'anchor_business_type', 'creation_duration_info',
          'follow_material_info', 'follow_shoot_property', 'follow_shot_assets',
          'shoot_way', 'shoot_enter_from', 'shoot_enter_method', 'content_source',
          'creation_source_from', 'create_scale_type', 'publish_plus_alienation',
          'item_duet', 'item_share', 'download_type', 'publish_insert_tab',
          'aweme_type', 'is_image_publish', 'video_cnt', 'pic_cnt',
          'text', 'create_aweme_text', 'video_id', 'clip_data', 'publish_tool_tag']:
    v = d.get(k, '<MISSING>')
    print('%-26s = %s' % (k, v[:420]))

# 与普通视频 body_2278 对比
npath = os.path.join(CAP, 'uniques', 'body_2278_video.txt')
if os.path.exists(npath):
    n = dict(urllib.parse.parse_qsl(io.open(npath, encoding='utf-8').read(), keep_blank_values=True))
    print('\n[转发独有字段] %s' % ([k for k in d if k not in n]))
    print('[普通有而转发没有] %s' % ([k for k in n if k not in d]))

# 保存 json 子字段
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
