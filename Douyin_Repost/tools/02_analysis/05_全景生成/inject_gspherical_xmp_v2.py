#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
GSpherical XMP 注入 v2 —— 修复 stco/co64 chunk offset。
v1 在 moov 末尾插入 meta box 后未修正 sample 绝对偏移，导致 mdat 错位、
H.264 NAL 解析失败、抖音编辑页黑屏。v2 同步平移所有 stco/co64 条目。
仅生成文件，不联网、不发布。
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

def children(data, start, end):
    """列出 [start,end) 顶层 box: (type, offset, size, header_len)"""
    out = []
    p = start
    while p + 8 <= end:
        size = struct.unpack('>I', data[p:p+4])[0]
        typ = bytes(data[p+4:p+8])
        hdr = 8
        if size == 1:
            size = struct.unpack('>Q', data[p+8:p+16])[0]
            hdr = 16
        elif size == 0:
            size = end - p
        if size < hdr or p + size > end:
            break
        out.append((typ, p, size, hdr))
        p += size
    return out

def walk_stco(data, start, end, delta, stats):
    """递归遍历所有 box，平移 stco(32位)/co64(64位) 条目。"""
    for typ, o, size, hdr in children(data, start, end):
        if typ == b'stco':
            cnt = struct.unpack('>I', data[o+hdr+4:o+hdr+8])[0]
            base = o + hdr + 8
            for i in range(cnt):
                pos = base + i*4
                old = struct.unpack('>I', data[pos:pos+4])[0]
                data[pos:pos+4] = struct.pack('>I', old + delta)
            stats['stco_boxes'] += 1
            stats['stco_entries'] += cnt
        elif typ == b'co64':
            cnt = struct.unpack('>I', data[o+hdr+4:o+hdr+8])[0]
            base = o + hdr + 8
            for i in range(cnt):
                pos = base + i*8
                old = struct.unpack('>Q', data[pos:pos+8])[0]
                data[pos:pos+8] = struct.pack('>Q', old + delta)
            stats['co64_boxes'] += 1
            stats['co64_entries'] += cnt
        elif typ in (b'moov', b'trak', b'mdia', b'minf', b'stbl', b'edts', b'dinf', b'udta'):
            walk_stco(data, o + hdr, o + size, delta, stats)

def main(src, dst):
    data = bytearray(open(src, 'rb').read())
    top = children(data, 0, len(data))
    moov = next(((o, s, h) for t, o, s, h in top if t == b'moov'), None)
    if not moov:
        print('ERROR: no moov'); sys.exit(1)
    m_off, m_size, m_hdr = moov

    xmp_bytes = XMP.encode('utf-8')
    # xml box (fullbox header + xmp) -> meta box (fullbox header + xml box)
    xml_box = box(b'xml ', b'\x00\x00\x00\x00' + xmp_bytes)
    meta_box = box(b'meta', b'\x00\x00\x00\x00' + xml_box)
    delta = len(meta_box)

    insert_at = m_off + m_size
    # stco 条目位于 moov 内部，插入点在 moov 之后 => 这些偏移在插入前先平移
    stats = {'stco_boxes':0,'stco_entries':0,'co64_boxes':0,'co64_entries':0}
    walk_stco(data, m_off + m_hdr, insert_at, delta, stats)

    # 增大 moov size（支持 32 位即可，本文件 moov=10101）
    data[m_off:m_off+4] = struct.pack('>I', m_size + delta)
    data[insert_at:insert_at] = meta_box

    open(dst, 'wb').write(data)
    print('WROTE', dst, os.path.getsize(dst), 'bytes')
    print('XMP bytes:', len(xmp_bytes), 'meta box delta:', delta)
    print('offset fix:', stats)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
