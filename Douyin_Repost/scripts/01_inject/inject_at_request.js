// inject_at_request.js —— 在已实证的 Request.$init 层注入转发参数（Frida 后置 attach 可用）
// 锚点：com.bytedance.retrofit2.client.Request 构造，URL 含 create/aweme 且 POST 时改写 body。
// 策略：官方 body 最小改写 —— 只改转发三件套 + share_from + interaction_stickers，不写 aweme_type（服务端结算）。
// 默认 DRY_RUN=true（只记录命中与拟改字段，不改 body）；设 false 才真正改写。
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject_req_' + Process.id + '.log';
    var DRY_RUN = true;   // <<< 只读验证阶段保持 true；确认命中后再改 false

    // 源作品（那小子真帅 馄饨视频：从当前详情页/抓包取；这里先用已知 aid，正式用动态传入）
    var SHARE_AID = '7714580247751970057';
    var SHARE_UID = '';
    var SHARE_SECUID = '';
    var SHARE_NICK = '';

    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 800);

    function urlDecode(s) {
        try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; }
    }
    function urlEncode(s) {
        var out = '';
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (/[A-Za-z0-9\-_.~]/.test(c)) out += c;
            else {
                var b = unescape(encodeURIComponent(c));
                for (var j = 0; j < b.length; j++) out += '%' + ('0' + (b.charCodeAt(j) & 0xff).toString(16).toUpperCase()).slice(-2);
            }
        }
        return out;
    }
    function setField(body, key, val) {
        var re = new RegExp('(^|&)' + key + '=[^&]*');
        if (re.test(body)) return body.replace(re, '$1' + key + '=' + val);
        return body + '&' + key + '=' + val;
    }
    function dropFields(body, keys) {
        keys.forEach(function (k) {
            body = body.replace(new RegExp('(^|&)' + k + '=[^&]*'), '$1');
        });
        return body.replace(/^&/, '').replace(/&&/g, '&').replace(/&$/, '');
    }

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var FieldCls = null;
    try { FieldCls = Java.use('com.bytedance.retrofit2.client.Request$Builder'); } catch (e) { }

    R.$init.overloads.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = '', method = '';
                try { url = String(this.getUrl()); } catch (e) { }
                try { method = String(this.getMethod()); } catch (e) { }
                if (url.indexOf('create/aweme') < 0) return r;

                // 取 body 原文
                var bodyStr = null;
                try {
                    var b = this.getBody();
                    if (b !== null) {
                        var bos = BAOS.$new(); b.writeTo(bos);
                        bodyStr = JStr.$new(bos.toByteArray(), 'UTF-8').toString();
                    }
                } catch (e) { log('BODY_READ_ERR ' + e); flush(); }

                if (bodyStr === null) { log('HIT_NO_BODY url=' + url.slice(0, 120)); flush(); return r; }

                var d = {};
                bodyStr.split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) d[x.slice(0, i)] = x.slice(i + 1); });
                var isOfficial = d['is_share_post'] === '1' || d['shoot_way'] === 'others_share' || d['share_from'];
                log('=== HIT create/aweme method=' + method + ' fields=' + Object.keys(d).length
                    + ' aweme_type=' + d['aweme_type'] + ' is_share_post=' + d['is_share_post']
                    + ' shoot_way=' + d['shoot_way'] + ' official=' + isOfficial);
                log('ORIG share_from=' + d['share_from'] + ' interaction_stickers=' + (d['interaction_stickers'] ? 'YES' : 'NO')
                    + ' story_source_type=' + d['story_source_type']);

                // 最小改写：注入转发三件套 + share_from（保留官方真实值优先）
                var nb = bodyStr;
                var effAid = d['share_from'] ? urlDecode(d['share_from']) : SHARE_AID;
                nb = setField(nb, 'is_share_post', '1');
                nb = setField(nb, 'shoot_way', 'urlEncode_placeholder');
                nb = nb.replace('shoot_way=urlEncode_placeholder', 'shoot_way=others_share');
                nb = setField(nb, 'story_source_type', '3');
                nb = setField(nb, 'share_from', effAid);
                // 删除日常标记
                nb = dropFields(nb, ['is_story', 'is_25_story', 'story_group_info', 'user_story_ttl', 'user_story_interactive', 'story_comment_permission']);
                // interaction_stickers type15（仅在有源作者信息时）
                if (SHARE_UID && SHARE_SECUID && SHARE_NICK) {
                    var extra = '{"secAuthorUid":"' + SHARE_SECUID + '","enter_from":"homepage_hot","authorUid":"' + SHARE_UID + '","creativeTime":"0"}';
                    var stickers = '[{"type":15,"video_share_info":{"author_id":"' + SHARE_UID + '","author_name":"@' + SHARE_NICK + '","aweme_id":"' + effAid + '","extra":' + extra + ',"sec_author_id":"' + SHARE_SECUID + '","share_from_key":"' + effAid + '","share_from_type":"1"}}]';
                    nb = setField(nb, 'interaction_stickers', urlEncode(stickers));
                }
                log('MOD  is_share_post=1 shoot_way=others_share story_source_type=3 share_from=' + effAid
                    + ' aweme_type_UNTOUCHED=' + d['aweme_type'] + ' DRY_RUN=' + DRY_RUN);
                log('MOD  len ' + bodyStr.length + ' -> ' + nb.length);
                flush();

                if (DRY_RUN) return r;   // 只读：不改 body

                // 真正改写：重建 body（FormBody 是 final，需替换 Request 内部字段；此处先记录待实现）
                return r;
            } catch (e) { log('ERR ' + e); flush(); }
            return r;
        };
    });

    send({ tag: 'INJECT_REQ_READY', dryRun: DRY_RUN, aid: SHARE_AID });
});
