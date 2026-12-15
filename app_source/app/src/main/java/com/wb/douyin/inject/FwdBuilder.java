package com.wb.douyin.inject;

import android.content.Context;

import com.wb.douyin.Config;

import java.util.LinkedHashMap;
import java.util.Map;

import de.robv.android.xposed.XposedBridge;

/**
 * 构造 12 号"纯净转发标"注入字段集。
 *
 * 2026-12-14 重构依据（v3.0 真发抓包实测，见 analysis/v3.0真发抓包注入测试报告_20261214.md）：
 * 成功发出的 body = FwdTemplate 固定字段 + aweme_type=12 + create_scale_type + 自有原声字段，
 * misc_info 保留抖音客户端原生值。三问题（黑屏/别人贴纸/声音截断）在该形态下均未复现。
 * v3.4：单独恢复 share_from 以渲染转发图标（贴纸组/music_id 仍不注入）。
 *
 * 因此本类不再注入源作品锚点，也不覆盖 misc_info —— 这是与旧版(v2.3/v2.4)的根本区别：
 *  - v2.4 主动 drop 源锚点并让 misc_info.original_group_id=-1 → 真发黑屏；
 *  - 本版不注入、不删除，让原生 body 的锚点/misc_info 原样保留 → 真发正常。
 *
 * 固定字段从 FwdTemplate.FIXED 加载（官方 body_1579 抓包模板）。
 */
public final class FwdBuilder {
    private static final String TAG = "WBDouyin";
    private static Map<String, String> fixed;

    private FwdBuilder() {}

    /** 从硬编码常量加载固定模板（模块类被 LSPosed 注入宿主，常量随 dex 可见） */
    public static void init(Context moduleContext) {
        if (fixed != null && !fixed.isEmpty()) return;
        fixed = new LinkedHashMap<>();
        for (String[] kv : FwdTemplate.FIXED) fixed.put(kv[0], kv[1]);
        XposedBridge.log("[" + TAG + "] FwdTemplate loaded: " + fixed.size() + " keys");
    }

    /** 是否已就绪 */
    static boolean ready() { return fixed != null && !fixed.isEmpty(); }

    /**
     * 生成要覆盖到 body 的字段 map（值均为 urlencoded）。
     * 纯净转发标形态：固定字段 + 自有原声 + share_from(仅此一个源锚点，v3.4 恢复出转发图标)，
     * 不注入贴纸组(interaction_stickers/sticker_text)、不注入 music_id、不碰 misc_info。
     *
     * @return key -> urlencoded value；模板未就绪时返回 null
     */
    static Map<String, String> build() {
        Map<String, String> out = new LinkedHashMap<>();
        if (fixed == null) return null; // 模板未就绪视为不可注入
        out.putAll(fixed);

        // 2026-12-14 v3.4：恢复 share_from（转发图标开关）。
        // 服务端根据 share_from 非空渲染作品页转发 logo（循环箭头）——见
        // analysis/movers/转发与原创音频标记成因分析.md §3。
        // v3.1 为去"@源作者贴纸"把 share_from 一起删了，图标随之消失；
        // 贴纸是 interaction_stickers/sticker_text 渲染、声音截断是 music_id 导致，
        // 与 share_from 是不同字段，故只恢复这一个，不碰贴纸组、不碰 misc_info、不注入 music_id。
        String aid = aidFromShareInfo(Config.shareInfo());
        if (!aid.isEmpty()) out.put("share_from", aid);

        // 特效开关：关则去掉 4 个特效字段（贴纸/来源/发布工具标记）
        if (!Config.effectOn()) {
            out.remove("stickers");
            out.remove("edit_page_stickers");
            out.remove("sticker_provider");
            out.remove("publish_tool_tag");
        }

        // 自有原声（唯一路径，audio_mode 恒为 1）：
        // ①不注入 music_id（原 body 的 music_id 由 PublishInjector.dropFields 真正删除）
        // ②music_selected_from=original 覆盖 FIXED 里的 others_share
        // ③origin_volume=100 / music_volume 空 —— 服务端从我们视频音轨抽全程原声
        out.remove("music_id");
        out.put("music_selected_from", "original");
        out.put("origin_volume", "100");
        out.put("real_origin_volume", "100");
        out.put("music_volume", "");
        out.put("real_music_volume", "");

        // —— 明确不注入的字段（保持抖音原生值）——
        // share_from / interaction_stickers / sticker_text / related_review_content / misc_info：
        // 这组源锚点会把源作品对象回填，渲染"@源作者 的作品"贴纸并劫持音频结算；
        // 而且 12 号作品一旦带无效源锚点(misc.original_group_id=-1)会黑屏。
        // 真发验证：完全不碰这组字段反而既无贴纸、无截断，也不黑屏。切勿"补回"。

        return out;
    }

    /** 从取参缓存 JSON 里提取源作品 aid（如 {"aid":"7717516959235274874",...}），无则空串。 */
    private static String aidFromShareInfo(String json) {
        if (json == null || json.isEmpty()) return "";
        try {
            java.util.regex.Matcher m = java.util.regex.Pattern
                    .compile("\"aid\"\\s*:\\s*\"?(\\d+)\"?").matcher(json);
            return m.find() ? m.group(1) : "";
        } catch (Throwable t) {
            return "";
        }
    }
}
