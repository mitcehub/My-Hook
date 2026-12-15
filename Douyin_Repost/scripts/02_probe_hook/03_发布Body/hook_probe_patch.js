// 离线验证完整注入流程：构造 FormUrlEncodedTypedOutput → 读 body → 改 KV → 重写 content → 再读验证
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'probe_patch.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    function readBody(o) {
        var bos = BAOS.$new();
        o.writeTo(bos);
        var arr = bos.toByteArray();
        var s = '';
        for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i] & 0xff);
        return s;
    }

    var INJECT = {
        'is_share_post': '1',
        'shoot_way': 'others_share',
        'story_source_type': '3',
        'share_from': '7718385109456942458',
        'aweme_type': '12',
        'share_story_ui_info': '{"ui_name":"feedSharePostscriptEnhanced","ui_version":"v2.0"}',
        'is_new_share': '2'
    };
    var REMOVE = ['is_story', 'is_25_story', 'story_group_info', 'user_story_ttl',
        'user_story_interactive', 'story_comment_permission'];

    // 通用改写：解析 k=v&... → 删除/覆盖/追加 → 返回新串
    function rewrite(orig) {
        var parts = orig.split('&');
        var out = [];
        for (var i = 0; i < parts.length; i++) {
            if (!parts[i]) continue;
            var idx = parts[i].indexOf('=');
            var k = idx >= 0 ? parts[i].substring(0, idx) : parts[i];
            var v = idx >= 0 ? parts[i].substring(idx + 1) : '';
            if (REMOVE.indexOf(k) >= 0) continue;
            if (INJECT.hasOwnProperty(k)) { out.push(k + '=' + INJECT[k]); delete INJECT[k]; }
            else out.push(parts[i]);
        }
        for (var k2 in INJECT) out.push(k2 + '=' + INJECT[k2]);
        return out.join('&');
    }

    log('=== PATCH OFFLINE TEST ===');
    try {
        var F = Java.use('com.bytedance.retrofit2.mime.FormUrlEncodedTypedOutput');
        var o = F.$new();
        o.addField('is_story', '1');
        o.addField('shoot_way', 'direct_shoot');
        o.addField('aweme_type', '0');
        o.addField('video_id', 'v123');
        o.addField('create_time', '1797154743');
        var before = readBody(o);
        log('before=' + before);

        var after = rewrite(before);
        log('rewritten=' + after);

        // 重写 content
        var content = o.content.value;
        content.reset();
        var bytes = JStr.$new(after).getBytes('UTF-8');
        content.write(bytes, 0, bytes.length);
        var check = readBody(o);
        log('afterWrite=' + check);
        log('MATCH=' + (check === after));
        log('length()=' + o.length());
        log('getOriginBody=' + (function () { try { return o.getOriginBody(); } catch (e) { return 'ERR ' + e; } })());
        log('fields()=' + (function () { try { return String(o.fields()); } catch (e) { return 'ERR ' + e; } })());
    } catch (e) { log('ERR ' + e); }

    log('=== END ===');
    flush();
    send({ tag: 'PATCH_OK' });
});
