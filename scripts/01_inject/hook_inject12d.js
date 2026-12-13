// 12 注入 hook v4：hook Request.$init 全部 overload，从 this 取 body 后改 content
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject4_' + Process.id + '.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 1000);

    var SHARE_FROM = '7718385109456942458';
    var BASE = {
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
        var INJ = {}; for (var k in BASE) INJ[k] = BASE[k];
        var parts = orig.split('&'), out = [], done = {};
        for (var i = 0; i < parts.length; i++) {
            if (!parts[i]) continue;
            var idx = parts[i].indexOf('=');
            var kk = idx >= 0 ? parts[i].substring(0, idx) : parts[i];
            if (REMOVE.indexOf(kk) >= 0) continue;
            if (INJ.hasOwnProperty(kk)) { out.push(kk + '=' + INJ[kk]); done[kk] = 1; }
            else out.push(parts[i]);
        }
        for (var k2 in INJ) if (!done[k2]) out.push(k2 + '=' + INJ[k2]);
        return out.join('&');
    }

    function readBody(o) {
        var bos = BAOS.$new();
        o.writeTo(bos);
        var arr = bos.toByteArray(), s = '';
        for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i] & 0xff);
        return s;
    }

    var hits = 0, patched = 0;
    function tryPatch(o, tag) {
        var before;
        try { before = readBody(o); } catch (e) { log(tag + ' readErr=' + e); flush(); return; }
        if (!before || before.length < 50) { log(tag + ' tooShort len=' + before.length); flush(); return; }
        hits++;
        if (before.indexOf('aweme_type=12') >= 0 && before.indexOf('is_share_post=1') >= 0) {
            log(tag + ' already patched, skip'); flush(); return;
        }
        var after = rewrite(before);
        var okW = false;
        try {
            var content = o.content.value;
            content.reset();
            var bytes = JStr.$new(after).getBytes('UTF-8');
            content.write(bytes, 0, bytes.length);
            okW = true;
        } catch (e) { log(tag + ' writeErr=' + e); }
        patched++;
        log('=== PATCH #' + patched + ' ' + tag + ' writeOk=' + okW);
        log('beforeLen=' + before.length + ' afterLen=' + after.length + ' length()=' + (function () { try { return o.length(); } catch (e) { return 'n/a'; } })());
        log('after=' + after.substring(0, 1500));
        flush();
    }

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var n = 0;
    R.$init.overloads.forEach(function (ov) {
        n++;
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = '';
                try { url = String(this.getUrl()); } catch (e) { }
                if (url && url.indexOf('create/aweme') >= 0) {
                    var b = null;
                    try { b = this.getBody(); } catch (e) { }
                    if (b !== null) {
                        var cn = '';
                        try { cn = String(b.$className); } catch (e) { cn = '?'; }
                        log('HIT url-ok body=' + cn + ' ovArgs=' + ov.argumentTypes.length);
                        if (cn.indexOf('FormUrlEncodedTypedOutput') >= 0) tryPatch(b, 'ov' + ov.argumentTypes.length);
                        else flush();
                    }
                }
            } catch (e) { log('ERR ' + e); flush(); }
            return r;
        };
    });
    log('INJECT4_HOOK installed pid=' + Process.id + ' overloads=' + n);
    flush();
    send({ tag: 'INJ4_OK' });
});
