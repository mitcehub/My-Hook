package com.wb.douyin.util;

import java.io.File;
import java.io.FileOutputStream;

/** 写文件日志，避开抖音海量 logcat 冲刷。 */
public final class DebugLog {
    private static final File F = new File(
            "/sdcard/Android/data/com.ss.android.ugc.aweme/files/wb_module/ui_debug.txt");

    private DebugLog() {}

    public static void d(String s) {
        try {
            File dir = F.getParentFile();
            if (dir != null && !dir.exists()) dir.mkdirs();
            FileOutputStream fos = new FileOutputStream(F, true);
            fos.write((System.currentTimeMillis() + " " + s + "\n").getBytes("UTF-8"));
            fos.close();
        } catch (Throwable ignored) {}
    }
}
