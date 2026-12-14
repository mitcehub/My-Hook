# -*- coding: utf-8 -*-
"""
build_param_matrix.py —— 可注入参数全量盘点
交叉比对 4 个来源：
  1. 官方转发 body_1579.txt（132 字段，客户端真实发出的全集）
  2. inject_forward12.js（我们实际注入/删除的字段）
  3. V3 反编译 injectShare()（硬编码注入字段集）
  4. 网页作品对象（服务端结算后回填字段，判断是否可被客户端控制）
输出：参数矩阵 JSON + 人类可读报告
"""
import json, re, os
from urllib.parse import parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))

def load_body1579():
    p = os.path.join(BASE, 'capture/forward_story/body_1579.txt')
    s = open(p, encoding='utf-8', errors='replace').read().strip()
    return parse_qs(s, keep_blank_values=True)

def load_our_script():
    p = os.path.join(BASE, 'inject_forward12.js')
    s = open(p, encoding='utf-8', errors='replace').read()
    # FWD 对象（var FWD = {...}; 单行到 };）
    m = re.search(r'var FWD\s*=\s*\{(.*?)\};', s, re.S)
    fwd = set(re.findall(r'"([a-zA-Z_0-9]+)"\s*:', m.group(1))) if m else set()
    # setField(nb, 'key', ...) 和数组里的 key
    setf = set(re.findall(r"setField\(nb,\s*'([a-zA-Z_0-9]+)'", s))
    # forEach 数组 ['a','b',...]
    for arr in re.findall(r"\[([^\]]+?)\]\s*\.forEach", s, re.S):
        setf |= set(re.findall(r"'([a-zA-Z_0-9]+)'", arr))
    dropped = set(re.findall(r"'([a-zA-Z_0-9]+)'", re.search(r"dropFields\(nb,\s*\[([^\]]+)\]", s).group(1))) if re.search(r"dropFields\(nb,\s*\[", s) else set()
    return fwd | setf, dropped

def load_v3_inject():
    p = os.path.join(BASE, 'movers/forward_channel_jadx/sources/com/tjx/rparam/PublishForwardInjector.java')
    s = open(p, encoding='utf-8', errors='replace').read()
    # map.put("key", ...)
    puts = set(re.findall(r'map\.put\("([a-zA-Z_0-9]+)"', s))
    removes = set(re.findall(r'map\.remove\("([a-zA-Z_0-9]+)"', s))
    return puts, removes

def load_web_fields():
    """服务端结算后的作品对象字段（并集），以及 type12 作品里出现的关键回填字段"""
    union = set()
    for f in ['web_posts_A.json', 'web_posts_B.json', 'web_posts_B_new.json']:
        p = os.path.join(BASE, 'capture', f)
        try:
            d = json.load(open(p, encoding='utf-8'))
            for a in d.get('aweme_list', []):
                union |= set(a.keys())
        except Exception:
            pass
    return union

def classify(key):
    """按语义给字段分类"""
    rules = [
        ('转发/分享核心', ['share_from','is_share_post','shoot_way','story_source_type','share_story_ui_info',
                       'interaction_stickers','sticker_text','related_review_content','share_to_story',
                       'is_share_from_share','is_share_text','shoot_enter_from','shoot_enter_method','share_ignore_visibility']),
        ('作品类型/视角', ['aweme_type','create_scale_type','is_story','is_25_story','story_group_info','story_ttl',
                       'user_story_ttl','user_story_interactive','is_new_share','is_moment','item_title']),
        ('音乐/音频', ['music_','origin_volume','real_music_volume','real_origin_volume','is_music_looped',
                    'upload_audio','image_album_music','music_begin','music_end']),
        ('贴纸/特效/滤镜', ['sticker','filter_value','is_original_filter','beautify','prettify','is_diy_prop',
                       'text_font','is_lynx_card','lynx_','remove_background','fast_forward','is_ai_expand']),
        ('带货/锚点', ['anchor','charge_info','activity_','countdown','product']),
        ('权限/可见性', ['permission','visibility','is_private','initial_privacy_status','download_type','dont_share',
                      'item_share','item_duet','item_comment','comment_permission','danmaku_privilege','video_hide_search']),
        ('媒体/编码', ['video_','pic_cnt','file_fps','h264','clip_data','custom_cover','cover_tsp','resolution',
                    'is_trimmed','mixed_type','category_da','fast_import']),
        ('文案/文本', ['text','caption','create_aweme','has_text','is_hash_tag','is_long_text','is_text_','related_review']),
        ('AIGC/声明', ['aigc','user_declare','is_ai_','ai_']),
        ('追踪/会话', ['publish_trace','publish_safe','publish_tool','creation_id','creation_source','recommend_mob',
                    'mid_video_plan','publish_insert_tab','entry_type','content_source','vs_extra','log_pb']),
    ]
    for name, kws in rules:
        for kw in kws:
            if key.startswith(kw) or kw in key:
                return name
    return '其他'

