#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
按 Google Panorama 规范把 GSpherical XMP 注入到 MP4 的 moov/meta/xml box。
参考 V300 (系统设置-v300.0.apk) 硬编码的权威 XMP 模板。
仅生成文件，不联网、不发布、不修改抖音数据。
"""
import struct, sys, os

XMP = (
    '<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>\n'
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">\n'
    ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n'
    '  <rdf:Description rdf:about=""\n'
    '    xmlns:GSpherical="http://ns.google.com/videos/1.0/spherical/">\n'
    '   <GSpherical:Spherical>true</GSpherical:Spherical>\n'
    '   <GSpherical:Stitched>true</GSpherical:Stitched>\n'
    '   <GSpherical:StitchingSoftware>Spherical Metadata Tool</GSpherical:StitchingSoftware>\n'
    '   <GSpherical:ProjectionType>equirectangular</GSpherical:ProjectionType>\n'
    '   <GSpherical:StereoMode>mono</GSpherical:StereoMode>\n'
    '  </rdf:Description>\n'
    ' </rdf:RDF>\n'
    '</x:xmpmeta>\n'
    '<?xpacket end="w"?>\n'
)

def box(typ, payload):
    return struct.pack('>I', 8 + len(payload)) + typ + payload

def parse_boxes(data, start, end):
    """列出 [start,end) 内的顶层 box: (type, offset, size)"""
    boxes = []
    p = start
    while p + 8 <= end:
        size = struct.unpack('>I', data[p:p+4])[0]
        typ = data[p+4:p+8]
        if size == 0:
            size = end - p
        if size < 8 or p + size > end:
            break
        boxes.append((typ, p, size))
        p += size
    return boxes

def build_fullbox_xml_xmp(xmp_bytes):
    # meta 是 FullBox(version=0,flags=0) 后跟子 box
    xml_payload = b'\x00\x00\x00\x00' + xmp_bytes  # 'xml ' box 内容前4字节为 fullbox header
    xml_box = box(b'xml ', xml_payload)
    meta_payload = b'\x00\x00\x00\x00' + xml_box   # meta fullbox header(4) + 子box
    return box(b'meta', meta_payload)

def main(src, dst):
    data = bytearray(open(src, 'rb').read())
    top = parse_boxes(data, 0, len(data))
    print('top boxes:', [(t.decode('latin1'), o, s) for t, o, s in top])
    moov = None
    for t, o, s in top:
        if t == b'moov':
            moov = (o, s)
            break
    if not moov:
        print('ERROR: no moov')
        sys.exit(1)

    moov_off, moov_size = moov
    # 检查 moov 内是否已有 meta/xml
    children = parse_boxes(data, moov_off + 8, moov_off + moov_size)
    print('moov children:', [(t.decode('latin1'), o, s) for t, o, s in children])
    for t, o, s in children:
        if t == b'meta':
            print('WARN: moov already has meta box, will insert another xml (panorama tools accept duplicate meta rarely)')

    xmp_bytes = XMP.encode('utf-8')
    meta_box = build_fullbox_xml_xmp(xmp_bytes)
    print('XMP len:', len(xmp_bytes), 'meta box len:', len(meta_box))

    # 插入位置：moov 末尾（moov_off + moov_size）
    insert_at = moov_off + moov_size
    # 同步增大 moov 的 size
    old_moov_size = struct.unpack('>I', data[moov_off:moov_off+4])[0]
    new_moov_size = old_moov_size + len(meta_box)
    data[moov_off:moov_off+4] = struct.pack('>I', new_moov_size)
    # 插入 meta box 到 moov 内末尾
    data[insert_at:insert_at] = meta_box

    open(dst, 'wb').write(data)
    print('WROTE', dst, os.path.getsize(dst), 'bytes')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
