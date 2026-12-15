// 12 注入 hook：拦截 create/aweme，就地改写 FormBody 的 KV 列表
// 注入：is_share_post=1 / shoot_way=others_share / story_source_type=3 / share_from / aweme_type=12
// 删除：is_story / is_25_story / story_group_info / user_story_ttl / user_story_interactive
// 日志：/data/data/com.ss.android.ugc.aweme/cache/inject_<pid>.log
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject_' + Process.id + '.log';
    var lines = [];

    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n';
        lines = [];
        try {
            var fos = FOS.$new(OUT, true);
            fos.write(JStr.$new(t).getBytes('UTF-8'));
            fos.close();
        } catch (e) { }
    }
    setInterval(flush, 1000);

    // ====== 注入配置（原作品 id 换成真实存在的作品）======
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

    function getField(o, n) {
        try {
            var f = o.getClass().getDeclaredField(n);
            f.setAccessible(true);
            return f.get(o);
        } catch (e) { return null; }
    }

    function dumpFields(o) {
        try {
            var fs = o.getClass().getDeclaredFields();
            var out = [];
            for (var i = 0; i < fs.length; i++) out.push(fs[i].getName() + ':' + fs[i].getType().getName());
            return out.join(', ');
        } catch (e) { return 'ERR ' + e; }
    }

    // 单列表：key,value 交替
    function patchKV(list) {
        var i, ch = [];
        for (i = list.size() - 2; i >= 0; i -= 2) {
            try {
                var k = String(list.get(i));
                if (REMOVE.indexOf(k) >= 0) { list.remove(i + 1); list.remove(i); ch.push('-' + k); }
            } catch (e) { ch.push('delErr:' + e); }
        }
        for (var j = 0; j < INJECT.length; j++) {
            var key = INJECT[j][0], val = INJECT[j][1], found = false;
            for (i = 0; i < list.size(); i += 2) {
                try {
                    if (String(list.get(i)) === key) { list.set(i + 1, val); found = true; ch.push('~' + key); break; }
                } catch (e) { ch.push('setErr:' + e); break; }
            }
            if (!found) {
                try { list.add(key); list.add(val); ch.push('+' + key); }
                catch (e) { ch.push('addErr:' + e); }
            }
        }
        return ch.join(' ');
    }

    // 双列表 encodedNames / encodedValues
    function patchTwo(names, vals) {
        var i, ch = [];
        for (i = names.size() - 1; i >= 0; i--) {
            try {
                var k = String(names.get(i));
                if (REMOVE.indexOf(k) >= 0) { names.remove(i); vals.remove(i); ch.push('-' + k); }
            } catch (e) { ch.push('delErr:' + e); }
        }
        for (var j = 0; j < INJECT.length; j++) {
            var key = INJECT[j][0], val = INJECT[j][1], found = false;
            for (i = 0; i < names.size(); i++) {
                try {
                    if (String(names.get(i)) === key) { vals.set(i, val); found = true; ch.push('~' + key); break; }
                } catch (e) { ch.push('setErr:' + e); break; }
            }
            if (!found) {
                try { names.add(key); vals.add(val); ch.push('+' + key); }
                catch (e) { ch.push('addErr:' + e); }
            }
        }
        return ch.join(' ');
    }

    function preview(b, n) {
        try {
            var bos = BAOS.$new();
            b.writeTo(bos);
            var arr = bos.toByteArray();
            var s = '';
            for (var i = 0; i < Math.min(arr.length, n); i++) {
                var v = arr[i] & 0xff;
                s += (v >= 32 && v < 127) ? String.fromCharCode(v) : '.';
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
                if (url && url.indexOf('create/aweme') >= 0) {
                    var b = this.getBody();
                    if (b !== null) {
                        hits++;
                        log('=== HIT #' + hits + ' ' + url);
                        log('bodyClass=' + b.getClass().getName());
                        log('fields=' + dumpFields(b));
                        var nv = getField(b, 'nameAndValue');
                        var names = getField(b, 'encodedNames');
                        var vals = getField(b, 'encodedValues');
                        var ch = '';
                        if (names !== null && vals !== null) { ch = patchTwo(names, vals); log('mode=two-list'); }
                        else if (nv !== null) { ch = patchKV(nv); log('mode=kv-list'); }
                        else { log('mode=unknown'); }
                        log('changed=' + ch);
                        var p = preview(b, 4000);
                        log('afterLen=' + p[0]);
                        log('after=' + p[1]);
                        flush();
                    }
                }
            } catch (e) { log('ERR ' + e); flush(); }
            return r;
        };
    });
    log('INJECT_HOOK installed pid=' + Process.id + ' share_from=' + SHARE_FROM);
    flush();
    send({ tag: 'INJ_OK' });
});
