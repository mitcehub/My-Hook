// 只改官方「转发到日常」create/aweme body：109 -> 12
// 入口沿用已实测可命中的 Request.$init 参数路径。
'use strict';

Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var OUT = '/data/data/com.ss.android.ugc.aweme/cache/inject12e_' + Process.id + '.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        try {
            var f = FOS.$new(OUT, true);
            f.write(JStr.$new(lines.join('\n') + '\n').getBytes('UTF-8'));
            f.close();
        } catch (e) {}
        lines = [];
    }
    function readBody(o) {
        var bos = BAOS.$new();
        o.writeTo(bos);
        var a = bos.toByteArray(), s = '';
        for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i] & 255);
        return s;
    }
    function patchBody(o) {
        var before = readBody(o);
        var required = [
            'aweme_type=109',
            'is_share_post=1',
            'shoot_way=others_share',
            'story_source_type=3',
            'share_from='
        ];
        for (var i = 0; i < required.length; i++) {
            if (before.indexOf(required[i]) < 0) {
                log('SKIP missing=' + required[i] + ' len=' + before.length);
                flush();
                return;
            }
        }
        var after = before.replace(/(^|&)aweme_type=109(&|$)/, '$1aweme_type=12$2');
        if (after === before || after.indexOf('aweme_type=12') < 0) {
            log('SKIP replace_failed');
            flush();
            return;
        }
        try {
            var content = o.content.value;
            content.reset();
            var bytes = JStr.$new(after).getBytes('UTF-8');
            content.write(bytes, 0, bytes.length);
            log('PATCH_OK before=' + before.length + ' after=' + after.length);
            log('BODY=' + after.substring(0, 1800));
        } catch (e) {
            log('PATCH_ERR ' + e);
        }
        flush();
    }

    try {
        var R = Java.use('com.bytedance.retrofit2.client.Request');
        R.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                var url = '', body = null;
                for (var i = 0; i < arguments.length; i++) {
                    var a = arguments[i];
                    try {
                        if (typeof a === 'string' && a.indexOf('http') === 0) url = a;
                        if (a && a.getClass && a.getClass().getName().indexOf('TypedOutput') >= 0) body = a;
                    } catch (e) {}
                }
                var r = ctor.apply(this, arguments);
                if (url.indexOf('create/aweme') < 0) return r;
                if (!body) {
                    try { body = this.getBody(); } catch (e) {}
                }
                log('HIT url=' + url.substring(0, 220) + ' body=' + (body ? body.getClass().getName() : 'null'));
                if (body && body.getClass().getName().indexOf('FormUrlEncodedTypedOutput') >= 0) {
                    try { patchBody(body); } catch (e) { log('BODY_ERR ' + e); flush(); }
                } else {
                    flush();
                }
                return r;
            };
        });
        log('HOOK_OK pid=' + Process.id + ' overloads=' + R.$init.overloads.length);
        flush();
    } catch (e) {
        log('HOOK_ERR ' + e);
        flush();
    }
    send({tag: 'INJECT12E_READY'});
});
