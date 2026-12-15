package com.wb.douyin.pano;

import com.wb.douyin.Config;

import java.io.File;
import java.io.FileInputStream;
import java.io.RandomAccessFile;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

import de.robv.android.xposed.XC_MethodHook;
import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;

/**
 * 全景文件 hook：在抖音读取/打开 mp4 的时机，自动注入 GSpherical XMP。
 * 参考 V300 的 5 层 hook（file / contentResolver / renameTo / Files.move / onActivityResult）。
 */
public final class PanoFileHook {
    private static final String TAG = "WBDouyin";
    private static final Set<String> done = Collections.synchronizedSet(new HashSet<>());
    private static final ThreadLocal<Boolean> depth = ThreadLocal.withInitial(() -> false);
    private static boolean installed;

    private PanoFileHook() {}

    public static void install(ClassLoader cl) {
        if (installed) return;
        installed = true;
        try {
            XC_MethodHook fileHook = new XC_MethodHook() {
                @Override
                protected void beforeHookedMethod(MethodHookParam p) {
                    if (!Config.panoOn()) return;
                    if (p.args == null || p.args.length == 0) return;
                    Object a = p.args[0];
                    String path = null;
                    if (a instanceof String) path = (String) a;
                    else if (a instanceof File) path = ((File) a).getPath();
                    if (path != null) tryInject(path);
                }
            };
            // 只 hook 视频解码器锚点（调用次数少），不 hook FileInputStream/RandomAccessFile 全量构造器
            // 否则抖音启动期海量文件打开请求会让主线程卡死（InputAnrOpt setJavaStuckFlag 反复触发）
            try {
                Class<?> mmr = XposedHelpers.findClass("android.media.MediaMetadataRetriever", cl);
                XposedBridge.hookAllMethods(mmr, "setDataSource", fileHook);
            } catch (Throwable ignored) {}
            try {
                Class<?> me = XposedHelpers.findClass("android.media.MediaExtractor", cl);
                XposedBridge.hookAllMethods(me, "setDataSource", fileHook);
            } catch (Throwable ignored) {}

            XposedBridge.log("[" + TAG + "] PanoFileHook installed (media-only, lightweight)");
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] PanoFileHook install FAIL: " + t);
        }
    }

    private static void tryInject(String path) {
        if (!Config.panoOn()) return;
        if (path == null || path.length() < 5) return;
        String lower = path.toLowerCase();
        if (!lower.endsWith(".mp4") && !lower.endsWith(".mov")) return;
        if (depth.get()) return;

        File f = new File(path);
        if (!f.isFile()) return;
        String key = path + "|" + f.lastModified();
        if (done.contains(key)) return;

        depth.set(true);
        try {
            boolean ok = PanoInjector.inject(f);
            if (ok) done.add(key);
        } finally {
            depth.set(false);
        }
    }
}
