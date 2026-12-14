// 探测 FormUrlEncodedTypedOutput：字段/方法/构造器 + 尝试 addField、就地改
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'probe_fueto.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    function dump(o) {
        try {
            var bos = BAOS.$new();
            o.writeTo(bos);
            var arr = bos.toByteArray(); var s = '';
            for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i] & 0xff);
            return s;
        } catch (e) { return 'WRITE_ERR ' + e; }
    }

    log('=== FormUrlEncodedTypedOutput PROBE ===');
    var names = [
        'com.bytedance.retrofit2.mime.FormUrlEncodedTypedOutput',
        'com.bytedance.retrofit2.mime.FormUrlEncodedTypedOutput$IFormBodyModifyHook',
        'com.bytedance.retrofit2.mime.TypedOutput'
    ];
    names.forEach(function (cn) {
        try {
            var C = Java.use(cn);
            var fs = C.class.getDeclaredFields();
            var fd = [];
            for (var i = 0; i < fs.length; i++) fd.push(fs[i].getName() + ':' + fs[i].getType().getName());
            log('\n[' + cn + '] fields=' + fd.join(', '));
            var ms = C.class.getDeclaredMethods();
            var md = [];
            for (var m = 0; m < ms.length; m++) {
                var ps = ms[m].getParameterTypes(); var a = [];
                for (var k = 0; k < ps.length; k++) a.push(ps[k].getName());
                md.push(ms[m].getName() + '(' + a.join(',') + ')');
            }
            log('  methods=' + md.join(' | '));
            var ct = C.class.getDeclaredConstructors();
            for (var j = 0; j < ct.length; j++) {
                var q = ct[j].getParameterTypes(); var s = [];
                for (var z = 0; z < q.length; z++) s.push(q[z].getName());
                log('  ctor(' + s.join(', ') + ')');
            }
        } catch (e) { log('\n[' + cn + '] ERR ' + e); }
    });

    // 尝试构造并验证
    try {
        var F = Java.use('com.bytedance.retrofit2.mime.FormUrlEncodedTypedOutput');
        var o = F.$new();
        log('\nnew ok, base="' + dump(o) + '"');
        try { o.addField('k1', 'v1'); log('afterAdd1="' + dump(o) + '"'); } catch (e1) { log('addField1 ERR ' + e1); }
        try { o.addField('k2', 'v2'); log('afterAdd2="' + dump(o) + '"'); } catch (e2) { log('addField2 ERR ' + e2); }
    } catch (e) { log('\nnew ERR ' + e); }

    log('=== END ===');
    flush();
    send({ tag: 'FUETO_OK' });
});
