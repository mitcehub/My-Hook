package com.wb.douyin;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * 模块配置与取参缓存。
 * 存在抖音应用私有目录（宿主 context），点击一次取参后长期复用，每次点击更新。
 */
public final class Config {
    public static final String SP_NAME = "wb_douyin_module";
    // 通道：0=未启用(不注入), 1=FW(create_scale_type=f_w), 2=FH(create_scale_type=f_h)
    public static final String KEY_CHANNEL = "channel";
    // 是否启用注入总开关
    public static final String KEY_INJECT_ON = "inject_on";
    // 是否启用全景文件注入
    public static final String KEY_PANO_ON = "pano_on";
    // 取参缓存：源作品完整信息 JSON
    public static final String KEY_SHARE_INFO = "share_info";
    // 预检模式：true=命中即阻断不真发
    public static final String KEY_PREFLIGHT = "preflight";
    // 音频注入来源：0=引用源作品音源(music_id=源mid), 1=自有原声(不注入music_id)
    public static final String KEY_AUDIO_MODE = "audio_mode";
    // 特效开关：true=带 stickers 101353263, false=去特效字段
    public static final String KEY_EFFECT_ON = "effect_on";

    private static Context appContext;

    private Config() {}

    public static void init(Context ctx) {
        if (ctx != null) appContext = ctx.getApplicationContext();
    }

    public static Context context() {
        if (appContext != null) return appContext;
        try {
            Object app = Class.forName("android.app.ActivityThread")
                    .getMethod("currentApplication").invoke(null);
            if (app instanceof Context) {
                appContext = ((Context) app).getApplicationContext();
                return appContext;
            }
        } catch (Throwable ignored) {}
        return null;
    }

    public static SharedPreferences sp() {
        Context c = context();
        return c == null ? null : c.getSharedPreferences(SP_NAME, Context.MODE_PRIVATE);
    }

    public static int channel() {
        SharedPreferences s = sp();
        return s == null ? 0 : s.getInt(KEY_CHANNEL, 0);
    }

    public static void setChannel(int ch) {
        SharedPreferences s = sp();
        if (s != null) s.edit().putInt(KEY_CHANNEL, ch).apply();
    }

    public static boolean injectOn() {
        SharedPreferences s = sp();
        return s != null && s.getBoolean(KEY_INJECT_ON, false);
    }

    public static void setInjectOn(boolean on) {
        SharedPreferences s = sp();
        if (s != null) s.edit().putBoolean(KEY_INJECT_ON, on).apply();
    }

    public static boolean panoOn() {
        SharedPreferences s = sp();
        return s != null && s.getBoolean(KEY_PANO_ON, true);
    }

    public static void setPanoOn(boolean on) {
        SharedPreferences s = sp();
        if (s != null) s.edit().putBoolean(KEY_PANO_ON, on).apply();
    }

    public static boolean preflight() {
        SharedPreferences s = sp();
        // 默认真发(false)：检验模式 UI 已隐藏停用，PublishInjector 里的阻断代码保留，
        // 需要恢复检验模式时把此默认值改回 true 或调用 setPreflight(true) 即可。
        return s != null && s.getBoolean(KEY_PREFLIGHT, false);
    }

    public static void setPreflight(boolean on) {
        SharedPreferences s = sp();
        if (s != null) s.edit().putBoolean(KEY_PREFLIGHT, on).apply();
    }

    public static String shareInfo() {
        SharedPreferences s = sp();
        return s == null ? "" : s.getString(KEY_SHARE_INFO, "");
    }

    public static void setShareInfo(String json) {
        SharedPreferences s = sp();
        if (s != null) s.edit().putString(KEY_SHARE_INFO, json).apply();
    }

    /** 通道对应的 create_scale_type 值（urlencoded） */
    public static String scaleValue() {
        return channel() == 1 ? "%5B%22f_w%22%5D" : "%5B%22f_h%22%5D";
    }

    public static String channelName() {
        int ch = channel();
        return ch == 1 ? "FW (f_w)" : ch == 2 ? "FH (f_h)" : "未选择";
    }

    public static int audioMode() {
        // 2026-12-14 重构：音源锁定"自有原声"(1)。
        // audio_mode=0(引用源作品音源) 会注入 music_id=源mid，导致播放别人声音+声音截断，
        // 且与"纯净转发标(不带源锚点)"路线自相矛盾。音源下拉已从面板删除，
        // 此处恒返回 1，彻底杜绝历史 SP 残留的 audio_mode=0 复活该问题。
        return 1;
    }

    public static void setAudioMode(int m) {
        // 兼容旧调用：无论传入何值，一律写 1（原声锁定）。
        SharedPreferences s = sp();
        if (s != null) s.edit().putInt(KEY_AUDIO_MODE, 1).apply();
    }

    public static boolean effectOn() {
        SharedPreferences s = sp();
        return s == null || s.getBoolean(KEY_EFFECT_ON, true); // 默认带特效
    }

    public static void setEffectOn(boolean on) {
        SharedPreferences s = sp();
        if (s != null) s.edit().putBoolean(KEY_EFFECT_ON, on).apply();
    }

    /** 悬浮文字第二行：与面板选项文案一致，明确列出"转发"。关闭的项省略（压缩长度）。 */
    public static String funcName() {
        StringBuilder sb = new StringBuilder();
        if (panoOn()) sb.append("全景+");
        // 转发=aweme_type=12，是恒注入能力，2026-12-14 按用户要求明确回显。
        sb.append("转发+");
        if (effectOn()) sb.append("特效+");
        sb.append(channel() == 1 ? "FW" : channel() == 2 ? "FH" : "未选");
        sb.append("·").append(audioMode() == 0 ? "源音" : "原声");
        return sb.toString();
    }
}
