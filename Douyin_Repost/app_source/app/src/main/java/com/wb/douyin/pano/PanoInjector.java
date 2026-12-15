package com.wb.douyin.pano;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;

import de.robv.android.xposed.XposedBridge;

/**
 * GSpherical XMP 注入（Java 版，移植自已验证的 inject_gspherical_xmp_v2.py）。
 * 在 moov 末尾插入 meta/xml(XMP) box，同时平移位于插入点之后的 stco/co64 chunk offset，
 * 避免 mdat 错位导致 H.264 解码失败/黑屏。
 * 只平移"原值>=插入点"的 offset —— 兼容 moov 在前(短视频)与 moov 在末尾(长视频)两种布局。
 */
public final class PanoInjector {
    private static final String TAG = "WBDouyin";
    private static final String XMP =
            "<?xpacket begin=\"\ufeff\" id=\"W5M0MpCehiHzreSzNTczkc9d\"?>\n" +
            "<x:xmpmeta xmlns:x=\"adobe:ns:meta/\">\n" +
            " <rdf:RDF xmlns:rdf=\"http://www.w3.org/1999/02/22-rdf-syntax-ns#\">\n" +
            "  <rdf:Description rdf:about=\"\"\n" +
            "    xmlns:GSpherical=\"http://ns.google.com/videos/1.0/spherical/\">\n" +
            "   <GSpherical:Spherical>true</GSpherical:Spherical>\n" +
            "   <GSpherical:Stitched>true</GSpherical:Stitched>\n" +
            "   <GSpherical:StitchingSoftware>Spherical Metadata Tool</GSpherical:StitchingSoftware>\n" +
            "   <GSpherical:ProjectionType>equirectangular</GSpherical:ProjectionType>\n" +
            "   <GSpherical:StereoMode>mono</GSpherical:StereoMode>\n" +
            "  </rdf:Description>\n" +
            " </rdf:RDF>\n" +
            "</x:xmpmeta>\n" +
            "<?xpacket end=\"w\"?>\n";

    private PanoInjector() {}

