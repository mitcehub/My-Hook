# -*- coding: utf-8 -*-
import io, os, re, json, urllib.parse

CAP = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture"
OUT = os.path.join(CAP, 'effect_path')
os.makedirs(OUT, exist_ok=True)
raw = io.open(os.path.join(CAP, 'lite_effect.txt'), encoding='utf-8', errors='replace').read()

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
io.open(os.path.join(OUT, 'body_%s.txt' % num), 'w', encoding='utf-8').write(body)
d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))
print('#%s fields=%d bytes=%d' % (num, len(d), len(body)))

print('\n=== 关键字段 ===')
for k in ['aweme_type', 'shoot_way', 'shoot_enter_from', 'shoot_enter_method',
          'follow_material_info', 'follow_shoot_property', 'follow_shoot_prop_id',
          'is_story', 'is_25_story', 'story_group_info',
          'stickers', 'anchor', 'anchor_business_type', 'creation_duration_info',
          'create_scale_type', 'publish_plus_alienation', 'item_duet', 'item_share',
          'download_type', 'publish_insert_tab', 'publish_tool_tag', 'clip_data',
          'content_source', 'creation_source_from', 'prop_selected_from', 'zip_url',
          'sticker_provider', 'edit_page_stickers', 'effect_id', 'prop_id']:
    v = d.get(k, '<MISSING>')
    print('%-26s = %s' % (k, v[:480]))

# 与 12 作品特征核对
print('\n=== 12 特征核对 ===')
print('follow_material_info 存在:', 'follow_material_info' in d)
print('aweme_type =', d.get('aweme_type', '无'))
print('create_scale_type =', d.get('create_scale_type', '无'))
print('shoot_way =', d.get('shoot_way'))

npath = os.path.join(CAP, 'uniques', 'body_2278_video.txt')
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
