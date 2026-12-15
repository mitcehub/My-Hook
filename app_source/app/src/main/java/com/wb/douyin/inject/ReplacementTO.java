package com.wb.douyin.inject;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;

import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;

/**
 * 用动态代理实现 com.bytedance.retrofit2.mime.TypedOutput，
 * 替换 Request.body 字段，让抖音把我们的注入 body 写进网络请求。
 *
 * 2026-12-14 修复（审查 P0-2）：LSPosed 下模块类与宿主类由不同 ClassLoader 加载，
 * 必须用宿主 CL 查找宿主接口并生成代理，否则 findClass 静默失败返回 null。
 * 所有失败分支打 XposedBridge 日志，杜绝"dump 正确但服务端没收到"的静默故障。
 */
public final class ReplacementTO {
    private static final String TAG = "WBDouyin";
    private static ClassLoader hostCL;

    private ReplacementTO() {}

    /** 由 PublishInjector.install 传入宿主 ClassLoader */
    static void install(ClassLoader cl) { hostCL = cl; }

    private static ClassLoader cl() {
        return hostCL != null ? hostCL : ReplacementTO.class.getClassLoader();
    }

    /** 构造 TypedOutput 代理对象 */
    static Object create(String body, String mime) {
        try {
            ClassLoader cl = cl();
            final Class<?> toClass = XposedHelpers.findClass("com.bytedance.retrofit2.mime.TypedOutput", cl);
            final byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            final String finalMime = (mime == null || mime.isEmpty())
                    ? "application/x-www-form-urlencoded; charset=UTF-8" : mime;

            InvocationHandler handler = new InvocationHandler() {
                @Override
                public Object invoke(Object proxy, Method method, Object[] args) {
                    String name = method.getName();
                    try {
                        switch (name) {
                            case "fileName":   return null;
                            case "length":     return (long) bytes.length;
                            case "mimeType":   return finalMime;
                            case "writeTo":
                                if (args != null && args.length > 0 && args[0] instanceof java.io.OutputStream) {
                                    ((java.io.OutputStream) args[0]).write(bytes);
                                }
                                return null;
                            case "toString":  return "ReplacementTO[" + bytes.length + "]";
                            case "hashCode": return System.identityHashCode(proxy);
                            case "equals":   return proxy == args[0];
                            default: return defaultValue(method.getReturnType());
                        }
                    } catch (Throwable t) {
                        XposedBridge.log("[" + TAG + "] TO.invoke " + name + " err: " + t);
                        return defaultValue(method.getReturnType());
                    }
                }
            };
            return Proxy.newProxyInstance(cl, new Class<?>[]{toClass}, handler);
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] create TypedOutput FAIL: " + t);
            return null;
        }
    }

    /** 构造 okhttp3.RequestBody（替换 requestBody 字段，双保险） */
    static Object createOkHttpBody(String body, String mime) {
        try {
            ClassLoader cl = cl();
            Class<?> mt = XposedHelpers.findClass("okhttp3.MediaType", cl);
            Class<?> rb = XposedHelpers.findClass("okhttp3.RequestBody", cl);
            final String finalMime = (mime == null || mime.isEmpty())
                    ? "application/x-www-form-urlencoded; charset=UTF-8" : mime;
            Object mediaType = XposedHelpers.callStaticMethod(mt, "parse", finalMime);
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            try {
                return XposedHelpers.callStaticMethod(rb, "create", mediaType, bytes);
            } catch (Throwable staticFail) {
                // OkHttp4 Kotlin 伴生对象形态兜底
                Object companion = XposedHelpers.getStaticObjectField(rb, "Companion");
                if (companion != null) {
                    return XposedHelpers.callMethod(companion, "create", mediaType, bytes);
                }
                throw staticFail;
            }
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] createOkHttpBody FAIL: " + t);
            return null;
        }
    }

    private static Object defaultValue(Class<?> t) {
        if (!t.isPrimitive()) return null;
        if (t == boolean.class) return false;
        if (t == char.class) return (char) 0;
        if (t == byte.class) return (byte) 0;
        if (t == short.class) return (short) 0;
        if (t == int.class) return 0;
        if (t == long.class) return 0L;
        if (t == float.class) return 0f;
        if (t == double.class) return 0d;
        return null;
    }
}
