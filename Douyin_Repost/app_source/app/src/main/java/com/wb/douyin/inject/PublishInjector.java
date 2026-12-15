package com.wb.douyin.inject;

import com.wb.douyin.Config;

import java.io.ByteArrayOutputStream;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.regex.Matcher;

import de.robv.android.xposed.XC_MethodHook;
import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;

/**
 * 发布注入核心：hook com.bytedance.retrofit2.client.Request.$init，
 * 在 create/aweme 请求里改写 body：12号纯净转发标(固定字段+原声) + 通道 scale。
 * 不注入/不删除源锚点，保留抖音原生值（v3.0 真发验证形态）。
 *
 * 锚点 Request.$init 已实测：后置也能命中，631 条请求验证有效。
 */
public final class PublishInjector {
    private static final String TAG = "WBDouyin";
    private static final String REQUEST_CLASS = "com.bytedance.retrofit2.client.Request";
    private static final String DIR = "/sdcard/Android/data/com.ss.android.ugc.aweme/files/wb_module/";
    private static Field bodyField;
    private static Field requestBodyField;
    private static int hitCounter = 0;

    private PublishInjector() {}

    public static void install(ClassLoader cl) {
        try {
            // P0-2：把宿主 ClassLoader 传给替换器，保证 findClass/Proxy 在宿主可见
            ReplacementTO.install(cl);
            final Class<?> req = XposedHelpers.findClass(REQUEST_CLASS, cl);
            try {
                bodyField = req.getDeclaredField("body");
                bodyField.setAccessible(true);
            } catch (Throwable t) {
                XposedBridge.log("[" + TAG + "] bodyField: " + t);
            }
            try {
                requestBodyField = req.getDeclaredField("requestBody");
                requestBodyField.setAccessible(true);
            } catch (Throwable ignored) {}

            XposedBridge.hookAllConstructors(req, new XC_MethodHook() {
                @Override
                protected void afterHookedMethod(MethodHookParam param) throws Throwable {
                    try { onRequest(param.thisObject); }
                    catch (Throwable t) { XposedBridge.log("[" + TAG + "] hook err: " + t); }
                }
            });
            XposedBridge.log("[" + TAG + "] PublishInjector installed on " + REQUEST_CLASS);
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] PublishInjector install FAIL: " + t);
        }
    }

    private static void onRequest(Object request) {
        String url = "";
        try { url = String.valueOf(XposedHelpers.callMethod(request, "getUrl")); } catch (Throwable ignored) {}
        // 收紧匹配（审查 P0-2）：真实接口是 /aweme/v1/create/aweme/?...，
        // 必须带尾斜杠，避免 query 里含 create/aweme 字样的其它请求被误注入。
        if (url.indexOf("create/aweme/") < 0) return;

        if (!Config.injectOn()) {
            XposedBridge.log("[" + TAG + "] create/aweme hit but inject OFF, pass");
            return;
        }
        if (Config.channel() == 0) {
            XposedBridge.log("[" + TAG + "] no channel selected, pass");
            return;
        }
        // 2026-12-14 重构：纯净转发标不再注入源锚点，故不再依赖取参(shareInfo)。
        // 没有先点黄字取参也能正常注入发布；取参仍保留作为"复制作品信息"功能。
        if (!FwdBuilder.ready()) {
            XposedBridge.log("[" + TAG + "] FwdTemplate not ready, pass");
            return;
        }

        // 读原始 body
        Object body = null;
        try { body = XposedHelpers.callMethod(request, "getBody"); } catch (Throwable ignored) {}
        if (body == null) {
            XposedBridge.log("[" + TAG + "] no body");
            return;
        }
        String bodyStr;
        String mime;
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            XposedHelpers.callMethod(body, "writeTo", bos);
            bodyStr = new String(bos.toByteArray(), StandardCharsets.UTF_8);
            mime = String.valueOf(XposedHelpers.callMethod(body, "mimeType"));
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] read body FAIL: " + t);
            return;
        }

        // 构造注入字段（纯净转发标：固定字段+原声，不再依赖取参/源锚点）
        Map<String, String> fields = FwdBuilder.build();
        if (fields == null) {
            XposedBridge.log("[" + TAG + "] build fields null (template not ready), PASS no inject");
            return;
        }
        String nb = applyFields(bodyStr, fields);
        // 自有原声（audio_mode 恒为 1）：官方转发模板 body_1579 自带 music_id=源作品音乐，
        // FwdBuilder 已不注入新值，但原 body 里的旧 music_id 仍在 → 会播放别人的声音并截断时长。
        // 必须在 body 层真正删除，服务端才会从我们上传的视频音轨抽取全程原声。
        // 【切勿再动源锚点】v2.4 曾连 share_from/interaction_stickers/sticker_text/
        // related_review_content/misc_info 一起删，真发黑屏（misc.original_group_id=-1 无效源）。
        // 纯净转发标路线：不注入也不删除这组字段，保留抖音原生值 → 真发正常、无贴纸、无截断。
        nb = dropFields(nb, new String[]{"music_id", "music_edited_from"});
        // 核心：aweme_type=12 + 通道 scale
        nb = setField(nb, "aweme_type", "12");
        nb = setField(nb, "create_scale_type", Config.scaleValue());
        // 去日常标记
        nb = dropFields(nb, new String[]{"is_story", "is_25_story", "story_group_info",
                "user_story_ttl", "user_story_interactive", "share_to_story_type",
                "is_new_share", "is_share_from_share"});

        XposedBridge.log("[" + TAG + "] INJECT len " + bodyStr.length() + "->" + nb.length()
                + " ch=" + Config.channelName()
                + " aweme_type12=" + nb.contains("aweme_type=12")
                + " scale=" + nb.contains("create_scale_type=")
                + " preflight=" + Config.preflight());

        // 替换 body（P0-1：替换器返回 null 时保留原 body，绝不写 null 抹掉请求）
        boolean replaced = false;
        try {
            Object newTO = ReplacementTO.create(nb, mime);
            if (newTO == null) {
                XposedBridge.log("[" + TAG + "] ERROR TypedOutput create returned null, keep original body");
            } else if (bodyField != null) {
                bodyField.set(request, newTO);
                replaced = true;
            } else {
                XposedBridge.log("[" + TAG + "] ERROR bodyField null, keep original body");
            }
            if (requestBodyField != null) {
                Object curRB = requestBodyField.get(request);
                if (curRB != null) {
                    Object newRB = ReplacementTO.createOkHttpBody(nb, mime);
                    if (newRB != null) {
                        requestBodyField.set(request, newRB);
                        replaced = true;
                    } else {
                        XposedBridge.log("[" + TAG + "] WARN okHttpBody create returned null");
                    }
                }
            }
            XposedBridge.log("[" + TAG + "] body replaced " + (replaced ? "OK" : "FAIL(kept original)"));
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] replace FAIL: " + t + " (original body kept)");
        }
        // 替换器完全失败：宁可让这次发布失败，也不放未注入的原始 body 出去
        // （真发态下若静默放行，用户以为注入了，实际发的是普通作品）
        if (!replaced) {
            XposedBridge.log("[" + TAG + "] ACTION=ABORT (replace failed, no body sent)");
            throw new RuntimeException("WB_REPLACE_ABORT");
        }

        // 落盘 body 到公共目录便于核对
        dumpBody(nb);

        if (Config.preflight()) {
            XposedBridge.log("[" + TAG + "] ACTION=BLOCK (preflight)");
            throw new RuntimeException("WB_PREFLIGHT_BLOCK");
        }
        XposedBridge.log("[" + TAG + "] ACTION=GO");
    }

    private static String applyFields(String body, Map<String, String> fields) {
        String b = body;
        for (Map.Entry<String, String> e : fields.entrySet()) {
            b = setField(b, e.getKey(), e.getValue());
        }
        return b;
    }

    private static String setField(String body, String key, String val) {
        String re = "(^|&)" + key + "=[^&]*";
        if (body.matches("(?s).*" + re + ".*")) {
            // 修复 12-14 真发黑屏：上一版对整个 replacement 调 quoteReplacement，
            // 把正则组引用 $1 也转义成字面 "$1"，污染了 body 的分隔符（21 处）。
            // 正确做法：只 quote 值部分，组引用 $1 必须保留原样。
            return body.replaceFirst(re, "$1" + key + "=" + Matcher.quoteReplacement(val));
        }
        return body + "&" + key + "=" + val;
    }

    private static String dropFields(String body, String[] keys) {
        String b = body;
        for (String k : keys) b = b.replaceAll("(^|&)" + k + "=[^&]*", "$1");
        // P1-4：连续 && 可能多层，循环折叠到稳定，再清首尾
        while (b.contains("&&")) b = b.replace("&&", "&");
        if (b.startsWith("&")) b = b.substring(1);
        if (b.endsWith("&")) b = b.substring(0, b.length() - 1);
        return b;
    }

    private static void dumpBody(String body) {
        try {
            java.io.File dir = new java.io.File(DIR);
            if (!dir.exists()) dir.mkdirs();
            java.io.File f = new java.io.File(dir, "inject_body_" + (++hitCounter) + ".txt");
            java.io.FileOutputStream fos = new java.io.FileOutputStream(f, false);
            fos.write(body.getBytes(StandardCharsets.UTF_8));
            fos.close();
        } catch (Throwable ignored) {}
    }
}
