# -*- coding: utf-8 -*-
import io, os, re, json, urllib.parse

CAP = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture"
SRC = os.path.join(CAP, 'lite_27145.txt')
OUT = os.path.join(CAP, 'text_publish')
os.makedirs(OUT, exist_ok=True)

raw = io.open(SRC, encoding='utf-8', errors='replace').read()
blocks = raw.split('=== #')
items = []
for b in blocks[1:]:
    head = b.split('\n', 1)[0]
    if 'POST' in head and 'create/aweme' in head and 'create_aweme_server_optimize_version' in head:
        m = re.search(r'--- bodylen=(\d+)\n', b)
        if not m:
            continue
        body = b[m.end():].split('\n=== #')[0].rstrip('\n')
        num = head.split(' ')[0]
        items.append((num, body))

print('blocks:', len(items))
for num, body in items:
    fn = os.path.join(OUT, 'body_%s.txt' % num)
    io.open(fn, 'w', encoding='utf-8').write(body)
    print(num, len(body))

if not items:
    raise SystemExit

num, body = items[0]
d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))
print('\n=== #%s : %d fields, %d bytes ===' % (num, len(d), len(body)))

old = dict(urllib.parse.parse_qsl(io.open(os.path.join(CAP, 'body_654.txt'), encoding='utf-8').read(), keep_blank_values=True))
new_only = [k for k in d if k not in old]
gone = [k for k in old if k not in d]
print('\n[仅文字发布有] %d: %s' % (len(new_only), ', '.join(new_only)))
print('[图文有而这里没有] %d: %s' % (len(gone), ', '.join(gone)))

keys = ['aweme_type', 'is_image_publish', 'pic_cnt', 'video_cnt', 'images', 'clip_data',
        'text', 'create_aweme_title', 'create_aweme_text', 'text_fonts', 'text_font_effect_ids',
        'has_text', 'is_long_text', 'is_text_mode', 'is_text_reading', 'text_copy_type',
        'caption_word_cnt', 'is_subtitled', 'create_scale_type', 'stickers', 'sticker_extra_info',
        'is_story', 'activity_video_type', 'content_source', 'creation_source_from',
        'shoot_way', 'shoot_enter_method', 'mixed_type', 'is_diy_prop', 'misc_info']
print('\n--- 关键值 ---')
for k in keys:
    v = d.get(k, '<MISSING>')
    print('%-24s = %s' % (k, v[:420]))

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
print('\nfield list:', ', '.join(d.keys()))
