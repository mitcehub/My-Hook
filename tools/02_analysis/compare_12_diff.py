# -*- coding: utf-8 -*-
"""找出只在 aweme_type=12 出现、其他类型没有的字段/值"""
import json, sys, io
from collections import defaultdict, Counter

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
SRC = r"c:\Users\Ming\.trae-cn\attachments\7133fb4f-caa5-4d38-bba6-d381d63bd907_f92dc0bc-e4f1-42f8-a64e-28cdd34cfa6d_新建 文本文档 (2).json"
data = json.load(open(SRC, 'r', encoding='utf-8-sig'))

awemes = []
def walk(o):
    if isinstance(o, dict):
        if 'aweme_type' in o and ('aweme_id' in o or 'aid' in o):
            awemes.append(o)
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(data)
seen=set(); uniq=[]
for a in awemes:
    aid=str(a.get('aweme_id') or a.get('aid'))
    if aid in seen: continue
    seen.add(aid); uniq.append(a)

def flat(o, prefix='', out=None, depth=0):
    if out is None: out={}
    if depth>5: return out
    if isinstance(o, dict):
        for k,v in o.items():
            p=prefix+'.'+k if prefix else k
            if isinstance(v,(dict,list)): flat(v,p,out,depth+1)
            else: out[p]=v
    elif isinstance(o, list):
        # 只取第一个元素做结构代表；简单标量 list 记录整体
        if o and not isinstance(o[0],(dict,list)):
            out[prefix] = json.dumps(o, ensure_ascii=False)[:200]
        else:
            for i,v in enumerate(o[:2]):
                flat(v,'%s[%d]'%(prefix,i),out,depth+1)
    return out

groups=defaultdict(list)
for a in uniq: groups[a.get('aweme_type')].append(a)

# 噪声：URL / 统计数字 / id 类
def noisy(k):
    kl=k.lower()
    return any(x in kl for x in ('url_list','download_addr','play_addr','cover','statistics.',
                                 '_id','uri','file_cs','data_size','width','height','duration',
                                 'avatar','unique_id','short_id','sec_uid','uid','share_url',
                                 'create_time','digit','cdn','bit_rate','gear','quality'))

# 每组：key -> set(values)
kv=defaultdict(lambda: defaultdict(set))
for t, rows in groups.items():
    for a in rows:
        for k,v in flat(a).items():
            if noisy(k): continue
            s=str(v)
            if s in ('','None'): continue
            kv[t][k].add(s[:120])

print("types:", {t:len(r) for t,r in groups.items()})

t12=12
other_keys=set()
for t in groups:
    if t==12: continue
    other_keys |= set(kv[t].keys())

print("\n===== 12 组独有 key（其他 type 完全没有）=====")
for k in sorted(kv[t12]):
    if k not in other_keys:
        vals=list(kv[t12][k])[:3]
        print("  %s = %s" % (k, vals))

print("\n===== 共有 key，但 12 的取值独特（其他 type 无此值）=====")
for k in sorted(kv[t12]):
    if k not in other_keys: continue
    v12=kv[t12][k]
    vother=set()
    for t in groups:
        if t==12: continue
        vother |= kv[t].get(k,set())
    only=v12-vother
    if only:
        print("  %s: 12=%s | others=%s" % (k, list(only)[:2], list(vother)[:3]))

print("\n===== 109 那条的全部非噪声字段 =====")
for a in groups.get(109,[]):
    for k,v in sorted(flat(a).items()):
        if noisy(k): continue
        s=str(v)
        if s not in ('','None','0','False','[]','{}'):
            print("  %s = %s" % (k, s[:160]))
