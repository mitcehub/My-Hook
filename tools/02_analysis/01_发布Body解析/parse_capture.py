# -*- coding: utf-8 -*-
import json, os, re, io, urllib.parse, sys

SRC = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture\lite_0.txt"
OUT = r"c:\Users\Ming\Desktop\逆向抖音\analysis\capture"
os.makedirs(OUT, exist_ok=True)

raw = io.open(SRC, 'r', encoding='utf-8', errors='replace').read()
blocks = raw.split('=== #')
targets = []
for b in blocks[1:]:
    head = b.split('\n', 1)[0]
    if 'create/aweme' in head:
        targets.append(b)

print('create/aweme blocks:', len(targets))

summary = []
for b in targets:
    head = b.split('\n', 1)[0]
    num = head.split(' ')[0]
    m = re.search(r'--- bodylen=(\d+)\n', b)
    if not m:
        print('no body', num); continue
    blen = int(m.group(1))
    body = b[m.end():]
    # 去掉尾部可能拼接的下一条记录
    body = body.split('\n=== #')[0]
    body = body.rstrip('\n')
    fn = os.path.join(OUT, 'body_%s.txt' % num)
    io.open(fn, 'w', encoding='utf-8').write(body)
    summary.append((num, blen, len(body), fn))
    print('saved', fn, 'bodylen=', blen, 'actual=', len(body))

if not summary:
    sys.exit(0)

num, blen, actual, fn = summary[0]
body = io.open(fn, 'r', encoding='utf-8').read()
pairs = urllib.parse.parse_qsl(body, keep_blank_values=True)
print('\n=== first request #%s : %d fields, %d bytes ===' % (num, len(pairs), len(body)))

# 字段规模排序
rows = []
for k, v in pairs:
    kind = 'text'
    vv = v.strip()
    if vv.startswith('{') or vv.startswith('['):
        try:
            json.loads(vv)
            kind = 'json'
        except Exception:
            kind = 'json(bad)'
    rows.append((len(v), k, kind, v))
rows.sort(reverse=True)

print('\n--- 按长度排序 Top 30 ---')
for ln, k, kind, v in rows[:30]:
    print('%-38s %-9s %7d  %s' % (k, kind, ln, v[:160].replace('\n', '\\n')))

print('\n--- 全部字段名 (%d) ---' % len(pairs))
print(', '.join(k for k, _ in pairs))

# JSON 字段单独落盘（美化）
jd = os.path.join(OUT, 'json_fields')
os.makedirs(jd, exist_ok=True)
cnt = 0
for k, v in pairs:
    vv = v.strip()
    if (vv.startswith('{') or vv.startswith('[')) and len(vv) > 8:
        try:
            obj = json.loads(vv)
        except Exception:
            continue
        safe = re.sub(r'[^0-9A-Za-z_]', '_', k)
        io.open(os.path.join(jd, safe + '.json'), 'w', encoding='utf-8').write(
            json.dumps(obj, ensure_ascii=False, indent=2))
        cnt += 1
print('\njson fields dumped:', cnt)
