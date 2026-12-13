# -*- coding: utf-8 -*-
import io, os, re, json, hashlib, urllib.parse

CAP = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture"
SRC = os.path.join(CAP, 'lite_27145.txt')
OUT = os.path.join(CAP, 'uniques')
os.makedirs(OUT, exist_ok=True)

raw = io.open(SRC, encoding='utf-8', errors='replace').read()
blocks = raw.split('=== #')
seen = {}
order = []
for b in blocks[1:]:
    head = b.split('\n', 1)[0]
    if 'POST' not in head or 'create/aweme' not in head:
        continue
    m = re.search(r'--- bodylen=(\d+)\n', b)
    if not m:
        continue
    body = b[m.end():].split('\n=== #')[0].rstrip('\n')
    h = hashlib.md5(body.encode('utf-8')).hexdigest()[:8]
    num = head.split(' ')[0]
    if h not in seen:
        seen[h] = (num, body)
        order.append(h)

print('unique bodies:', len(seen))
for h in order:
    num, body = seen[h]
    d = dict(urllib.parse.parse_qsl(body, keep_blank_values=True))
    kind = []
    if d.get('is_image_publish') == 'true':
        kind.append('image')
    if d.get('is_new_text_mode') == '1':
        kind.append('newtext')
    if d.get('video_cnt', '0') not in ('0', ''):
        kind.append('video')
    if d.get('is_story') == '1':
        kind.append('story')
    tag = '+'.join(kind) or 'other'
    fn = os.path.join(OUT, 'body_%s_%s.txt' % (num, tag))
    io.open(fn, 'w', encoding='utf-8').write(body)
    print('\n#%s [%s] fields=%d bytes=%d -> %s' % (num, tag, len(d), len(body), os.path.basename(fn)))
    for k in ['aweme_type', 'is_image_publish', 'video_cnt', 'pic_cnt', 'is_new_text_mode',
              'is_story', 'create_scale_type', 'stickers', 'content_source', 'creation_source_from',
              'text', 'is_long_text', 'has_text']:
        print('   %-22s = %s' % (k, d.get(k, '<MISSING>')[:120]))
    cd = d.get('clip_data', '')
    print('   clip_data             = %s' % cd[:400])
