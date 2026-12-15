package com.ming.hongguo.quality;

import de.robv.android.xposed.XC_MethodHook;
import de.robv.android.xposed.XposedBridge;

/**
 * 清晰度选择结果的替换逻辑。
 * 放在独立顶层类里（不用匿名内部类），避免编译产物里出现 EnclosingMethod 属性，
 * 兼容老版本 d8。
 */
public class SelectorHook extends XC_MethodHook {

    /** 只看 1080P 及以上，不降级 */
    private static final String[] PRIORITY = {"ExtremelyHigh", "ExtremelyHighPlus"};

    @Override
    protected void afterHookedMethod(MethodHookParam param) {
        try {
            Object[] supported = (Object[]) param.args[1];
            Object best = pickBest(supported);
            if (best == null) {
                return;
            }
            Object current = param.getResult();
            if (current != null && rank(nameOf(current)) >= rank(nameOf(best))) {
                return;
            }
            param.setResult(best);
            XposedBridge.log("[HongguoQuality] " + param.method.getName()
                    + ": " + nameOf(current) + " -> " + nameOf(best));
        } catch (Throwable t) {
            XposedBridge.log("[HongguoQuality] hook error: " + t);
        }
    }

    private static Object pickBest(Object[] supported) {
        if (supported == null || supported.length == 0) {
            return null;
        }
        for (String want : PRIORITY) {
            for (Object item : supported) {
                if (item != null && want.equals(nameOf(item))) {
                    return item;
                }
            }
        }
        return null;
    }

    private static String nameOf(Object resolution) {
        if (resolution == null) {
            return "null";
        }
        return ((Enum<?>) resolution).name();
    }

    private static int rank(String name) {
        for (int i = 0; i < PRIORITY.length; i++) {
            if (PRIORITY[i].equals(name)) {
                return PRIORITY.length - i;
            }
        }
        return 0;
    }
}
