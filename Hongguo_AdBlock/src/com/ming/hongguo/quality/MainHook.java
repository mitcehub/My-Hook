package com.ming.hongguo.quality;

import java.lang.reflect.Array;
import java.lang.reflect.Method;

import de.robv.android.xposed.IXposedHookLoadPackage;
import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;
import de.robv.android.xposed.callbacks.XC_LoadPackage;

/**
 * 红果免费短剧（com.phoenix.read）默认清晰度提升。
 *
 * 播放前清晰度由 ds3.o$a 的两个方法决定：
 *   a(VideoModel, Resolution[], String, int)  —— 播放前选清晰度（默认 720P）
 *   d(VideoModel, Resolution[], String, int)  —— 预加载选清晰度
 * 这里在结果返回后，若视频支持 1080P 就替换成 1080P；不支持时保持原结果。
 * 只影响"默认/自动"选择，播放器里手动切换清晰度不受影响。
 */
public class MainHook implements IXposedHookLoadPackage {

    private static final String TARGET_PACKAGE = "com.phoenix.read";

    @Override
    public void handleLoadPackage(XC_LoadPackage.LoadPackageParam lpparam) {
        if (!TARGET_PACKAGE.equals(lpparam.packageName)) {
            return;
        }

        try {
            Class<?> selector = XposedHelpers.findClass("ds3.o$a", lpparam.classLoader);
            Class<?> videoModel = XposedHelpers.findClass("com.ss.ttvideoengine.model.VideoModel", lpparam.classLoader);
            Class<?> resolution = XposedHelpers.findClass("com.ss.ttvideoengine.Resolution", lpparam.classLoader);
            Class<?> resolutionArray = Array.newInstance(resolution, 0).getClass();

            Method a = XposedHelpers.findMethodExact(selector, "a", videoModel, resolutionArray, String.class, int.class);
            Method d = XposedHelpers.findMethodExact(selector, "d", videoModel, resolutionArray, String.class, int.class);

            SelectorHook hook = new SelectorHook();
            XposedBridge.hookMethod(a, hook);
            XposedBridge.hookMethod(d, hook);
            XposedBridge.log("[HongguoQuality] hooks installed on ds3.o$a.a / ds3.o$a.d");
        } catch (Throwable t) {
            XposedBridge.log("[HongguoQuality] init failed (app version changed?): " + t);
        }

        AdBlock.install(lpparam.classLoader);
    }
}
