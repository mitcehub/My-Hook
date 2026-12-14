# -*- coding: utf-8 -*-
"""那小子真帅(aweme_type=12) vs 木可可(109) 全字段递归 diff。
输出：仅 A 有 / 仅 B 有 / 两边都有但值不同（值域对比）。
"""
import json
import collections

F = r'C:\Users\Ming\Desktop\逆向抖音\analysis\aweme_list_dump.jsonl'
A_NICK, B_NICK = '那小子真帅', '木可可'
SKIP = {'aweme_id', 'create_time', 'desc', 'statistics', 'author', 'music', 'video',
        'share_url', 'share_info', 'text_extra', 'cha_list', 'video_text', 'image_infos'}


def flat(o, prefix='', out=None, depth=0):
    if out is None:
        out = {}
    if depth > 3:
        return out
    if isinstance(o, dict):
        for k, v in o.items():
            p = prefix + '.' + k if prefix else k
            if isinstance(v, (dict, list)):
                flat(v, p, out, depth + 1)
            else:
                out[p] = v
    elif isinstance(o, list):
        for i, v in enumerate(o[:2]):
            p = prefix + '[' + str(i) + ']'
            if isinstance(v, (dict, list)):
                flat(v, p, out, depth + 1)
            else:
                out[p] = v
    return out


accounts = collections.defaultdict(dict)
for ln in open(F, encoding='utf-8', errors='ignore'):
    ln = ln.strip()
    if not ln or ln.startswith('###'):
        continue
    try:
        d = json.loads(ln)
    except Exception:
        continue
    for a in d.get('aweme_list', []):
        nick = (a.get('author') or {}).get('nickname')
        if nick in (A_NICK, B_NICK):
            accounts[nick][a.get('aweme_id')] = a

A = [flat(a) for a in accounts[A_NICK].values()]
B = [flat(a) for a in accounts[B_NICK].values()]
print('样本: %s=%d  %s=%d' % (A_NICK, len(A), B_NICK, len(B)))


def isnull(v):
    return v is None or v == '' or v == [] or v == {}


def pathset(rows, only_nonnull=True):
    s = collections.Counter()
    for r in rows:
        for k, v in r.items():
            if only_nonnull and isnull(v):
                continue
            s[k] += 1
    return s


pa, pb = pathset(A), pathset(B)

only_a = [k for k in pa if k not in pb]
only_b = [k for k in pb if k not in pa]
both = [k for k in pa if k in pb]

print('\n===== 仅 A(12) 出现的字段 (%d) =====' % len(only_a))
for k in sorted(only_a):
    if k.split('.')[0] in SKIP:
        pass
    vals = collections.Counter(str(r.get(k))[:40] for r in A if k in r)
    print('  %-58s %s' % (k[:58], list(vals.items())[:2]))

print('\n===== 仅 B(109) 出现的字段 (%d) =====' % len(only_b))
for k in sorted(only_b):
    vals = collections.Counter(str(r.get(k))[:40] for r in B if k in r)
    print('  %-58s %s' % (k[:58], list(vals.items())[:2]))

print('\n===== 两边都有但取值集合不同 =====')
for k in sorted(both):
    va = set(str(r.get(k))[:30] for r in A)
    vb = set(str(r.get(k))[:30] for r in B)
    if va == vb:
        continue
    print('  %-52s A=%s  B=%s' % (k[:52], list(va)[:3], list(vb)[:3]))
