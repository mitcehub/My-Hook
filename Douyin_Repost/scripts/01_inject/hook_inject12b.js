// 12 注入 hook v2：用 frida $className 避免 getClass()，直取 FormBody 内部 List
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject2_' + Process.id + '.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 1000);

    var SHARE_FROM = '7718385109456942458';
    var INJECT = [
        ['is_share_post', '1'],
        ['shoot_way', 'others_share'],
        ['story_source_type', '3'],
        ['share_from', SHARE_FROM],
        ['aweme_type', '12'],
        ['share_story_ui_info', '{"ui_name":"feedSharePostscriptEnhanced","ui_version":"v2.0"}'],
        ['is_new_share', '2']
    ];
    var REMOVE = ['is_story', 'is_25_story', 'story_group_info', 'user_story_ttl',
        'user_story_interactive', 'story_comment_permission'];

    function fieldsOf(cn) {
        try {
            var C = Java.use(cn);
            var fs = C.class.getDeclaredFields();
            var out = [];
            for (var i = 0; i < fs.length; i++) out.push(fs[i].getName() + ':' + fs[i].getType().getName());
            return out.join(', ');
        } catch (e) { return 'ERR ' + e; }
    }

    function patchKV(list) {
        var i, ch = [];
        for (i = list.size() - 2; i >= 0; i -= 2) {
            var k = String(list.get(i));
            if (REMOVE.indexOf(k) >= 0) { list.remove(i + 1); list.remove(i); ch.push('-' + k); }
        }
        for (var j = 0; j < INJECT.length; j++) {
            var key = INJECT[j][0], val = INJECT[j][1], found = false;
            for (i = 0; i < list.size(); i += 2) {
                if (String(list.get(i)) === key) { list.set(i + 1, val); found = true; ch.push('~' + key); break; }
            }
            if (!found) { list.add(key); list.add(val); ch.push('+' + key); }
        }
        return ch.join(' ');
    }

    function preview(b, n) {
        try {
            var bos = BAOS.$new(); b.writeTo(bos);
            var arr = bos.toByteArray(); var s = '';
            for (var i = 0; i < Math.min(arr.length, n); i++) {
                var v = arr[i] & 0xff; s += (v >= 32 && v < 127) ? String.fromCharCode(v) : '.';
            }
            return [arr.length, s];
        } catch (e) { return [-1, 'ERR ' + e]; }
    }

    var hits = 0;
    var R = Java.use('com.bytedance.retrofit2.client.Request');
    R.$init.overloads.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = '';
                try { url = String(this.getUrl()); } catch (e) { }
                if (!url || url.indexOf('create/aweme') < 0) return r;
                var b = this.getBody();
                if (b === null) return r;
                hits++;
                log('=== HIT #' + hits);
                var cn = '';
                try { cn = b.$className; } catch (e) { cn = 'NO_CLASSNAME'; }
                log('bodyClass=' + cn);
                log('fields=' + fieldsOf(cn));
                var inst = null;
                try { inst = Java.cast(b, Java.use(cn)); } catch (e) { log('castErr=' + e); }

                if (inst !== null) {
                    var names = ['nameAndValue', 'encodedNames', 'names', 'keyValuePairs', 'fields', 'list'];
                    for (var i = 0; i < names.length; i++) {
                        var fn = names[i];
                        try {
                            var v = inst[fn].value;
                            if (v === null || v === undefined) continue;
                            var sz = -1;
                            try { sz = v.size(); } catch (e) { continue; }
                            if (sz <= 0) { log('field ' + fn + ' size=' + sz); continue; }
                            log('field ' + fn + ' size=' + sz + ' first=' + String(v.get(0)).substring(0, 60));
                            if (sz % 2 === 0) {
                                var r0 = String(v.get(0));
                                if (r0.indexOf('=') < 0 && r0.length < 40) {
                                    log('patch ' + fn + ' => ' + patchKV(v));
                                    break;
                                }
                            }
                        } catch (e) { }
                    }
                }
                var p = preview(b, 5000);
                log('afterLen=' + p[0]);
                log('after=' + p[1]);
                flush();
            } catch (e) { log('ERR ' + e); flush(); }
            return r;
        };
    });
    log('INJECT2_HOOK installed pid=' + Process.id);
    flush();
    send({ tag: 'INJ2_OK' });
});
