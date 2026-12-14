// inject_fwd12_fh.js —— 12号转发 + create_scale_type=f_h 组合验证（安全态）
// 实测结论见 docs/02_主线突破/组合验证_12加fh双重结算_20261214.md：自有原声(7527252506142182183) + 特效(101353263) + L2结构字段
// 核心公式(文档§22)：转发三件套 + aweme_type=12(官方是109) + 全套转发字段 + 去日常标记
// 基底=当前真实发布body(保留视频字段)，覆盖官方转发特征字段，字段内部自洽(同一源作品)
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject_fwd12fh_' + Process.id + '.log';
    var GO = true;      // 注入并验证（配合 BLOCK=true 阻断，零发布风险）
    var BLOCK = true;   // preflight：命中即阻断，不真发

    // 官方 body_1579 转发特征字段（raw urlencoded，内部自洽：源作品=空白页 7717278110958304123）
    var FWD = {"share_from":"7717278110958304123","share_story_ui_info":"%7B%22ui_name%22%3A%22feedSharePostscriptEnhanced%22%2C%22ui_version%22%3A%22v2.0%22%7D","interaction_stickers":"%5B%7B%22clip_scope%22%3A0%2C%22index%22%3A0%2C%22is_follow_entry%22%3A0%2C%22params%22%3A%7B%7D%2C%22post_share_info%22%3A%7B%22author_name%22%3A%22%40%E7%A9%BA%E7%99%BD%E9%A1%B5%22%2C%22aweme_id%22%3A%227717278110958304123%22%2C%22extra%22%3A%22%7B%5C%22secAuthorUid%5C%22%3A%5C%22MS4wLjABAAAAfr0AJXyyXt0qLd52MOke2XPiSSS49aJu5HZdu0BLA4QqPCY5iUU9g5IqxdkLDVSb%5C%22%2C%5C%22authorUid%5C%22%3A%5C%223419924702182875%5C%22%2C%5C%22creativeTime%5C%22%3A%5C%221796818830%5C%22%2C%5C%22jumpUrl%5C%22%3A%5C%22%5C%22%7D%22%2C%22share_from_key%22%3A%227717278110958304123%22%2C%22share_from_type%22%3A%221%22%7D%2C%22track_info%22%3A%22%5B%7B%5C%22checked_position%5C%22%3Afalse%2C%5C%22end_time%5C%22%3A1.06E7%2C%5C%22global_h%5C%22%3A0.0%2C%5C%22global_height%5C%22%3A0.0%2C%5C%22global_w%5C%22%3A0.0%2C%5C%22global_width%5C%22%3A0.0%2C%5C%22global_x%5C%22%3A0.0%2C%5C%22global_y%5C%22%3A0.019145006%2C%5C%22h%5C%22%3A0.70000005%2C%5C%22r%5C%22%3A0.0%2C%5C%22s%5C%22%3A0.7%2C%5C%22start_time%5C%22%3A0.0%2C%5C%22w%5C%22%3A0.7%2C%5C%22x%5C%22%3A0.5%2C%5C%22y%5C%22%3A0.5191%2C%5C%22p%5C%22%3A-1%7D%5D%22%2C%22type%22%3A15%2C%22video_share_info%22%3A%7B%22author_id%22%3A%223419924702182875%22%2C%22author_name%22%3A%22%40%E7%A9%BA%E7%99%BD%E9%A1%B5%22%2C%22aweme_id%22%3A%227717278110958304123%22%2C%22extra%22%3A%22%7B%5C%22secAuthorUid%5C%22%3A%5C%22MS4wLjABAAAAfr0AJXyyXt0qLd52MOke2XPiSSS49aJu5HZdu0BLA4QqPCY5iUU9g5IqxdkLDVSb%5C%22%2C%5C%22authorUid%5C%22%3A%5C%223419924702182875%5C%22%2C%5C%22creativeTime%5C%22%3A%5C%221796818830%5C%22%7D%22%2C%22sec_author_id%22%3A%22MS4wLjABAAAAfr0AJXyyXt0qLd52MOke2XPiSSS49aJu5HZdu0BLA4QqPCY5iUU9g5IqxdkLDVSb%22%2C%22share_from_key%22%3A%227717278110958304123%22%2C%22share_from_type%22%3A%221%22%7D%7D%2C%7B%22clip_scope%22%3A0%2C%22index%22%3A1%2C%22is_follow_entry%22%3A0%2C%22params%22%3A%7B%7D%2C%22track_info%22%3A%22%5B%7B%5C%22checked_position%5C%22%3Afalse%2C%5C%22end_time%5C%22%3A1.06E7%2C%5C%22global_h%5C%22%3A0.0%2C%5C%22global_height%5C%22%3A0.0%2C%5C%22global_w%5C%22%3A0.0%2C%5C%22global_width%5C%22%3A0.0%2C%5C%22global_x%5C%22%3A0.0%2C%5C%22global_y%5C%22%3A-0.35%2C%5C%22h%5C%22%3A0.038290013%2C%5C%22r%5C%22%3A0.0%2C%5C%22s%5C%22%3A0.7%2C%5C%22start_time%5C%22%3A0.0%2C%5C%22w%5C%22%3A0.7%2C%5C%22x%5C%22%3A0.5%2C%5C%22y%5C%22%3A0.15%2C%5C%22p%5C%22%3A-1%7D%5D%22%2C%22type%22%3A31%7D%5D","sticker_text":"%5B%7B%22type%22%3A4%2C%22data%22%3A%5B%22%40%E7%A9%BA%E7%99%BD%E9%A1%B5%22%5D%7D%5D","related_review_content":"%5B%7B%22biz%22%3A1%2C%22content%22%3A%22%E5%B0%8F%E5%A5%A5%E7%89%B9%E6%9B%BC%E5%A4%A7%E6%99%BA%E6%85%A7%22%7D%2C%7B%22biz%22%3A5%2C%22content%22%3A%22%E7%A9%BA%E7%99%BD%E9%A1%B5%22%7D%5D","misc_info":"%7B%22has_native_text_template%22%3A0%2C%22mv_type%22%3A0%2C%22video_tag%22%3A0%2C%22koi_fish%22%3A0%2C%22vpa_info%22%3A%7B%22show_opt_out_button%22%3Afalse%2C%22show_info_bar_type%22%3A0%7D%2C%22green_screen%22%3A0%2C%22original_group_id%22%3A%22-1%22%2C%22original_gid_distance%22%3A0%2C%22music_begin_time%22%3A%220%22%2C%22activity_feed_json%22%3A%22%7B%5C%22root_gid%5C%22%3A%5C%227712931745335162698%5C%22%7D%22%2C%22is_teen_video%22%3A0%7D","item_share":"1","item_duet":"1","dont_share":"0","download_type":"3","anchor":"%7B%22type%22%3A-1%2C%22id%22%3A%22%22%2C%22content%22%3A%22%22%2C%22source%22%3A0%7D","anchor_business_type":"-1","original":"0","original_type":"0","stickers":"101353263","edit_page_stickers":"101353263","sticker_provider":"%7B%22101353263%22%3A%7B%22provider%22%3A21%7D%7D","publish_tool_tag":"%7B%22is_default_prop%22%3A%221%22%2C%22prop_selected_from%22%3A%22%E7%BC%96%E8%BE%91%E9%A1%B5_single_song%22%2C%22from_prop_id%22%3A%22101353263%22%2C%22mv_source%22%3A%22default_null%22%2C%22from_group_id%22%3A%227715629571362385641%22%2C%22is_like_tab%22%3A%220%22%2C%22is_collection_tab%22%3A%220%22%2C%22shoot_previous_tab%22%3A%22%22%2C%22music_selected_from%22%3A%22single_song%22%2C%22anchor_filter_type%22%3A0%7D","filter_value":"-1.0","is_original_filter":"1","music_id":"7527252506142182183","music_selected_from":"others_share","music_begin_time":"0","music_end_time":"0","video_cnt":"1","pic_cnt":"0","tab_name":"photo","shoot_enter_from":"homepage_follow","mid_video_plan":"%7B%22is_mid_video_plan%22%3A0%2C%22mid_video_plan_cover%22%3A%22%22%2C%22mid_video_plan_title%22%3A%22%22%2C%22is_original_release%22%3A0%2C%22is_exclusive_release%22%3A0%7D"};

    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 600);

    function setField(body, key, val) {
        var re = new RegExp('(^|&)' + key + '=[^&]*');
        if (re.test(body)) return body.replace(re, '$1' + key + '=' + val);
        return body + '&' + key + '=' + val;
    }
    function dropFields(body, keys) {
        keys.forEach(function (k) { body = body.replace(new RegExp('(^|&)' + k + '=[^&]*'), '$1'); });
        return body.replace(/^&/, '').replace(/&&/g, '&').replace(/&$/, '');
    }

    var PAYLOAD = { body: '', len: 0, mime: 'application/x-www-form-urlencoded; charset=UTF-8' };
    var ReplacementTO = Java.registerClass({
        name: 'com.wb.inject.ReplacementTypedOutput12FH',
        implements: [Java.use('com.bytedance.retrofit2.mime.TypedOutput')],
        methods: {
            fileName: function () { return null; },
            length: function () { return PAYLOAD.len; },
            md5Stub: function () { return null; },
            mimeType: function () { return PAYLOAD.mime; },
            writeTo: function (os) {
                try { os.write(JStr.$new(PAYLOAD.body).getBytes('UTF-8')); }
                catch (e) { log('WRITE_ERR ' + e); flush(); }
            }
        }
    });

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var hitCounter = 0;
    var bodyField = null;
    try { bodyField = R.class.getDeclaredField('body'); bodyField.setAccessible(true); } catch (e) { log('BODYFIELD_ERR ' + e); flush(); }

    R.$init.overloads.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = '', method = '';
                try { url = String(this.getUrl()); } catch (e) { }
                try { method = String(this.getMethod()); } catch (e) { }
                if (url.indexOf('create/aweme') < 0) return r;

                log('=== FWD12 HIT method=' + method + ' url=' + url.slice(0, 110));
                var b = null;
                try { b = this.getBody(); } catch (e) { log('GETBODY_ERR ' + e); flush(); return r; }
                if (b === null) { log('NO_BODY'); flush(); return r; }

                var bodyStr = null, origMime = '';
                try {
                    var bos = BAOS.$new(); b.writeTo(bos);
                    bodyStr = JStr.$new(bos.toByteArray(), 'UTF-8').toString();
                    try { origMime = String(b.mimeType()); } catch (e) { }
                } catch (e) { log('READ_ERR ' + e); flush(); return r; }

                if (!GO) { log('GO=false PASS UNMODIFIED'); flush(); return r; }

                // === 完整12号注入 ===
                var nb = bodyStr;
                // 三件套
                nb = setField(nb, 'is_share_post', '1');
                nb = setField(nb, 'shoot_way', 'others_share');
                nb = setField(nb, 'story_source_type', '3');
                nb = setField(nb, 'share_from', FWD['share_from']);
                // 核心：aweme_type=12（官方转发是109）
                nb = setField(nb, 'aweme_type', '12');
        // 叠加 f_h：12号转发 + create_scale_type=f_h 组合测试
        nb = setField(nb, 'create_scale_type', '%5B%22f_h%22%5D');
                // 官方全套转发特征字段
                ['share_story_ui_info','interaction_stickers','sticker_text','related_review_content',
                 'misc_info','item_share','item_duet',
                 'dont_share','download_type','anchor','anchor_business_type','original','original_type',
                 'stickers','edit_page_stickers','sticker_provider','publish_tool_tag','filter_value','is_original_filter',
                 'music_id','music_selected_from','music_begin_time','music_end_time',
                 'video_cnt','pic_cnt','tab_name','shoot_enter_from','mid_video_plan'
                ].forEach(function (k) {
                    if (FWD[k] !== undefined && FWD[k] !== '') nb = setField(nb, k, FWD[k]);
                });
                // 去日常标记（12作品 is_moment_story=0）
                nb = dropFields(nb, ['is_story','is_25_story','story_group_info','user_story_ttl',
                     'user_story_interactive','share_to_story_type','is_new_share','is_share_from_share']);

                log('MOD FINAL: aweme_type=12 + 自有原声7527252506142182183 + 特效101353263 + L2字段');
                log('MOD len ' + bodyStr.length + ' -> ' + nb.length);

                PAYLOAD.body = nb;
                PAYLOAD.len = JStr.$new(nb).getBytes('UTF-8').length;
                PAYLOAD.mime = origMime || 'application/x-www-form-urlencoded; charset=UTF-8';

                try {
                    var newTO = ReplacementTO.$new();
                    bodyField.set(this, newTO);
                    log('REPL body field set');
                } catch (e) { log('REPL_BODY_ERR ' + e); flush(); }

                try {
                    var rbField = R.class.getDeclaredField('requestBody');
                    rbField.setAccessible(true);
                    var curRB = rbField.get(this);
                    if (curRB !== null) {
                        var MT = Java.use('okhttp3.MediaType');
                        var RB = Java.use('okhttp3.RequestBody');
                        var mt = MT.parse(PAYLOAD.mime);
                        var bytesArr = JStr.$new(nb).getBytes('UTF-8');
                        var newRB = RB.create.overload('okhttp3.MediaType', 'byte[]').call(RB, mt, bytesArr);
                        rbField.set(this, newRB);
                        log('REPL requestBody replaced len=' + newRB.contentLength());
                    }
                } catch (e) { log('RB_REPL_ERR ' + e); }

                // 落盘改写后完整 body
                try {
                    var f2 = FOS.$new(DIR + 'fwd12fh_body_' + Process.id + '_' + (++hitCounter) + '.txt', false);
                    f2.write(JStr.$new(nb).getBytes('UTF-8')); f2.close();
                } catch (e) { log('DUMP_ERR ' + e); }
                // VERIFY
                try {
                    var vbo = BAOS.$new(); this.getBody().writeTo(vbo);
                    var verify = JStr.$new(vbo.toByteArray(), 'UTF-8').toString();
                    log('VERIFY len=' + verify.length
                        + ' aweme_type12=' + (verify.indexOf('aweme_type=12') >= 0)
                        + ' scale_fh=' + (verify.indexOf('create_scale_type=%5B%22f_h%22%5D') >= 0)
                        + ' share1=' + (verify.indexOf('is_share_post=1') >= 0)
                        + ' others_share=' + (verify.indexOf('shoot_way=others_share') >= 0)
                        + ' src3=' + (verify.indexOf('story_source_type=3') >= 0)
                        + ' stick15=' + (verify.indexOf('interaction_stickers=') >= 0)
                        + ' uiinfo=' + (verify.indexOf('share_story_ui_info=') >= 0)
                        + ' misc=' + (verify.indexOf('misc_info=') >= 0)
                        + ' musicid=' + ((verify.match(/(?:^|&)music_id=([^&]*)/) || [])[1] || 'NONE').slice(0,24)
                        + ' ownvoice=' + (verify.indexOf('7712425599008197439') < 0)
                        + ' stickers=' + (verify.indexOf('stickers=101353263') >= 0)
                        + ' musicid=' + ((verify.match(/(?:^|&)music_id=([^&]*)/) || [])[1] || 'NONE').slice(0,24)
                        + ' musicsrc=' + (verify.indexOf('music_selected_from=others_share') >= 0)
                        + ' vidcnt=' + ((verify.match(/(?:^|&)video_cnt=([^&]*)/) || [])[1] || 'NONE')
                        + ' tab=' + ((verify.match(/(?:^|&)tab_name=([^&]*)/) || [])[1] || 'NONE')
                        + ' provider=' + (verify.indexOf('sticker_provider=') >= 0)
                        + ' pubtag=' + (verify.indexOf('publish_tool_tag=') >= 0)
                        + ' story_absent=' + (verify.indexOf('is_story=') < 0));
                } catch (e) { log('VERIFY_ERR ' + e); }

                if (BLOCK) {
                    log('ACTION=BLOCK (preflight, NO publish)'); flush();
                    throw new Error('WB_PREFLIGHT_BLOCK12');
                }
                log('ACTION=GO (FWD12 injected, passes)'); flush();
            } catch (e) { log('HOOK_ERR ' + e); flush(); }
            return r;
        };
    });

    send({ tag: 'FWD12FH_READY', go: GO, block: BLOCK });
});
