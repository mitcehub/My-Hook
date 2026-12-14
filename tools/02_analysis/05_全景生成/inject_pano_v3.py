# -*- coding: utf-8 -*-
"""全景元数据注入 v3：同时写 Spherical Video V2 (sv3d/svhd/proj/prhd/equi) 与
Google XMP (moov/meta/xml)，并修正 stco/co64 与各级 box size。

与 v2 的差别：
- v2 把 meta 放在 moov 之后的**顶层**，不符合 Google 规范（应为 moov/meta）；
- v3 把 svh3d 塞进 stsd 的 avc1 采样描述（播放器/转码器真正读取的位置）；
- v3 把 XMP 塞进 moov/meta/xml（Google 规范位置）。

仅生成文件，不联网、不发布。
"""
import struct
import sys
import os


def box(typ, payload):
    return struct.pack('>I', 8 + len(payload)) + typ + payload


def children(data, start, end):
    out = []
    p = start
    while p + 8 <= end:
        size = struct.unpack('>I', data[p:p + 4])[0]
        typ = bytes(data[p + 4:p + 8])
        hdr = 8
        if size == 1:
            size = struct.unpack('>Q', data[p + 8:p + 16])[0]
            hdr = 16
        elif size == 0:
            size = end - p
        if size < hdr or p + size > end:
            break
        out.append({'type': typ, 'off': p, 'size': size, 'hdr': hdr})
        p += size
    return out


def find_child(data, start, end, typ):
    for c in children(data, start, end):
        if c['type'] == typ:
            return c
    return None


def xmp_packet():
    return (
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
    ).encode('utf-8')


def build_sv3d():
    svhd = box(b'svhd', b'\x00\x00\x00\x00' + b'Spherical Metadata Tool\x00')
    prhd = box(b'prhd', b'\x00\x00\x00\x00' + b'\x00' * 12)
    equi = box(b'equi', b'\x00\x00\x00\x00' + b'\x00' * 16)
    proj = box(b'proj', prhd + equi)
    return box(b'sv3d', svhd + proj)


def build_meta(xmp):
    hdlr = box(b'hdlr', b'\x00' * 4 + b'\x00' * 4 + b'mdir' + b'\x00' * 12 + b'\x00')
    xmlb = box(b'xml ', b'\x00' * 4 + xmp)
    return box(b'meta', b'\x00' * 4 + hdlr + xmlb)


def video_stsd(data):
    moov = find_child(data, 0, len(data), b'moov')
    if not moov:
        raise SystemExit('no moov')
    for trak in children(data, moov['off'] + moov['hdr'], moov['off'] + moov['size']):
        if trak['type'] != b'trak':
            continue
        mdia = find_child(data, trak['off'] + trak['hdr'], trak['off'] + trak['size'], b'mdia')
        if not mdia:
            continue
        hdlr = find_child(data, mdia['off'] + mdia['hdr'], mdia['off'] + mdia['size'], b'hdlr')
        if not hdlr:
            continue
        htype = data[hdlr['off'] + hdlr['hdr'] + 8: hdlr['off'] + hdlr['hdr'] + 12]
        if htype != b'vide':
            continue
        minf = find_child(data, mdia['off'] + mdia['hdr'], mdia['off'] + mdia['size'], b'minf')
        stbl = find_child(data, minf['off'] + minf['hdr'], minf['off'] + minf['size'], b'stbl')
        stsd = find_child(data, stbl['off'] + stbl['hdr'], stbl['off'] + stbl['size'], b'stsd')
        return moov, trak, mdia, minf, stbl, stsd
    raise SystemExit('no video track')


def main(src, dst):
    data = bytearray(open(src, 'rb').read())
    moov, trak, mdia, minf, stbl, stsd = video_stsd(data)

    # stsd: vf(4) + count(4) + entries
    ent_start = stsd['off'] + stsd['hdr'] + 8
    ent = children(data, ent_start, stsd['off'] + stsd['size'])[0]
    print('sample entry:', ent['type'], 'size', ent['size'])

    sv3d = build_sv3d()
    meta = build_meta(xmp_packet())

    insert_A = ent['off'] + ent['size']          # avc1 末尾（moov 内）
    insert_B = moov['off'] + moov['size']        # moov 末尾
    dA, dB = len(sv3d), len(meta)
    total = dA + dB

    # mdat 是否在 moov 之后
    top = {c['type']: c for c in children(data, 0, len(data))}
    mdat = top.get(b'mdat')
    shift = mdat is not None and mdat['off'] > moov['off']

    # 先插 moov 末尾（较后位置），再插 avc1 末尾（较前位置）
    data[insert_B:insert_B] = meta
    data[insert_A:insert_A] = sv3d

    # 修 size：avc1/stsd/stbl/minf/mdia/trak 各 +dA，moov +total
    def grow(off, delta):
        old = struct.unpack('>I', data[off:off + 4])[0]
        data[off:off + 4] = struct.pack('>I', old + delta)

    for b in (ent, stsd, stbl, minf, mdia, trak):
        grow(b['off'], dA)
    grow(moov['off'], total)

    if shift:
        m0 = moov['off']
        m1 = moov['off'] + moov['size'] + total  # 新 moov 边界
        n_stco = n_ent = 0
        for c in children(data, 0, len(data)):
            if c['type'] != b'moov':
                continue
            stack = [(c['off'] + c['hdr'], c['off'] + c['size'])]
            while stack:
                s, e = stack.pop()
                for d in children(data, s, e):
                    if d['type'] in (b'moov', b'trak', b'mdia', b'minf', b'stbl', b'edts', b'dinf', b'udta'):
                        stack.append((d['off'] + d['hdr'], d['off'] + d['size']))
                    elif d['type'] == b'stco':
                        cnt = struct.unpack('>I', data[d['off'] + d['hdr'] + 4: d['off'] + d['hdr'] + 8])[0]
                        base = d['off'] + d['hdr'] + 8
                        for i in range(cnt):
                            pos = base + i * 4
                            old = struct.unpack('>I', data[pos:pos + 4])[0]
                            if old >= m0:
                                data[pos:pos + 4] = struct.pack('>I', old + total)
                        n_stco += 1
                        n_ent += cnt
                    elif d['type'] == b'co64':
                        cnt = struct.unpack('>I', data[d['off'] + d['hdr'] + 4: d['off'] + d['hdr'] + 8])[0]
                        base = d['off'] + d['hdr'] + 8
                        for i in range(cnt):
                            pos = base + i * 8
                            old = struct.unpack('>Q', data[pos:pos + 8])[0]
                            if old >= m0:
                                data[pos:pos + 8] = struct.pack('>Q', old + total)
                        n_stco += 1
                        n_ent += cnt
        print('stco fix: boxes=%d entries=%d shift=%d' % (n_stco, n_ent, total))
    else:
        print('mdat before moov -> no offset shift needed')

    open(dst, 'wb').write(data)
    print('WROTE', dst, os.path.getsize(dst), 'bytes; sv3d=%d meta=%d' % (dA, dB))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
