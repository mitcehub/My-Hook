package com.wb.douyin.core;

import android.app.Activity;
import android.util.Log;

import java.lang.reflect.Array;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;

/**
 * 反射扫描当前 Activity 的 Fragment/对象图，找到正在浏览的 Aweme 作品对象。
 * 当前作品对象解析器，去掉 C2/Fog 依赖，明文类名。
 */
public final class AwemeResolver {
    private static final String TAG = "WBDouyin";
    private static final String AWEME_CLASS = "com.ss.android.ugc.aweme.feed.model.Aweme";
    private static final String[] FEED_HINTS = {
            "FeedFragment", "FeedPanel", "ListFragmentPanel", "FeedComponent",
            "RecommendFragment", "DetailPageFragment", "ShareDetail", "Feed"
    };
    private static ClassLoader hostCL;
    private static Class<?> awemeClazz;

    private AwemeResolver() {}

    public static void setHostClassLoader(ClassLoader cl) {
        hostCL = cl;
        awemeClazz = null;
    }

    private static boolean isAweme(Object o) {
        if (o == null || awemeClazz == null) return false;
        return awemeClazz.isInstance(o);
    }

    public static Object resolve(Activity activity) {
        try {
            if (awemeClazz == null) {
                awemeClazz = hostCL != null
                        ? hostCL.loadClass(AWEME_CLASS)
                        : Class.forName(AWEME_CLASS);
            }
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] Aweme class not found: " + t);
            return null;
        }