def main():
    body = load_body1579()
    our, dropped = load_our_script()
    v3, v3rem = load_v3_inject()
    web = load_web_fields()
    bodykeys = set(body.keys())

    matrix = {}
    for k in sorted(bodykeys | our | v3):
        matrix[k] = {
            'in_official_body': k in bodykeys,
            'official_value': body.get(k, [''])[0][:120] if k in bodykeys else '',
            'in_our_script': k in our,
            'we_drop': k in dropped,
            'in_v3_inject': k in v3,
            'v3_removes': k in v3rem,
            'web_server_returned': k in web,
            'category': classify(k),
        }

    out = os.path.join(BASE, 'param_matrix.json')
    json.dump({'matrix': matrix, 'stats': {
        'official_body_fields': len(bodykeys),
        'our_inject_fields': len(our),
        'our_drop_fields': len(dropped),
        'v3_inject_fields': len(v3),
        'web_object_fields': len(web),
    }}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    # 报告
    lines = []
    lines.append('=' * 78)
    lines.append('可注入参数全量盘点（四方交叉）')
    lines.append('=' * 78)
    lines.append(f"官方 body_1579 字段: {len(bodykeys)}  |  我们脚本注入: {len(our)}  |  V3 注入: {len(v3)}  |  网页对象字段: {len(web)}")
    lines.append('')
    # 未覆盖候选：官方 body 有，我们既不注入也不删除，V3 也没注入
    gap = sorted([k for k in bodykeys if k not in our and k not in dropped and k not in v3])
    lines.append(f'【A】官方 body 有、但我们和 V3 都未显式操作的字段（{len(gap)} 个）——潜在可注入候选:')
    lines.append('-' * 78)
    bycat = {}
    for k in gap:
        bycat.setdefault(classify(k), []).append(k)
    for cat in sorted(bycat):
        lines.append(f'  [{cat}] {len(bycat[cat])}:')
        lines.append('    ' + ', '.join(sorted(bycat[cat])))
    lines.append('')
    # V3 注入但我们没注入的
    v3gap = sorted([k for k in v3 if k not in our])
    lines.append(f'【B】V3 反编译注入、但我们脚本没覆盖的字段（{len(v3gap)} 个）:')
    lines.append('  ' + ', '.join(v3gap))
    lines.append('')
    # 我们注入但官方 body 没有的（我们新增的）
    our_only = sorted([k for k in our if k not in bodykeys])
    lines.append(f'【C】我们注入、但官方 body_1579 里没有的字段（{len(our_only)} 个）:')
    lines.append('  ' + ', '.join(our_only))
    lines.append('')
    # 服务端回填候选：网页有、body 没有（纯服务端字段，客户端一般不可控）
    srv = sorted([k for k in web if k not in bodykeys])
    lines.append(f'【D】网页作品对象有、发布 body 没有的字段（{len(srv)} 个，多为服务端回填/不可控）:')
    lines.append('  ' + ', '.join(srv[:60]))
    lines.append('  ...' if len(srv) > 60 else '')
    lines.append('')
    report = '\n'.join(lines)
    rp = os.path.join(BASE, 'param_matrix_report.txt')
    open(rp, 'w', encoding='utf-8').write(report)
    print(report)
    print(f'\n[saved] {out}\n[saved] {rp}')

if __name__ == '__main__':
    main()