    /** 对文件原地注入（幂等：已有 GSpherical 则跳过） */
    public static boolean inject(File file) {
        if (file == null || !file.isFile() || file.length() < 4096) return false;
        try {
            if (hasXmp(file)) {
                XposedBridge.log("[" + TAG + "] pano: already has GSpherical, skip");
                return true;
            }
            byte[] data = readAll(file);
            if (data == null || data.length < 8) return false;

            long[] moov = findBox(data, 0, data.length, "moov");
            if (moov == null) {
                XposedBridge.log("[" + TAG + "] pano: no moov box");
                return false;
            }
            int mOff = (int) moov[0];
            int mSize = (int) moov[1];
            int mHdr = (int) moov[2];

            byte[] xmpBytes = XMP.getBytes(StandardCharsets.UTF_8);
            // xml box = box("xml ", 4字节fullbox头 + xmp)
            byte[] xmlPayload = concat(new byte[]{0, 0, 0, 0}, xmpBytes);
            byte[] xmlBox = box("xml ", xmlPayload);
            // meta box = box("meta", 4字节fullbox头 + xml box)
            byte[] metaPayload = concat(new byte[]{0, 0, 0, 0}, xmlBox);
            byte[] metaBox = box("meta", metaPayload);
            int delta = metaBox.length;

            int insertAt = mOff + mSize;
            if (insertAt > data.length) return false;

            // 【2026-12-14 黑屏根因修复】平移 stco/co64 时，只平移"原值 >= 插入点"的 offset。
            // 在 insertAt(=moov末尾) 插入 delta 字节后，只有插入点之后的数据
            // （chunk offset 指向 mdat 内的帧）文件位置才 +delta；插入点之前的 chunk 不受影响。
            // 旧逻辑无条件 +delta：
            //   - moov 在前(ftyp/moov/mdat 短视频)：mdat 在插入点之后 → 全平移，正确；
            //   - moov 在末尾(ftyp/mdat/moov 长视频)：mdat 在插入点之前 → 不该平移，
            //     旧逻辑误平移导致所有帧偏移错位 → 黑屏/无法播放(离线实测 13783帧→N/A)。
            // 长视频(竖屏拍摄)多为 moov 末尾布局，这正是"视频太长就黑屏"的根因。
            Stats stats = new Stats();
            walkStco(data, mOff + mHdr, insertAt, delta, insertAt, stats);

            // moov size += delta
            putU32(data, mOff, mSize + delta);
            // 插入 meta box
            byte[] out = concat(slice(data, 0, insertAt), concat(metaBox, slice(data, insertAt, data.length)));
            writeAll(file, out);

            XposedBridge.log("[" + TAG + "] pano OK: " + file.getName()
                    + " delta=" + delta + " stco=" + stats.stcoEntries
                    + " co64=" + stats.co64Entries);
            return true;
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] pano FAIL: " + t);
            return false;
        }
    }

    private static boolean hasXmp(File file) {
        try (RandomAccessFile raf = new RandomAccessFile(file, "r")) {
            long len = raf.length();
            long pos = 0;
            for (int i = 0; i < 128 && pos + 8 <= len; i++) {
                raf.seek(pos);
                long size = readU32(raf);
                String type = readFourCc(raf);
                int hdr = 8;
                if (size == 1) { size = raf.readLong(); hdr = 16; }
                else if (size == 0) size = len - pos;
                if (size < hdr || pos + size > len) return false;
                if ("moov".equals(type) && size <= 67108864L) {
                    byte[] buf = new byte[(int) size];
                    raf.seek(pos);
                    raf.readFully(buf);
                    return indexOf(buf, "GSpherical") >= 0;
                }
                pos += size;
            }
        } catch (Throwable ignored) {}
        return false;
    }

    /**
     * 递归遍历 box 树，平移 stco(32)/co64(64) 条目。
     * 仅当 chunk offset 原值 >= insertAt（即 chunk 位于插入点之后）才 +delta，
     * 兼容 moov 在前（短视频）与 moov 在末尾（长视频）两种 MP4 布局。
     */
    private static void walkStco(byte[] d, int start, int end, int delta, int insertAt, Stats stats) {
        int p = start;
        while (p + 8 <= end) {
            long size = u32(d, p);
            String type = fourCc(d, p + 4);
            int hdr = 8;
            if (size == 1) { size = u64(d, p + 8); hdr = 16; }
            else if (size == 0) size = end - p;
            if (size < hdr || p + size > end) break;

            if ("stco".equals(type)) {
                int cnt = (int) u32(d, p + hdr + 4);
                int base = p + hdr + 8;
                for (int i = 0; i < cnt; i++) {
                    int pos = base + i * 4;
                    if (pos + 4 > d.length) break;
                    long old = u32(d, pos);
                    if (old >= insertAt) putU32(d, pos, old + delta);
                }
                stats.stcoBoxes++; stats.stcoEntries += cnt;
            } else if ("co64".equals(type)) {
                int cnt = (int) u32(d, p + hdr + 4);
                int base = p + hdr + 8;
                for (int i = 0; i < cnt; i++) {
                    int pos = base + i * 8;
                    if (pos + 8 > d.length) break;
                    long old = u64(d, pos);
                    if (old >= insertAt) putU64(d, pos, old + delta);
                }
                stats.co64Boxes++; stats.co64Entries += cnt;
            } else if (type.equals("moov") || type.equals("trak") || type.equals("mdia")
                    || type.equals("minf") || type.equals("stbl") || type.equals("edts")
                    || type.equals("dinf") || type.equals("udta")) {
                walkStco(d, p + hdr, p + (int) size, delta, insertAt, stats);
            }
            p += (int) size;
        }
    }

    private static long[] findBox(byte[] d, int start, int end, String target) {
        int p = start;
        while (p + 8 <= end) {
            long size = u32(d, p);
            String type = fourCc(d, p + 4);
            int hdr = 8;
            if (size == 1) { size = u64(d, p + 8); hdr = 16; }
            else if (size == 0) size = end - p;
            if (size < hdr || p + size > end) break;
            if (type.equals(target)) return new long[]{p, size, hdr};
            p += (int) size;
        }
        return null;
    }

    private static byte[] box(String type, byte[] payload) {
        byte[] out = new byte[8 + payload.length];
        putU32(out, 0, out.length);
        putFourCc(out, 4, type);
        System.arraycopy(payload, 0, out, 8, payload.length);
        return out;
    }

    private static byte[] readAll(File f) throws IOException {
        byte[] data = new byte[(int) f.length()];
        try (RandomAccessFile raf = new RandomAccessFile(f, "r")) { raf.readFully(data); }
        return data;
    }

    private static void writeAll(File f, byte[] data) throws IOException {
        try (FileOutputStream fos = new FileOutputStream(f, false)) { fos.write(data); }
    }

    private static byte[] slice(byte[] a, int from, int to) {
        byte[] r = new byte[to - from];
        System.arraycopy(a, from, r, 0, r.length);
        return r;
    }

    private static byte[] concat(byte[] a, byte[] b) {
        byte[] r = new byte[a.length + b.length];
        System.arraycopy(a, 0, r, 0, a.length);
        System.arraycopy(b, 0, r, a.length, b.length);
        return r;
    }

    private static long readU32(RandomAccessFile r) throws IOException {
        return ((long)(r.read() & 255) << 24) | ((r.read() & 255) << 16)
                | ((r.read() & 255) << 8) | (r.read() & 255);
    }
    private static String readFourCc(RandomAccessFile r) throws IOException {
        byte[] b = new byte[4]; r.readFully(b);
        return new String(b, StandardCharsets.ISO_8859_1);
    }
    private static long u32(byte[] b, int i) {
        return ((long)(b[i] & 255) << 24) | ((b[i+1] & 255) << 16)
                | ((b[i+2] & 255) << 8) | (b[i+3] & 255);
    }
    private static long u64(byte[] b, int i) {
        long v = 0;
        for (int j = 0; j < 8; j++) v = (v << 8) | (b[i+j] & 255);
        return v;
    }
    private static String fourCc(byte[] b, int i) {
        return new String(b, i, 4, StandardCharsets.ISO_8859_1);
    }
    private static void putU32(byte[] b, int i, long v) {
        b[i] = (byte)(v >>> 24); b[i+1] = (byte)(v >>> 16);
        b[i+2] = (byte)(v >>> 8); b[i+3] = (byte) v;
    }
    private static void putU64(byte[] b, int i, long v) {
        for (int j = 7; j >= 0; j--) { b[i+j] = (byte)(v & 255); v >>>= 8; }
    }
    private static void putFourCc(byte[] b, int i, String s) {
        for (int j = 0; j < 4; j++) b[i+j] = (byte) s.charAt(j);
    }
    private static int indexOf(byte[] b, String s) {
        byte[] needle = s.getBytes(StandardCharsets.UTF_8);
        outer:
        for (int i = 0; i + needle.length <= b.length; i++) {
            for (int j = 0; j < needle.length; j++) if (b[i+j] != needle[j]) continue outer;
            return i;
        }
        return -1;
    }

    private static final class Stats {
        int stcoBoxes, stcoEntries, co64Boxes, co64Entries;
    }
}
