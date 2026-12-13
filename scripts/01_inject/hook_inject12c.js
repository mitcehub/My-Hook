// 12 注入 hook v3（定型版）：hook Request.$init，改 FormUrlEncodedTypedOutput.content
// 已离线验证：rewrite + content.reset + write(bytes,0,len) → writeTo 输出与期望一致
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject3_' + Process.id + '.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 1000);

    // ====== 注入配置 ======
    var SHARE_FROM = '7718385109456942458';   // 被"转发"的原作品 id
    var BASE_INJECT = {
        'is_share_post': '1',
        'shoot_way': 'others_share',
        'story_source_type': '3',
        'share_from': SHARE_FROM,
        'aweme_type': '12',
        'share_story_ui_info': '{"ui_name":"feedSharePostscriptEnhanced","ui_version":"v2.0"}',
        'is_new_share': '2'
    };
    var REMOVE = ['is_story', 'is_25_story', 'story_group_info', 'user_story_ttl',
        'user_story_interactive', 'story_comment_permission'];

    function rewrite(orig) {
        var INJECT = {};
        for (var k in BASE_INJECT) INJECT[k] = BASE_INJECT[k];
        var parts = orig.split('&'), out = [], done = {};
        for (var i = 0; i < parts.length; i++) {
            if (!parts[i]) continue;
            var idx = parts[i].indexOf('=');
            var k = idx >= 0 ? parts[i].substring(0, idx) : parts[i];
            if (REMOVE.indexOf(k) >= 0) continue;
            if (INJECT.hasOwnProperty(k)) { out.push(k + '=' + INJECT[k]); done[k] = 1; }
            else out.push(parts[i]);
        }
        for (var k2 in INJECT) if (!done[k2]) out.push(k2 + '=' + INJECT[k2]);
        return out.join('&');
    }

    function readBody(o) {
        var bos = BAOS.$new();
        o.writeTo(bos);
        var arr = bos.toByteArray(), s = '';
        for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i] & 0xff);
        return s;
    }

    var hits = 0;
    function patch(to) {
        var before = readBody(to);
        if (before.indexOf('aweme_type=12') >= 0 && before.indexOf('is_share_post=1') >= 0) {
            log('SKIP already patched');
            return;
        }
        var after = rewrite(before);
        var content = to.content.value;
        content.reset();
        var bytes = JStr.$new(after).getBytes('UTF-8');
        content.write(bytes, 0, bytes.length);
        hits++;
        log('=== PATCH #' + hits);
        log('beforeLen=' + before.length + ' afterLen=' + after.length + ' length()=' + to.length());
        log('after=' + after.substring(0, 1200));
        flush();
    }

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var hooked = 0;
    R.$init.overloads.forEach(function (ov) {
        var at = ov.argumentTypes, ti = -1;
        for (var i = 0; i < at.length; i++) {
            if (String(at[i].className).indexOf('TypedOutput') >= 0) { ti = i; break; }
        }
        if (ti < 0) return;
        hooked++;
        ov.implementation = function () {
            var args = Array.prototype.slice.call(arguments);
            try {
                var url = String(args[0]);
                if (url.indexOf('create/aweme') >= 0 && args[ti] !== null) {
                    var cn = String(args[ti].$className);
                    log('HIT url-ok typed=' + cn);
                    if (cn.indexOf('FormUrlEncodedTypedOutput') >= 0) patch(args[ti]);
                    else flush();
                }
            } catch (e) { log('ERR ' + e); flush(); }
            return ov.apply(this, args);
        };
    });
    log('INJECT3_HOOK installed pid=' + Process.id + ' hookedOverloads=' + hooked + ' share_from=' + SHARE_FROM);
    flush();
    send({ tag: 'INJ3_OK' });
});
