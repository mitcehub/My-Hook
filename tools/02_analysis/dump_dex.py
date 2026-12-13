# -*- coding: utf-8 -*-
"""解析 dex 字符串表，导出全部字符串，便于检索注入参数"""
import io, os, struct, zipfile

APK = r'c:\Users\Ming\.trae-cn\attachments\0067318b-00e8-4c4d-a524-b71a05beb665_f1ec267d-d422-4d82-807a-7f92d06e78b7_系统设置-转发通道版.apk'
OUT = r'c:\Users\Ming\Desktop\逆向抖音\analysis\apk_ref'
os.makedirs(OUT, exist_ok=True)

z = zipfile.ZipFile(APK)
dex = z.read('classes.dex')
open(os.path.join(OUT, 'classes.dex'), 'wb').write(dex)

# dex header: string_ids_size @ 0x38, string_ids_off @ 0x3C
n = struct.unpack_from('<I', dex, 0x38)[0]
off = struct.unpack_from('<I', dex, 0x3C)[0]
strs = []
for i in range(n):
    data_off = struct.unpack_from('<I', dex, off + i * 4)[0]
    # uleb128 length
    p = data_off
    while dex[p] & 0x80:
        p += 1
    p += 1
    end = dex.index(b'\x00', p)
    try:
        s = dex[p:end].decode('utf-8', 'replace')
    except Exception:
        s = ''
    if s:
        strs.append(s)

io.open(os.path.join(OUT, 'strings.txt'), 'w', encoding='utf-8').write('\n'.join(strs))
print('strings:', len(strs))

KEY = ['follow_material', 'shoot_effect_list', 'edit_effect_list', 'aweme_type', 'shoot_way',
       'others_share', 'create_scale_type', 'is_story', 'is_25_story', 'story_group_info',
       'stickers', 'anchor', 'alienation', 'publish_plus', 'video_labels', 'item_duet',
       'download_type', 'aweme/v1/create', 'insert_tab', 'story_source', 'share_from']
print('\n=== 命中 ===')
for k in KEY:
    hits = [s for s in strs if k in s]
    print('%-20s %d  %s' % (k, len(hits), hits[:12]))
