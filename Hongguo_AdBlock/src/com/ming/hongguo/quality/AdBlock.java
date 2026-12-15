package com.ming.hongguo.quality;

import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import de.robv.android.xposed.XC_MethodHook;
import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;

/**
 * 红果去广告。
 *
 * 红果的广告开关集中在 com.dragon.read.component.biz.api.NsAdApi（服务接口），
 * 真实实现在服务初始化后由 NsAdApi.IMPL 指向。这里在实现类加载后，
 * 把"是否展示广告"的开关全部改成关闭：
 *   - enableRecommendFlowAd / enableSeriesFeedTopViewAd：首页推荐流、剧集流广告
 *   - enableProgressAd / enableFrontAdInspire / enableShowInspireVideoInChapterEndAdLine：播放页/章末广告
 *   - isSplashConfigEmpty=true：让启动时认为没有开屏广告配置
 *   - onTopViewSplashAd / checkCanShowTopView*：顶部浮层广告
 * 只改广告开关，不拦截数据，避免列表错位或卡住。
 */
public final class AdBlock {

    /** boolean 开关 -> 目标返回值 */
    private static final Map<String, Boolean> FLAGS = new HashMap<String, Boolean>();

    /** 返回广告对象的方法 -> 置空 */
    private static final Set<String> NULL_RESULT = new HashSet<String>();

    private static final Set<String> HOOKED_IMPL = Collections.synchronizedSet(new HashSet<String>());
    private static final Set<String> LOGGED = Collections.synchronizedSet(new HashSet<String>());

    private static boolean installed;

    static {
        // 信息流 / 剧集流广告
        FLAGS.put("enableRecommendFlowAd", false);
        FLAGS.put("enableSeriesFeedTopViewAd", false);
        // 播放页 / 章末 / 激励类广告
        FLAGS.put("enableProgressAd", false);
        FLAGS.put("enableFrontAdInspire", false);
        FLAGS.put("isEnableFrontAdInspire", false);
        FLAGS.put("enableShowInspireVideoInChapterEndAdLine", false);
        FLAGS.put("enablePubBookAd", false);
        FLAGS.put("enableRequestAudioInfoFlowAd", false);
        FLAGS.put("enableRequestAudioPatchAd", false);
        // 开屏 / 顶部浮层
        FLAGS.put("isSplashConfigEmpty", true);
        FLAGS.put("onTopViewSplashAd", false);
        FLAGS.put("canOpenCsjSplashShake", false);
        FLAGS.put("checkCanShowTopViewInMainPage", false);
        FLAGS.put("checkCanShowTopViewInReader", false);
        // 缓存的开屏广告数据直接置空
        NULL_RESULT.add("getSplashCacheModel");
    }

    private AdBlock() {
    }

    public static synchronized void install(final ClassLoader cl) {
        if (installed) {
            return;
        }
        installed = true;

        try {
            Class<?> proxy = XposedHelpers.findClass("com.dragon.read.component.biz.api.NsAdApi__ServiceProxy", cl);
            XposedBridge.hookAllMethods(proxy, "newInstance", new XC_MethodHook() {
                @Override
                protected void afterHookedMethod(MethodHookParam param) {
                    Object impl = param.getResult();
                    if (impl != null) {
                        hookImpl(impl.getClass());
                    }
                }
            });
            XposedBridge.log("[HongguoQuality] adblock: waiting for NsAdApi impl");
        } catch (Throwable t) {
            XposedBridge.log("[HongguoQuality] adblock: proxy hook failed: " + t);
        }

        // 兜底：启动页创建时如果 impl 已经就绪就直接挂
        try {
            Class<?> splash = XposedHelpers.findClass("com.dragon.read.pages.splash.SplashActivity", cl);
            XposedBridge.hookAllMethods(splash, "onCreate", new XC_MethodHook() {
                @Override
                protected void beforeHookedMethod(MethodHookParam param) {
                    try {
                        Class<?> api = XposedHelpers.findClass("com.dragon.read.component.biz.api.NsAdApi", cl);
                        Object impl = XposedHelpers.getStaticObjectField(api, "IMPL");
                        if (impl != null) {
                            hookImpl(impl.getClass());
                        }
                    } catch (Throwable ignore) {
                    }
                }
            });
        } catch (Throwable t) {
            XposedBridge.log("[HongguoQuality] adblock: splash fallback failed: " + t);
        }
    }

    private static void hookImpl(Class<?> impl) {
        if (!HOOKED_IMPL.add(impl.getName())) {
            return;
        }
        XposedBridge.log("[HongguoQuality] adblock: impl = " + impl.getName());
        for (Map.Entry<String, Boolean> e : FLAGS.entrySet()) {
            hookBoolean(impl, e.getKey(), e.getValue());
        }
        for (String name : NULL_RESULT) {
            hookNull(impl, name);
        }
    }

    private static void hookBoolean(Class<?> impl, final String name, final boolean value) {
        final XC_MethodHook hook = new XC_MethodHook() {
            @Override
            protected void afterHookedMethod(MethodHookParam param) {
                if (Boolean.valueOf(value).equals(param.getResult())) {
                    return;
                }
                param.setResult(value);
                if (LOGGED.add(name)) {
                    XposedBridge.log("[HongguoQuality] adblock: " + name + " -> " + value);
                }
            }
        };
        hookByName(impl, name, hook);
    }

    private static void hookNull(Class<?> impl, final String name) {
        final XC_MethodHook hook = new XC_MethodHook() {
            @Override
            protected void afterHookedMethod(MethodHookParam param) {
                if (param.getResult() == null) {
                    return;
                }
                param.setResult(null);
                if (LOGGED.add(name)) {
                    XposedBridge.log("[HongguoQuality] adblock: " + name + " -> null");
                }
            }
        };
        hookByName(impl, name, hook);
    }

    /** 在类及其父类里按方法名挂 hook（实现可能继承自基类） */
    private static void hookByName(Class<?> impl, String name, XC_MethodHook hook) {
        for (Class<?> c = impl; c != null && c != Object.class; c = c.getSuperclass()) {
            try {
                XposedBridge.hookAllMethods(c, name, hook);
                return;
            } catch (Throwable ignore) {
                // 当前类没有这个方法，继续往父类找
            }
        }
        XposedBridge.log("[HongguoQuality] adblock: method not found: " + name);
    }
}
