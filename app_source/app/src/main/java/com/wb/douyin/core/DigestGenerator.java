package com.wb.douyin.core;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import com.wb.douyin.Config;

import org.json.JSONObject;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;

import de.robv.android.xposed.XposedBridge;

/**
 * 从当前作品对象提取完整字段 -> 写入 Config.shareInfo 缓存 + 复制剪贴板。
 * 点击一次长期复用，每次点击更新。字段是转发来源和音频注入的数据源。
 */
public final class DigestGenerator {
    private static final String TAG = "WBDouyin";
    private static final Handler main = new Handler(Looper.getMainLooper());

    private DigestGenerator() {}

    public static void generate(final Activity activity) {
        if (activity == null) return;
        new Thread(() -> {
            try {
                Object aweme = AwemeResolver.resolve(activity);
                if (aweme == null) {
                    toast(activity, "未找到当前视频，请停在推荐页/作品页再点");
                    return;
                }
                JSONObject info = extract(aweme);
                String json = info.toString();
                Config.setShareInfo(json);
                main.post(() -> {
                    copyClipboard(activity, json);
                    toast(activity, "已复制当前作品信息（" + info.optString("nickname", "") + "）\n可长期使用，再次点击更新");
                });
                XposedBridge.log("[" + TAG + "] digest OK: " + json);
            } catch (Throwable t) {
                XposedBridge.log("[" + TAG + "] digest FAIL: " + t);
                main.post(() -> toast(activity, "取参失败: " + t.getMessage()));
            }
        }, "wb-digest").start();
    }

    /** 提取完整字段（转发来源 + 音频 + 显示） */
    static JSONObject extract(Object aweme) {
        JSONObject o = new JSONObject();
        put(o, "aid",                 getMember(aweme, "aid", "awemeId", "group_id"));
        put(o, "mid",                 nested(aweme, "music", "id", "mid", "id_str"));
        put(o, "uid",                 nested(aweme, "author", "uid", "uid_str"));
        put(o, "secUid",              nested(aweme, "author", "secUid", "sec_uid"));
        put(o, "nickname",            nested(aweme, "author", "nickname", "nick_name"));
        put(o, "createTime",          getMember(aweme, "createTime", "create_time"));
        put(o, "duration",            getMember(aweme, "duration"));
        put(o, "desc",                getMember(aweme, "desc"));
        // 以下为增强字段：便于人工核对与后续扩展
        put(o, "authorName",          nested(aweme, "author", "nickname"));
        put(o, "musicTitle",          nested(aweme, "music", "title"));
        put(o, "musicAuthor",         nested(aweme, "music", "author"));
        return o;
    }

    private static void put(JSONObject o, String key, Object v) {
        try {
            o.put(key, v == null ? "" : v.toString());
        } catch (Throwable ignored) {}
    }

    /** 取对象自身的字段或 getter（含继承链） */
    static Object getMember(Object obj, String... names) {
        if (obj == null) return null;
        for (String name : names) {
            for (Class<?> c = obj.getClass(); c != null && c != Object.class; c = c.getSuperclass()) {
                try {
                    Field f = c.getDeclaredField(name);
                    f.setAccessible(true);
                    Object v = f.get(obj);
                    if (v != null) return v;
                } catch (Throwable ignored) {}
            }
            // getter: getName / isName / name
            String[] getters = {"get" + cap(name), "is" + cap(name), name};
            for (String g : getters) {
                try {
                    Method m = findMethod(obj.getClass(), g);
                    if (m != null) {
                        m.setAccessible(true);
                        Object v = m.invoke(obj);
                        if (v != null) return v;
                    }
                } catch (Throwable ignored) {}
            }
        }
        return null;
    }

    /** 取嵌套对象字段：如 nested(aweme, "author", "uid", "uid_str") */
    private static Object nested(Object parent, String child, String... keys) {
        Object c = getMember(parent, child);
        if (c == null) return null;
        return getMember(c, keys);
    }

    private static Method findMethod(Class<?> c, String name) {
        for (Class<?> k = c; k != null && k != Object.class; k = k.getSuperclass()) {
            for (Method m : k.getDeclaredMethods()) {
                if (m.getName().equals(name) && m.getParameterTypes().length == 0) return m;
            }
        }
        return null;
    }

    private static String cap(String s) {
        if (s == null || s.isEmpty()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static void copyClipboard(Activity activity, String text) {
        try {
            ClipboardManager cm = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("wb_douyin", text));
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] clipboard: " + t);
        }
    }

    private static void toast(Activity activity, String msg) {
        try {
            main.post(() -> Toast.makeText(activity, msg, Toast.LENGTH_SHORT).show());
        } catch (Throwable ignored) {}
    }
}
