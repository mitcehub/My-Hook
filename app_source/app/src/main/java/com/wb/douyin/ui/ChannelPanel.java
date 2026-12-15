package com.wb.douyin.ui;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import com.wb.douyin.Config;
import com.wb.douyin.util.DebugLog;

import de.robv.android.xposed.XposedBridge;

/**
 * 一个下拉（功能选择）+ 确定按钮。
 * 长按悬浮文字打开，点确定应用全部配置（默认真发）。
 * 2026-12-14 重构：
 *  - 删除"纯转发"通道项，只保留带全景的 4 项（全景是必选项）。
 *  - 删除"音频来源"下拉，锁定自有原声——引用源作品音源是"别人声音/声音截断"的根源，
 *    且与"纯净转发标(不带源锚点)"路线冲突。Config.audioMode() 恒为 1。
 * 检验模式下拉已隐藏停用，代码保留便于以后恢复；PublishInjector 的 preflight 阻断逻辑未删除。
 */
public final class ChannelPanel {
    private static final String TAG = "WBDouyin";
    private static final Handler main = new Handler(Looper.getMainLooper());
    private static View panel;
    private static WindowManager wm;

    // 功能选择项：每项 = [channel, panoOn, effectOn]
    // 1=FW(f_w) / 2=FH(f_h)；全景=文件注入蓝标（必选）；特效=101353263
    // 2026-12-14：删除 4 个 pano=0 的"纯转发"项，只保留带全景的 4 项。
    private static final String[] FUNC_LABELS = {
            "全景 + 转发 + 特效 + FH",
            "全景 + 转发 + 特效 + FW",
            "全景 + 转发 + FH",
            "全景 + 转发 + FW",
    };
    private static final int[][] FUNC_CONF = {
            {2, 1, 1}, {1, 1, 1},
            {2, 1, 0}, {1, 1, 0},
    };
    // 音源下拉已删除：锁定自有原声（Config.audioMode() 恒为 1）。
    // 保留常量仅作语义记录，避免误恢复；恢复时注意 audio_mode=0 会带别人声音。
    @SuppressWarnings("unused")
    private static final String[] AUDIO_LABELS = {
            "引用源作品音源",    // 0: 已废弃 —— 会注入 music_id=源mid，播放源作品声音并截断时长
            "自有原声(锁定)",    // 1: 唯一路径 —— 不注入 music_id，服务端从我们视频音轨抽全程原声
    };
    private static final String[] MODE_LABELS = {
            "检验模式(阻断测试)", // 0: preflight=true
            "真发模式(放行)",    // 1: preflight=false
    };

    private ChannelPanel() {}

    public static void toggle(Activity activity) {
        DebugLog.d("PANEL toggle activity=" + (activity == null ? "null" : activity.getClass().getSimpleName())
                + " curPanel=" + (panel == null ? "null" : "exists"));
        main.post(() -> {
            if (panel != null) hideNow();
            else show(activity);
        });
    }

    private static void hideNow() {
        try {
            if (wm != null && panel != null) wm.removeView(panel);
        } catch (Throwable ignored) {}
        panel = null;
    }

    public static void hide() {
        main.post(ChannelPanel::hideNow);
    }

