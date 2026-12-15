package com.wb.douyin;

import android.app.Activity;
import android.app.Application;
import android.content.Context;

import com.wb.douyin.core.AwemeResolver;
import com.wb.douyin.inject.FwdBuilder;
import com.wb.douyin.inject.PublishInjector;
import com.wb.douyin.pano.PanoFileHook;
import com.wb.douyin.ui.FloatButton;

import java.util.concurrent.atomic.AtomicBoolean;

import de.robv.android.xposed.IXposedHookLoadPackage;
import de.robv.android.xposed.XC_MethodHook;
import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;
import de.robv.android.xposed.callbacks.XC_LoadPackage;

/**
 * Appium Settings LSPosed 模块入口。
 * 功能：
 *  1. 悬浮「复制视频信息」按钮 —— 取当前作品完整字段，缓存+剪贴板
 *  2. 长按切换 FW/FH 通道(均带全景)、特效开关；音源锁定原声，真发模式
 *  3. 发布时注入 12号纯净转发标(固定字段+原声) + 通道 scale；不碰源锚点
 *  4. 全景文件注入（GSpherical XMP，stco 偏移修正）
 */
public class HookEntry implements IXposedHookLoadPackage {
    private static final String TAG = "WBDouyin";
    private static final String TARGET = "com.ss.android.ugc.aweme";
    private final AtomicBoolean runtimeStarted = new AtomicBoolean(false);
    private final AtomicBoolean uiHooked = new AtomicBoolean(false);

    @Override
    public void handleLoadPackage(XC_LoadPackage.LoadPackageParam lp) {
        String proc = lp.processName == null ? "" : lp.processName;
        String pkg = lp.packageName == null ? "" : lp.packageName;
        // 放宽匹配：抖音加固后 packageName 可能是占位符/变形，processName 才是真包名。
        // 只要包或进程名任一含 aweme 就处理，避免主进程被漏掉。
        boolean matched = pkg.contains("aweme") || proc.contains("aweme");
        if (!matched) return;
        final boolean isMain = !proc.contains(":") && (proc.isEmpty() || proc.endsWith(".aweme"));
        XposedBridge.log("[" + TAG + "] loaded pkg=" + pkg + " proc=" + proc + " main=" + isMain);

        // 发布注入 + 全景 hook：所有进程都装（create/aweme 可能在子进程）
        try {
            AwemeResolver.setHostClassLoader(lp.classLoader);
            FwdBuilder.init(contextSafely());
            PublishInjector.install(lp.classLoader);
            PanoFileHook.install(lp.classLoader); // 轻量版：仅 hook 视频解码器锚点
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] core install FAIL: " + t);
        }

        if (!isMain) return;

        // UI hook（主进程）
        installUiHooks();

        // Application.attach 拿 context 初始化配置
        try {
            XposedHelpers.findAndHookMethod(Application.class, "attach", Context.class, new XC_MethodHook() {
                @Override
                protected void afterHookedMethod(MethodHookParam p) {
                    Context ctx = (Context) p.thisObject;
                    Config.init(ctx);
                    FwdBuilder.init(ctx.getApplicationContext());
                    startRuntime();
                }
            });
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] attach hook FAIL: " + t);
        }
    }

    private void installUiHooks() {
        if (!uiHooked.compareAndSet(false, true)) return;
        try {
            XposedHelpers.findAndHookMethod(Activity.class, "onResume", new XC_MethodHook() {
                @Override
                protected void afterHookedMethod(MethodHookParam p) {
                    try {
                        Activity a = (Activity) p.thisObject;
                        if (isPublishScreen(a)) FloatButton.ensureHidden();
                        else FloatButton.ensureShown(a);
                    } catch (Throwable ignored) {}
                }
            });
            XposedHelpers.findAndHookMethod(Activity.class, "onDestroy", new XC_MethodHook() {
                @Override
                protected void afterHookedMethod(MethodHookParam p) {
                    FloatButton.onActivityDestroyed((Activity) p.thisObject);
                }
            });
            XposedBridge.log("[" + TAG + "] UI hooks installed");
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] UI hook FAIL: " + t);
        }
    }

    /** 发布/拍摄/编辑链路界面：这些页面隐藏黄字，避免遮挡发布控件 */
    private static boolean isPublishScreen(Activity a) {
        if (a == null) return false;
        try {
            String n = a.getClass().getName();
            // 拍摄/发布/编辑/封面 四个环节都隐藏；用片段匹配避免混淆类全名差异
            return n.contains("shortvideo") && (
                    n.contains("Publish") || n.contains("Record") || n.contains("Camera")
                            || n.contains("Edit") || n.contains("Capture") || n.contains("Shoot"))
                    || n.contains("tools.infini") && (n.contains("Edit") || n.contains("Infini"))
                    || n.contains("PublishActivity");
        } catch (Throwable t) {
            return false;
        }
    }

    private void startRuntime() {
        if (!runtimeStarted.compareAndSet(false, true)) return;
        XposedBridge.log("[" + TAG + "] runtime started. channel=" + Config.channelName()
                + " injectOn=" + Config.injectOn() + " pano=" + Config.panoOn()
                + " preflight=" + Config.preflight());
    }

    private static Context contextSafely() {
        try {
            Object app = Class.forName("android.app.ActivityThread")
                    .getMethod("currentApplication").invoke(null);
            return app instanceof Context ? (Context) app : null;
        } catch (Throwable t) {
            return null;
        }
    }
}
