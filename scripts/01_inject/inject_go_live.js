// inject_go_live.js —— 真发版：在 Request.$init 层注入转发参数后放行，验证服务端结算
// 锚点：com.bytedance.retrofit2.client.Request（已实证能命中 create/aweme）
// 改写：反射替换 Request.body(TypedOutput) 字段为动态构造的替换体，writeTo 输出改写后字节
// 策略：最小改写 —— 注入转发三件套 + share_from + interaction_stickers(type15)，删日常标记，不碰 aweme_type
// 安全：仅当 URL 含 create/aweme 且 body 存在时改写；其余请求完全放行不动。
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject_go_' + Process.id + '.log';
    var GO = true;      // true=注入并放行（真发）；false=只记录不注入
    var BLOCK = false;  // true=改写+VERIFY后抛异常阻断(预检,不真发)；false=放行真发

    // 源作品信息（那小子真帅作品，作为 share_from / interaction_stickers 来源）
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
    setInterval(flush, 600);

    function urlDecode(s) { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; } }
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
        keys.forEach(function (k) { body = body.replace(new RegExp('(^|&)' + k + '=[^&]*'), '$1'); });
        return body.replace(/^&/, '').replace(/&&/g, '&').replace(/&$/, '');
    }

    // 动态 TypedOutput 替换体：body 内容存在闭包变量（单请求串行，足够）
    var PAYLOAD = { body: '', len: 0, mime: 'application/x-www-form-urlencoded; charset=UTF-8' };
    var ReplacementTO = Java.registerClass({
        name: 'com.wb.inject.ReplacementTypedOutput',
        implements: [Java.use('com.bytedance.retrofit2.mime.TypedOutput')],
        methods: {
            fileName: function () { return null; },
            length: function () { return PAYLOAD.len; },
            md5Stub: function () { return null; },
            mimeType: function () { return PAYLOAD.mime; },
            writeTo: function (os) {
                try {
                    var bytes = JStr.$new(PAYLOAD.body).getBytes('UTF-8');
                    os.write(bytes);
                } catch (e) { log('WRITE_ERR ' + e); flush(); }
            }
        }
    });

    var R = Java.use('com.bytedance.retrofit2.client.Request');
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

                log('=== GO HIT create/aweme method=' + method + ' url=' + url.slice(0, 110));
                var b = null;
                try { b = this.getBody(); } catch (e) { log('GETBODY_ERR ' + e); flush(); return r; }
                if (b === null) { log('NO_BODY'); flush(); return r; }

                var bodyStr = null;
                var origMime = '';
                try {
                    var bos = BAOS.$new(); b.writeTo(bos);
                    bodyStr = JStr.$new(bos.toByteArray(), 'UTF-8').toString();
                    try { origMime = String(b.mimeType()); } catch (e) { }
                } catch (e) { log('READ_ERR ' + e); flush(); return r; }

                var d = {};
                bodyStr.split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) d[x.slice(0, i)] = x.slice(i + 1); });
                log('ORIG fields=' + Object.keys(d).length + ' aweme_type=' + d['aweme_type']
                    + ' is_share_post=' + d['is_share_post'] + ' shoot_way=' + d['shoot_way']
                    + ' share_from=' + d['share_from'] + ' is_story=' + d['is_story'] + ' mime=' + origMime);

                if (!GO) { log('GO=false, only record, PASS UNMODIFIED'); flush(); return r; }

                // 最小改写
                var nb = bodyStr;
                var effAid = d['share_from'] ? urlDecode(d['share_from']) : SHARE_AID;
                nb = setField(nb, 'is_share_post', '1');
                nb = setField(nb, 'shoot_way', 'others_share');
                nb = setField(nb, 'story_source_type', '3');
                nb = setField(nb, 'share_from', effAid);
                nb = dropFields(nb, ['is_story', 'is_25_story', 'story_group_info', 'user_story_ttl', 'user_story_interactive', 'story_comment_permission']);
                if (SHARE_UID && SHARE_SECUID && SHARE_NICK) {
                    var extra = '{"secAuthorUid":"' + SHARE_SECUID + '","enter_from":"homepage_hot","authorUid":"' + SHARE_UID + '","creativeTime":"0"}';
                    var stickers = '[{"type":15,"video_share_info":{"author_id":"' + SHARE_UID + '","author_name":"@' + SHARE_NICK + '","aweme_id":"' + effAid + '","extra":' + extra + ',"sec_author_id":"' + SHARE_SECUID + '","share_from_key":"' + effAid + '","share_from_type":"1"}}]';
                    nb = setField(nb, 'interaction_stickers', urlEncode(stickers));
                }
                log('MOD  is_share_post=1 shoot_way=others_share story_source_type=3 share_from=' + effAid
                    + ' aweme_type_UNTOUCHED=' + d['aweme_type']);
                log('MOD  len ' + bodyStr.length + ' -> ' + nb.length);

                // 设置闭包 payload（保留原始 mime）
                PAYLOAD.body = nb;
                PAYLOAD.len = JStr.$new(nb).getBytes('UTF-8').length;
                PAYLOAD.mime = origMime || 'application/x-www-form-urlencoded; charset=UTF-8';

                // 反射替换 body 字段
                try {
                    var newTO = ReplacementTO.$new();
                    bodyField.set(this, newTO);
                    log('REPL body field set');
                } catch (e) { log('REPL_BODY_ERR ' + e); flush(); }

                // 同步替换 requestBody 字段（若存在）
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
                    } else {
                        log('REPL requestBody was null, body only');
                    }
                } catch (e) { log('RB_REPL_ERR ' + e); }

                // 验证 writeTo 输出
                try {
                    var vbo = BAOS.$new(); this.getBody().writeTo(vbo);
                    var verify = JStr.$new(vbo.toByteArray(), 'UTF-8').toString();
                    log('VERIFY len=' + verify.length
                        + ' share1=' + (verify.indexOf('is_share_post=1') >= 0)
                        + ' others_share=' + (verify.indexOf('shoot_way=others_share') >= 0)
                        + ' src3=' + (verify.indexOf('story_source_type=3') >= 0)
                        + ' aweme_type_absent=' + (verify.indexOf('aweme_type=') < 0));
                } catch (e) { log('VERIFY_ERR ' + e); }

                if (BLOCK) {
                    log('ACTION=BLOCK (preflight throw, NO publish)');
                    flush();
                    throw new Error('WB_PREFLIGHT_BLOCK');
                }
                log('ACTION=GO (request passes with injected body)');
                flush();
            } catch (e) { log('HOOK_ERR ' + e); flush(); }
            return r;
        };
    });

    send({ tag: 'INJECT_GO_READY', go: GO, aid: SHARE_AID });
});