        Object r = tryLegacy(activity);
        if (r != null) return r;
        r = scanFragments(activity);
        if (r != null) return r;
        return scan(activity, 9, new HashSet<>());
    }

    private static Object tryLegacy(Activity activity) {
        try {
            return XposedHelpers.callMethod(activity, "getRecommendTabCurrentAweme");
        } catch (Throwable ignored) {}
        try {
            return XposedHelpers.callMethod(activity, "getCurrentAweme");
        } catch (Throwable ignored) {}
        return null;
    }

    private static Object scanFragments(Activity activity) {
        Object fm;
        try {
            fm = XposedHelpers.callMethod(activity, "getSupportFragmentManager");
        } catch (Throwable t) {
            return null;
        }
        if (fm == null) return null;
        Object frags;
        try {
            frags = XposedHelpers.callMethod(fm, "getFragments");
        } catch (Throwable t) {
            return null;
        }
        if (!(frags instanceof List)) return null;

        Set<Object> visited = new HashSet<>();
        // 优先：带 getCurrentAweme / getCurrentItem 方法的 Fragment
        for (Object f : (List<?>) frags) {
            if (f != null) {
                Object r = tryPanelMethods(f);
                if (r != null) return r;
            }
        }
        // 其次：名字像 feed 的 Fragment
        for (String hint : FEED_HINTS) {
            for (Object f : (List<?>) frags) {
                if (f != null && f.getClass().getName().contains(hint)) {
                    Object r = scanWithChildren(f, 8, visited);
                    if (r != null) return r;
                }
            }
        }
        // 兜底：所有 Fragment
        for (Object f : (List<?>) frags) {
            if (f != null) {
                Object r = scanWithChildren(f, 8, visited);
                if (r != null) return r;
            }
        }
        return null;
    }

    private static Object tryPanelMethods(Object obj) {
        try {
            for (Class<?> c = obj.getClass(); c != null && c != Object.class; c = c.getSuperclass()) {
                for (Method m : c.getDeclaredMethods()) {
                    if (m.getParameterTypes().length != 0) continue;
                    String n = m.getName();
                    if (n.equals("getCurrentAweme") || n.equals("getRecommendTabCurrentAweme")
                            || n.equals("getCurrentItem")) {
                        try {
                            m.setAccessible(true);
                            Object v = m.invoke(obj);
                            if (isAweme(v)) return v;
                            Object u = unwrapFlow(v, 2);
                            if (u != null) return u;
                        } catch (Throwable ignored) {}
                    }
                }
            }
        } catch (Throwable ignored) {}
        return null;
    }

    private static Object unwrapFlow(Object obj, int depth) {
        if (depth <= 0 || obj == null) return null;
        try {
            Method m = obj.getClass().getMethod("getValue");
            m.setAccessible(true);
            Object v = m.invoke(obj);
            if (isAweme(v)) return v;
            return unwrapFlow(v, depth - 1);
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static Object scanWithChildren(Object obj, int depth, Set<Object> visited) {
        Object r = scan(obj, depth, visited);
        if (r != null) return r;
        Object fm;
        try {
            fm = XposedHelpers.callMethod(obj, "getChildFragmentManager");
        } catch (Throwable ignored) {
            return null;
        }
        if (fm == null) return null;
        Object frags;
        try {
            frags = XposedHelpers.callMethod(fm, "getFragments");
        } catch (Throwable ignored) {
            return null;
        }
        if (frags instanceof List) {
            for (Object f : (List<?>) frags) {
                if (f != null) {
                    Object rr = scanWithChildren(f, depth, visited);
                    if (rr != null) return rr;
                }
            }
        }
        return null;
    }

    /** BFS 遍历对象图找 Aweme 实例 */
    private static Object scan(Object root, int maxDepth, Set<Object> visited) {
        ArrayDeque<Object[]> q = new ArrayDeque<>();
        q.add(new Object[]{root, 0});
        int scanned = 0;
        while (!q.isEmpty()) {
            Object[] pair = q.poll();
            Object o = pair[0];
            int depth = (Integer) pair[1];
            if (o == null || depth > maxDepth) continue;
            if (scanned++ > 60000) return null;
            if (!visited.add(o)) continue;

            if (isAweme(o)) return o;

            if (depth == maxDepth) continue;
            String cname = o.getClass().getName();
            if (cname.startsWith("java.") && !cname.startsWith("java.util"))
                continue;
            if (cname.startsWith("android.util") || cname.startsWith("android.graphics")
                    || cname.startsWith("org.json")) continue;

            try {
                if (o instanceof Map) {
                    for (Object v : ((Map<?, ?>) o).values()) {
                        if (v != null) {
                            if (isAweme(v)) return v;
                            q.add(new Object[]{v, depth + 1});
                        }
                    }
                } else if (o instanceof Iterable) {
                    int i = 0;
                    for (Object v : (Iterable<?>) o) {
                        if (v != null) {
                            if (isAweme(v)) return v;
                            q.add(new Object[]{v, depth + 1});
                        }
                        if (++i > 200) break;
                    }
                } else if (o.getClass().isArray()) {
                    int len = Array.getLength(o);
                    for (int i = 0; i < len && i < 200; i++) {
                        Object v = Array.get(o, i);
                        if (v != null) {
                            if (isAweme(v)) return v;
                            q.add(new Object[]{v, depth + 1});
                        }
                    }
                } else {
                    if (cname.contains("kotlinx.coroutines")) {
                        try {
                            Method m = o.getClass().getMethod("getValue");
                            m.setAccessible(true);
                            Object v = m.invoke(o);
                            if (v != null) {
                                if (isAweme(v)) return v;
                                q.add(new Object[]{v, depth + 1});
                            }
                        } catch (Throwable ignored) {}
                    }
                    for (Class<?> c = o.getClass(); c != null && c != Object.class; c = c.getSuperclass()) {
                        for (Field f : c.getDeclaredFields()) {
                            if (Modifier.isStatic(f.getModifiers())) continue;
                            Class<?> t = f.getType();
                            if (t.isPrimitive() || t == String.class) continue;
                            try {
                                f.setAccessible(true);
                                Object v = f.get(o);
                                if (v != null) {
                                    if (isAweme(v)) return v;
                                    q.add(new Object[]{v, depth + 1});
                                }
                            } catch (Throwable ignored) {}
                        }
                    }
                }
            } catch (Throwable ignored) {}
        }
        return null;
    }
}
