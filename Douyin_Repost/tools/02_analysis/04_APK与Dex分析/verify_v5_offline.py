# -*- coding: utf-8 -*-
"""离线单元验证 hook_inject12_v5.js 的判定与改写逻辑（零风险，不发任何请求）
用真实抓包 body 原文验证：
  1) 官方转发 body_1579 -> 应 MATCH（5 特征齐全）
  2) 普通视频 / 日常 / 图文 / 拍同款 / 试用特效 -> 应 SKIP（不得误改）
  3) MATCH 后的最小改写结果：只有 aweme_type 109->12，删 6 个日常标记，其余 value 原样（含 URL 编码）
"""
import os, json, glob

BASE = r'C:\Users\Ming\Desktop\逆向抖音\analysis\capture'
REMOVE = ['is_story', 'is_25_story', 'story_group_info',
          'user_story_ttl', 'user_story_interactive', 'story_comment_permission']


def parse_body(s):
    d = {}
    for x in s.split('&'):
        if not x:
            continue
        k, sep, v = x.partition('=')
        d[k] = v if sep else ''
    return d


def is_official_forward(d):
    return (d.get('aweme_type') == '109'
            and d.get('is_share_post') == '1'
            and d.get('shoot_way') == 'others_share'
            and d.get('share_from')
            and ('interaction_stickers' in d or 'share_to_story_type' in d))


def rewrite(orig):
    out = []
    removed, changed = [], []
    for x in orig.split('&'):
        if not x:
            continue
        k, sep, v = x.partition('=')
        if k in REMOVE:
            removed.append(k)
            continue
        if k == 'aweme_type' and v == '109':
            out.append('aweme_type=12')
            changed.append('aweme_type:109->12')
            continue
        out.append(x)
    return '&'.join(out), removed, changed


samples = {
    '官方转发到日常': os.path.join(BASE, 'forward_story', 'body_1579.txt'),
    '普通视频': os.path.join(BASE, 'uniques', 'body_2278_video.txt'),
    '限时日常视频': os.path.join(BASE, 'uniques', 'body_3605_video+story.txt'),
    '图文': os.path.join(BASE, 'body_654.txt'),
    '拍同款(音乐页)': os.path.join(BASE, 'follow_shoot', 'body_91.txt'),
    '文字模板': os.path.join(BASE, 'uniques', 'body_1317_image+newtext.txt'),
    '试用特效': os.path.join(BASE, 'effect_path', 'body_106.txt'),
}

match_cnt, skip_cnt = 0, 0
for label, path in samples.items():
    if not os.path.exists(path):
        print('%-16s MISSING %s' % (label, path))
        continue
    s = open(path, 'r', encoding='utf-8', errors='replace').read().strip()
    d = parse_body(s)
    feat = 'atype=%s is_share_post=%s shoot_way=%s share_from=%s interaction=%s share_to_story=%s' % (
        d.get('aweme_type'), d.get('is_share_post'), d.get('shoot_way'),
        d.get('share_from'), 'Y' if 'interaction_stickers' in d else 'N',
        d.get('share_to_story_type'))
    if is_official_forward(d):
        match_cnt += 1
        after, removed, changed = rewrite(s)
        d2 = parse_body(after)
        daily_left = [k for k in REMOVE if k in d2]
        enc_before = d.get('share_story_ui_info', '')
        enc_after = d2.get('share_story_ui_info', '')
        print('%-16s MATCH   | %s' % (label, feat))
        print('  changed=%s removed=%s' % (json.dumps(changed), json.dumps(removed)))
        print('  aweme_type after=%s  share_from kept=%s' % (d2.get('aweme_type'), d2.get('share_from')))
        print('  share_story_ui_info 编码原样=%s (pct%% before=%d after=%d)'
              % (enc_before == enc_after, enc_before.count('%'), enc_after.count('%')))
        print('  残留日常标记=%s  字段数 %d->%d' % (json.dumps(daily_left), len(d), len(d2)))
    else:
        skip_cnt += 1
        print('%-16s SKIP    | %s' % (label, feat))

print('\n== 判定汇总: MATCH=%d SKIP=%d ==' % (match_cnt, skip_cnt))
print('预期: MATCH=1(仅官方转发) SKIP=6 -> %s' % ('PASS' if (match_cnt == 1 and skip_cnt == 6) else 'CHECK'))
