package com.wb.douyin.inject;

/** 12号转发 FWD 固定字段模板（官方 body_1579 实测抓包，urlencoded 原始值）。
 *  动态字段由 FwdBuilder 依取参缓存实时重建。
 *
 *  以下字段值勿按"直觉"改动（AI 审查曾两次误判）：
 *  - item_duet=1 / download_type=3：官方转发 body_1579 原样抓取值，
 *    是"允许合拍/下载"的权限位，与作品类型结算无关（见 D22发布后权限接口实测_证伪报告.md）。
 *    不要改成 V90 参考实现的 0/0 —— 那是另一个场景的权限默认值。
 *  - 不带 is_share_post / shoot_way / story_source_type 三件套：
 *    实测最小集，aweme_type=12 已足够让服务端按转发结算（见 原声修复检验模式实测_20261214.md，
 *    新版 body 原始值 is_share_post=0 / shoot_way=direct_shoot 照样结算 12）。
 *  - 无 text_extra：官方 body_1579 本身无此字段；转发卡片由 FwdBuilder 的
 *    interaction_stickers(type15) + sticker_text 承载，真发闭环已验证。
 */
final class FwdTemplate {
    static final String[][] FIXED = new String[][] {
            {"share_story_ui_info", "%7B%22ui_name%22%3A%22feedSharePostscriptEnhanced%22%2C%22ui_version%22%3A%22v2.0%22%7D"},
            {"item_share", "1"},
            {"item_duet", "1"},
            {"dont_share", "0"},
            {"download_type", "3"},
            {"anchor", "%7B%22type%22%3A-1%2C%22id%22%3A%22%22%2C%22content%22%3A%22%22%2C%22source%22%3A0%7D"},
            {"anchor_business_type", "-1"},
            {"original", "0"},
            {"original_type", "0"},
            {"stickers", "101353263"},
            {"edit_page_stickers", "101353263"},
            {"sticker_provider", "%7B%22101353263%22%3A%7B%22provider%22%3A21%7D%7D"},
            {"publish_tool_tag", "%7B%22is_default_prop%22%3A%221%22%2C%22prop_selected_from%22%3A%22%E7%BC%96%E8%BE%91%E9%A1%B5_single_song%22%2C%22from_prop_id%22%3A%22101353263%22%2C%22mv_source%22%3A%22default_null%22%2C%22from_group_id%22%3A%227715629571362385641%22%2C%22is_like_tab%22%3A%220%22%2C%22is_collection_tab%22%3A%220%22%2C%22shoot_previous_tab%22%3A%22%22%2C%22music_selected_from%22%3A%22single_song%22%2C%22anchor_filter_type%22%3A0%7D"},
            {"filter_value", "-1.0"},
            {"is_original_filter", "1"},
            {"music_selected_from", "others_share"},
            {"music_begin_time", "0"},
            {"music_end_time", "0"},
            {"video_cnt", "1"},
            {"pic_cnt", "0"},
            {"tab_name", "photo"},
            {"shoot_enter_from", "homepage_follow"},
            {"mid_video_plan", "%7B%22is_mid_video_plan%22%3A0%2C%22mid_video_plan_cover%22%3A%22%22%2C%22mid_video_plan_title%22%3A%22%22%2C%22is_original_release%22%3A0%2C%22is_exclusive_release%22%3A0%7D"},
    };

    private FwdTemplate() {}
}
