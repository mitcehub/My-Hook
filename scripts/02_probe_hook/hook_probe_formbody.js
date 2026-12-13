// 离线验证：构造 okhttp3.FormBody 并就地改 List，验证 writeTo 是否反映修改（不发布、不联网）
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'probe_formbody.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    function dump(b) {
        try {
            var bos = BAOS.$new();
            b.writeTo(bos);
            var arr = bos.toByteArray(); var s = '';
            for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i] & 0xff);
            return s;
        } catch (e) { return 'WRITE_ERR ' + e; }
    }

    log('=== FORM_BODY OFFLINE TEST ===');
    try {
        var FB = Java.use('okhttp3.FormBody');
        var AL = Java.use('java.util.ArrayList');
        var n = AL.$new(), v = AL.$new();
        n.add('is_story'); v.add('1');
        n.add('shoot_way'); v.add('direct_shoot');
        n.add('aweme_type'); v.add('0');
        var body = FB.$new(n, v);
        log('base=' + dump(body));

        // 就地修改（模拟注入）
        v.set(1, 'others_share');
        v.set(2, '12');
        n.add('share_from'); v.add('7718385109456942458');
        n.add('is_share_post'); v.add('1');
        log('afterModify=' + dump(body));

        // 验证删除
        var i = n.indexOf('is_story');
        log('indexOf(is_story)=' + i);
        if (i >= 0) { n.remove(i); v.remove(i); }
        log('afterRemove=' + dump(body));

        // 验证 List 类型是否可变
        log('namesClass=' + n.$className);
        log('isMutable=' + (n.$className.indexOf('ArrayList') >= 0 || n.$className.indexOf('ImmutableList') < 0));
    } catch (e) {
        log('ERR ' + e);
    }

    // 探测 Request.$init 的构造器签名，确认 body 参数位置
    try {
        var R = Java.use('com.bytedance.retrofit2.client.Request');
        var ct = R.class.getDeclaredConstructors();
        for (var j = 0; j < ct.length; j++) {
            var ps = ct[j].getParameterTypes(); var s = [];
            for (var k = 0; k < ps.length; k++) s.push(ps[k].getName());
            log('Request ctor(' + s.join(', ') + ')');
        }
    } catch (e) { log('Request ctor ERR ' + e); }

    log('=== END ===');
    flush();
    send({ tag: 'FB_OK' });
});
