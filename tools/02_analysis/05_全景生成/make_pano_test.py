#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
从指定素材库随机抽一个真实视频，注入 sv3d + GSpherical XMP，输出可直接上机的全景样本。
用法: python analysis/make_pano_test.py [素材根目录]
仅本地生成文件，不联网、不发布。
"""
import os, random, subprocess, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else r'E:\软件源码\漠爸育儿社爬虫\complete_data'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pano_random.mp4')

cands = []
for dirpath, _, files in os.walk(ROOT):
    for f in files:
        if not f.lower().endswith(('.mp4', '.mov')):
            continue
        p = os.path.join(dirpath, f)
        try:
            sz = os.path.getsize(p)
        except OSError:
            continue
        if 5 * 1024 * 1024 <= sz <= 60 * 1024 * 1024:
            cands.append(p)
if not cands:
    print('NO CANDIDATE'); sys.exit(1)

src = random.choice(cands)
here = os.path.dirname(os.path.abspath(__file__))
base = os.path.join(here, '_pano_base.mp4')
tmp = os.path.join(here, '_pano_sv3d.mp4')

print('PICK', src, os.path.getsize(src), 'bytes')
subprocess.run(['python', os.path.join(here, 'inject_sv3d.py'), src, tmp], check=True)
subprocess.run(['python', os.path.join(here, 'inject_gspherical_xmp_v2.py'), tmp, OUT], check=True)
for f in (base, tmp):
    if os.path.exists(f):
        os.remove(f)
r = subprocess.run(['ffprobe', '-v', 'warning', '-select_streams', 'v:0',
                    '-show_entries', 'stream=width,height,codec_name,duration',
                    '-of', 'csv=p=0', OUT], capture_output=True, text=True)
print('OUT', OUT, 'probe:', r.stdout.strip(), r.stderr.strip())
