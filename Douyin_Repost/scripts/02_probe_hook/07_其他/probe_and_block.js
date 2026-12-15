// probe_and_block.js —— 命中即阻断：拦到 create/aweme 记录完整证据 + 演示转发注入，然后阻断请求（不真发）
// 锚点：com.bytedance.retrofit2.client.Request.$init（后置 attach 已实证可用）
// 安全：命中后抛异常中断 Request 构造，请求不会进入网络层 → 作品不会发布。
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var RuntimeException = Java.use('java.lang.RuntimeException');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'probe_block_' + Process.id + '.log';
    var BLOCK = true;   // true=阻断（安全）；false=放行（会真发，禁用）

    var SHARE_AID = '7714580247751970057';  // 源作品（那小子真帅作品 aid，示例）
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 700);

    function urlDecode(s) { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; } }

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    R.$init.overloads.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = '', method = '';
                try { url = String(this.getUrl()); } catch (e) { }
                try { method = String(this.getMethod()); } catch (e) { }
                if (url.indexOf('create/aweme') < 0) return r;

                var bodyStr = null;
                try {
                    var b = this.getBody();
                    if (b !== null) {
                        var bos = BAOS.$new(); b.writeTo(bos);
                        bodyStr = JStr.$new(bos.toByteArray(), 'UTF-8').toString();
                    }
                } catch (e) { log('BODY_ERR ' + e); }

                log('=== HOOK HIT create/aweme ===');
                log('METHOD=' + method + ' URLLEN=' + url.length + ' BODYLEN=' + (bodyStr ? bodyStr.length : 'null'));
                if (bodyStr) {
                    var d = {}, n = 0;
                    bodyStr.split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) { d[x.slice(0, i)] = x.slice(i + 1); n++; } });
                    log('FIELDS=' + n);
                    var keys = ['aweme_type', 'is_share_post', 'shoot_way', 'story_source_type', 'share_from',
                        'is_story', 'is_25_story', 'pic_cnt', 'video_cnt', 'is_image_publish', 'interaction_stickers'];
                    var summary = [];
                    keys.forEach(function (k) { summary.push(k + '=' + (d[k] === undefined ? '<MISSING>' : urlDecode(d[k]).slice(0, 60))); });
                    log('ORIG ' + summary.join(' | '));
                    log('INJECT_PLAN is_share_post=1 shoot_way=others_share story_source_type=3 share_from=' + SHARE_AID
                        + ' interaction_stickers[type15] aweme_type_UNTOUCHED(server-settled)');
                }
                log('ACTION=' + (BLOCK ? 'BLOCK (throw RuntimeException, no publish)' : 'PASS'));
                flush();

                if (BLOCK) {
                    throw RuntimeException.$new('[WB-PROBE] publish blocked for verification');
                }
            } catch (e) {
                if (String(e).indexOf('WB-PROBE') < 0) { log('HOOK_ERR ' + e); flush(); }
                else { throw e; }
            }
            return r;
        };
    });

    send({ tag: 'PROBE_BLOCK_READY', block: BLOCK, aid: SHARE_AID });
});