    private static void show(Activity activity) {
        DebugLog.d("PANEL show enter activity=" + (activity == null ? "null" : "ok")
                + " finishing=" + (activity != null && activity.isFinishing()));
        if (activity == null || activity.isFinishing()) return;
        try {
            hideNow();

            LinearLayout box = new LinearLayout(activity);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setBackgroundColor(0xF0242424);
            box.setPadding(36, 24, 36, 24);

            int ch = Config.channel();
            boolean pano = Config.panoOn();
            boolean effect = Config.effectOn();
            boolean preflight = Config.preflight(); // 保留：恢复检验模式下拉时使用

            int funcIdx = funcIndex(ch, pano, effect);
            Spinner spFunc = spinner(activity, FUNC_LABELS, funcIdx >= 0 ? funcIdx : 0);
            // 音源下拉已删除：锁定自有原声，不再显示（Config.audioMode() 恒为 1）。
            // 检验模式下拉 UI 已隐藏停用（代码保留便于以后恢复）：
            //   恢复时打开下面 3 行 addView + 确认里的 mi 读取 + Toast 分支即可。
            //   Spinner spMode = spinner(activity, MODE_LABELS, preflight ? 0 : 1);
            //   box.addView(rowLabel(activity, "检验模式"));
            //   box.addView(spMode);

            box.addView(rowLabel(activity, "功能选择"));
            box.addView(spFunc);

            Button confirm = new Button(activity);
            confirm.setText("确  定");
            confirm.setTextColor(Color.WHITE);
            confirm.setAllCaps(false);
            confirm.setBackgroundColor(0xFF1976D2);
            LinearLayout.LayoutParams cbp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            cbp.topMargin = 24;
            confirm.setLayoutParams(cbp);
            confirm.setOnClickListener(v -> {
                int fi = spFunc.getSelectedItemPosition();
                if (fi < 0 || fi >= FUNC_CONF.length) {
                    Toast.makeText(activity, "请选择功能", Toast.LENGTH_SHORT).show();
                    return;
                }
                int[] conf = FUNC_CONF[fi];
                Config.setChannel(conf[0]);
                Config.setPanoOn(conf[1] == 1);
                Config.setEffectOn(conf[2] == 1);
                // 音源锁定自有原声(1)：覆盖历史残留的 audio_mode=0，杜绝别人声音/截断
                Config.setAudioMode(1);
                // 检验模式 UI 已隐藏：确定即强制真发，覆盖任何历史残留的 preflight=true
                Config.setPreflight(false);
                Config.setInjectOn(true); // 确定即启用注入，无需单独开关
                DebugLog.d("PANEL confirm func=" + FUNC_LABELS[fi]
                        + " audio=原声(锁定) mode=live(真发)");
                FloatButton.refresh();
                Toast.makeText(activity, "已应用: " + FUNC_LABELS[fi],
                        Toast.LENGTH_LONG).show();
                hideNow();
            });
            box.addView(confirm);

            WindowManager.LayoutParams p = new WindowManager.LayoutParams();
            p.type = WindowManager.LayoutParams.TYPE_APPLICATION;
            p.format = android.graphics.PixelFormat.TRANSLUCENT;
            // 不加 FLAG_NOT_TOUCH_MODAL：面板弹出时独占触摸，避免穿透到抖音触发分享面板/翻视频
            p.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            p.gravity = Gravity.CENTER;
            p.width = WindowManager.LayoutParams.WRAP_CONTENT;
            p.height = WindowManager.LayoutParams.WRAP_CONTENT;
            WindowManager mgr = activity.getWindowManager();
            mgr.addView(box, p);
            wm = mgr;
            panel = box;
            DebugLog.d("PANEL show OK");
        } catch (Throwable t) {
            XposedBridge.log("[" + TAG + "] panel show FAIL: " + t);
            DebugLog.d("PANEL show FAIL " + t);
        }
    }

    private static int funcIndex(int ch, boolean pano, boolean effect) {
        for (int i = 0; i < FUNC_CONF.length; i++) {
            int[] c = FUNC_CONF[i];
            if (c[0] == ch && c[1] == (pano ? 1 : 0) && c[2] == (effect ? 1 : 0)) return i;
        }
        return -1;
    }

    private static TextView rowLabel(Activity a, String text) {
        TextView t = new TextView(a);
        t.setText(text);
        t.setTextColor(0xFFECEFF1);
        t.setTextSize(14);
        t.setPadding(0, 14, 0, 6);
        return t;
    }

    /** 白底黑字 + 灰色框线的下拉框，下拉项同样白底黑字（解决黑字看不清） */
    private static Spinner spinner(Activity a, String[] items, int sel) {
        Spinner s = new Spinner(a);
        ArrayAdapter<String> ad = new ArrayAdapter<String>(a,
                android.R.layout.simple_spinner_item, items) {
            @Override
            public View getView(int position, View convertView, ViewGroup parent) {
                View v = super.getView(position, convertView, parent);
                if (v instanceof TextView) {
                    TextView t = (TextView) v;
                    t.setTextColor(0xFF212121);
                    t.setTextSize(15);
                    t.setPadding(20, 12, 20, 12);
                }
                return v;
            }
            @Override
            public View getDropDownView(int position, View convertView, ViewGroup parent) {
                View v = super.getDropDownView(position, convertView, parent);
                if (v instanceof TextView) {
                    TextView t = (TextView) v;
                    t.setTextColor(0xFF212121);
                    t.setTextSize(15);
                    t.setBackgroundColor(0xFFFFFFFF);
                    t.setPadding(20, 14, 20, 14);
                }
                return v;
            }
        };
        ad.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        s.setAdapter(ad);
        s.setSelection(sel >= 0 && sel < items.length ? sel : 0);
        // 框线背景
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(0xFFFFFFFF);
        gd.setStroke(2, 0xFF9E9E9E);
        gd.setCornerRadius(6);
        s.setBackground(gd);
        return s;
    }
}
