package com.wb.douyin.ui;

import android.app.Activity;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;

import com.wb.douyin.Config;
import com.wb.douyin.core.DigestGenerator;
import com.wb.douyin.util.DebugLog;

import de.robv.android.xposed.XposedBridge;

/**
 * 固定在屏幕正中的黄色大字悬浮按钮（不可拖动）：
 *  - 单击：取参（缓存+剪贴板）
 *  - 长按：弹出通道面板（FW/FH + 确定）
 */
public final class FloatButton {
    private static final String TAG = "WBDouyin";
    private static final Handler main = new Handler(Looper.getMainLooper());
    private static View btn;
    private static WindowManager wm;
    private static Activity host;
    private static boolean shown;

    private FloatButton() {}

    public static void ensureShown(Activity activity) {
        main.post(() -> {
            try {
                if (shown && btn != null && host == activity && btn.isAttachedToWindow()) return;
                if (shown) detach();
                show(activity);
            } catch (Throwable t) {
                XposedBridge.log("[" + TAG + "] float ensure: " + t);
                DebugLog.d("ensure FAIL " + t);
            }
        });
    }

    /** 进入发布/拍摄/编辑链路时隐藏黄字 + 面板，避免遮挡发布控件；离开后由 ensureShown 恢复 */
    public static void ensureHidden() {
        main.post(() -> {
            try {
                if (shown) detach();
                com.wb.douyin.ui.ChannelPanel.hide();
            } catch (Throwable t) {
                XposedBridge.log("[" + TAG + "] float ensureHidden: " + t);
            }
        });
    }

    public static void onActivityDestroyed(Activity activity) {
        if (host == activity) {
            shown = false;
            btn = null;
            host = null;
        }
    }

    public static void refresh() {
        main.post(() -> { if (btn != null) btn.invalidate(); });
    }

    private static void detach() {
        try {
            if (wm != null && btn != null) wm.removeView(btn);
        } catch (Throwable ignored) {}
        shown = false;
        btn = null;
        host = null;
    }

    private static void show(Activity activity) {
        if (shown || btn != null || activity.isFinishing()) return;
        try {
            StrokeView view = new StrokeView(activity);
            WindowManager.LayoutParams p = new WindowManager.LayoutParams();
            p.type = WindowManager.LayoutParams.TYPE_APPLICATION;
            p.format = android.graphics.PixelFormat.TRANSLUCENT;
            p.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                    | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL;
            p.gravity = Gravity.CENTER;
            p.width = WindowManager.LayoutParams.WRAP_CONTENT;
            p.height = WindowManager.LayoutParams.WRAP_CONTENT;
            p.x = 0;
            p.y = -(int) (activity.getResources().getDisplayMetrics().density * 90); // 整体上移一点

            final long[] downAt = new long[1];
            final boolean[] longFired = new boolean[1];
            final Runnable[] longTask = new Runnable[1];
            view.setOnTouchListener((v, e) -> {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downAt[0] = System.currentTimeMillis();
                        longFired[0] = false;
                        DebugLog.d("DOWN x=" + e.getX() + " y=" + e.getY());
                        longTask[0] = () -> {
                            longFired[0] = true;
                            DebugLog.d("LONGFIRE -> toggle panel");
                            ChannelPanel.toggle(host);
                        };
                        main.postDelayed(longTask[0], 500);
                        return true;
                    case MotionEvent.ACTION_UP:
                        main.removeCallbacks(longTask[0]);
                        if (!longFired[0] && System.currentTimeMillis() - downAt[0] < 500) {
                            DebugLog.d("CLICK -> digest");
                            ChannelPanel.hide();
                            DigestGenerator.generate(host);
                        } else {
                            DebugLog.d("UP longFired=" + longFired[0]);
                        }
                        return true;
                    case MotionEvent.ACTION_CANCEL:
                        main.removeCallbacks(longTask[0]);
                        return true;
                    default:
                        return true;
                }
            });

            WindowManager manager = activity.getWindowManager();
            manager.addView(view, p);
            wm = manager;
            btn = view;
            host = activity;
            shown = true;
            XposedBridge.log("[" + TAG + "] float button shown (center, yellow)");
            DebugLog.d("SHOW ok w=" + view.getWidth() + " h=" + view.getHeight());
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] float show FAIL: " + t);
            DebugLog.d("SHOW FAIL " + t);
        }
    }

    /** 黄色描边大字 + 透明背景，紧凑测量（只占文字本身大小，不拦截整屏） */
    private static final class StrokeView extends View {
        private final Paint bigFill, bigStroke, smallFill, smallStroke;
        private final float tsBig, tsSmall, gap;
        private final String line1 = "点击复制视频信息";

        StrokeView(Activity activity) {
            super(activity);
            float density = activity.getResources().getDisplayMetrics().density;
            tsBig = density * 24f;
            tsSmall = density * 15f;
            gap = density * 6f;

            bigFill = fillPaint(0xFFFFEB3B, tsBig);
            smallFill = fillPaint(0xFFFFD54F, tsSmall);
            bigStroke = strokePaint(tsBig, density * 3f);
            smallStroke = strokePaint(tsSmall, density * 2f);

            setBackgroundColor(Color.TRANSPARENT);
            setClickable(true);
            setLongClickable(true);
            int pad = (int) (density * 12);
            setPadding(pad, (int) (density * 8), pad, (int) (density * 8));
        }

        private Paint fillPaint(int color, float size) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(color);
            p.setTextSize(size);
            p.setStyle(Paint.Style.FILL);
            p.setTextAlign(Paint.Align.CENTER);
            return p;
        }

        private Paint strokePaint(float size, float width) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(Color.BLACK);
            p.setTextSize(size);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(width);
            p.setStrokeJoin(Paint.Join.ROUND);
            p.setTextAlign(Paint.Align.CENTER);
            return p;
        }

        @Override
        protected void onMeasure(int wSpec, int hSpec) {
            String line2 = Config.funcName();
            float w = Math.max(bigFill.measureText(line1), smallFill.measureText(line2))
                    + getPaddingLeft() + getPaddingRight() + 8f;
            Paint.FontMetrics bf = bigFill.getFontMetrics();
            Paint.FontMetrics sf = smallFill.getFontMetrics();
            float h = (bf.descent - bf.ascent) + (sf.descent - sf.ascent) + gap
                    + getPaddingTop() + getPaddingBottom();
            setMeasuredDimension((int) Math.ceil(w), (int) Math.ceil(h));
        }

        private void drawLine(Canvas c, String text, float x, float y, Paint fill, Paint stroke) {
            c.drawText(text, x, y, stroke);
            c.drawText(text, x, y, fill);
        }

        @Override
        protected void onDraw(Canvas c) {
            super.onDraw(c);
            float cx = getWidth() / 2f;
            Paint.FontMetrics bf = bigFill.getFontMetrics();
            Paint.FontMetrics sf = smallFill.getFontMetrics();
            float y1 = getPaddingTop() - bf.ascent;
            float y2 = getPaddingTop() + (bf.descent - bf.ascent) + gap - sf.ascent;
            drawLine(c, line1, cx, y1, bigFill, bigStroke);
            String line2 = Config.funcName();
            drawLine(c, line2, cx, y2, smallFill, smallStroke);
        }
    }
}
