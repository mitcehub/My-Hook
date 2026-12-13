#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
sv3d 全景 box 注入器（ISO/IEC 23000-20 / Google Spherical Video V2）。
在 stsd 的视频 sample entry 内插入：
  sv3d { svhd("Spherical Metadata Tool") + proj { prhd + equi } }
并逐级更新 stsd/stbl/minf/mdia/trak/moov 的 size；若 mdat 在插入点之后，同步平移 stco/co64。
仅生成文件，不联网、不发布。
"""
import struct, sys, os

VIDEO_ENTRIES = (b'avc1', b'avc3', b'hvc1', b'hev1', b'vp09', b'av01')
CONTAINERS = (b'moov', b'trak', b'mdia', b'minf', b'stbl')


def box(typ, payload):
    return struct.pack('>I', 8 + len(payload)) + typ + payload


def children(data, start, end):
    out, p = [], start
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
        out.append((typ, p, size, hdr))
        p += size
    return out


def find_path(data, start, end, path):
    """按 box 类型链查找，返回 (off, size, hdr) 或 None。"""
    cur = children(data, start, end)
    for want in path:
        nxt = next((c for c in cur if c[0] == want), None)
        if not nxt:
            return None
        typ, off, size, hdr = nxt
        if want == path[-1]:
            return off, size, hdr
        cur = children(data, off + hdr, off + size)
    return None


def build_sv3d():
    svhd = box(b'svhd', b'\x00\x00\x00\x00' + b'Spherical Metadata Tool\x00')
    prhd = box(b'prhd', b'\x00\x00\x00\x00' + b'\x00' * 12)
    equi = box(b'equi', b'\x00\x00\x00\x00' + b'\x00' * 16)
    proj = box(b'proj', prhd + equi)  # proj 是容器 box，无 version/flags
    return box(b'sv3d', svhd + proj)


def shift_offsets(data, start, end, delta, stats):
    for typ, o, size, hdr in children(data, start, end):
        if typ == b'stco':
            cnt = struct.unpack('>I', data[o + hdr + 4:o + hdr + 8])[0]
            base = o + hdr + 8
            for i in range(cnt):
                pos = base + i * 4
                old = struct.unpack('>I', data[pos:pos + 4])[0]
                data[pos:pos + 4] = struct.pack('>I', old + delta)
            stats['stco_entries'] += cnt
        elif typ == b'co64':
            cnt = struct.unpack('>I', data[o + hdr + 4:o + hdr + 8])[0]
            base = o + hdr + 8
            for i in range(cnt):
                pos = base + i * 8
                old = struct.unpack('>Q', data[pos:pos + 8])[0]
                data[pos:pos + 8] = struct.pack('>Q', old + delta)
            stats['co64_entries'] += cnt
        elif typ in CONTAINERS:
            shift_offsets(data, o + hdr, o + size, delta, stats)


def main(src, dst):
    data = bytearray(open(src, 'rb').read())
    top = children(data, 0, len(data))
    moov = next((c for c in top if c[0] == b'moov'), None)
    if not moov:
        print('ERROR: no moov'); sys.exit(1)
    m_off, m_size, m_hdr = moov[1], moov[2], moov[3]

    # 定位 stsd
    stsd = find_path(data, m_off + m_hdr, m_off + m_size, [b'trak', b'mdia', b'minf', b'stbl', b'stsd'])
    if not stsd:
        print('ERROR: no stsd'); sys.exit(1)
    s_off, s_size, s_hdr = stsd
    entry_count = struct.unpack('>I', data[s_off + s_hdr + 4:s_off + s_hdr + 8])[0]
    off = s_off + s_hdr + 8
    target = None
    for _ in range(entry_count):
        esize = struct.unpack('>I', data[off:off + 4])[0]
        etyp = bytes(data[off + 4:off + 8])
        if etyp in VIDEO_ENTRIES:
            target = (off, esize)
            break
        off += esize
    if not target:
        print('ERROR: no video sample entry'); sys.exit(1)
    e_off, e_size = target

    sv3d = build_sv3d()
    insert_at = e_off + 86          # VisualSampleEntry 固定头
    if any(t == b'sv3d' for t, _, _, _ in children(data, insert_at, e_off + e_size)):
        print('ALREADY has sv3d, abort'); sys.exit(0)

    delta = len(sv3d)
    # 1) mdat 在插入点之后 => chunk offset 需平移
    mdat = next((c for c in top if c[0] == b'mdat'), None)
    stats = {'stco_entries': 0, 'co64_entries': 0}
    if mdat and mdat[1] > insert_at:
        shift_offsets(data, m_off + m_hdr, m_off + m_size, delta, stats)

    # 2) 逐级扩大祖先 box 的 size（从内到外）
    data[e_off:e_off + 4] = struct.pack('>I', e_size + delta)
    for path in ([b'trak', b'mdia', b'minf', b'stbl', b'stsd'],
                 [b'trak', b'mdia', b'minf', b'stbl'],
                 [b'trak', b'mdia', b'minf'],
                 [b'trak', b'mdia'],
                 [b'trak']):
        r = find_path(data, m_off + m_hdr, m_off + m_size, path)
        if r:
            o, sz, hdr = r
            data[o:o + 4] = struct.pack('>I', sz + delta)
    data[m_off:m_off + 4] = struct.pack('>I', m_size + delta)

    # 3) 插入 sv3d（位置在 paste 前算好，祖先 size 扩大不影响偏移）
    data[insert_at:insert_at] = sv3d

    open(dst, 'wb').write(data)
    print('WROTE', dst, os.path.getsize(dst), 'bytes; sv3d', delta, 'bytes;', stats)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
