// 探测 create/aweme 的 RequestBody 结构（不发布、不发请求，只做反射探测 + 离线构造验证）
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'probe_body.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }

    log('=== PROBE START pid=' + Process.id);

    // 1) 枚举已加载类里所有 Body 相关类
    try {
        var all = Java.enumerateLoadedClassesSync();
        var hit = [];
        for (var i = 0; i < all.length; i++) {
            var n = all[i];
            if (n.indexOf('retrofit2') >= 0 && (n.indexOf('FormBody') >= 0 || n.indexOf('RequestBody') >= 0 || n.indexOf('EncodedBody') >= 0)) {
                hit.push(n);
            }
        }
        log('loaded-body-classes(' + hit.length + '): ' + hit.join(' | '));
    } catch (e) { log('enumerateErr=' + e); }

    // 2) 逐个探测字段/构造器
    var cands = [
        'com.bytedance.retrofit2.client.FormBody',
        'com.bytedance.retrofit2.client.FormBody$Builder',
        'com.bytedance.retrofit2.client.RequestBody',
        'com.bytedance.retrofit2.client.MultipartBody',
        'okhttp3.FormBody',
        'com.bytedance.retrofit2.client.MediaType'
    ];
    var usable = null;
    cands.forEach(function (cn) {
        try {
            var C = Java.use(cn);
            var fs = C.class.getDeclaredFields();
            var fd = [];
            for (var i = 0; i < fs.length; i++) fd.push(fs[i].getName() + ':' + fs[i].getType().getName());
            log('\n[' + cn + ']');
            log('  fields=' + fd.join(', '));
            var ct = C.class.getDeclaredConstructors();
            for (var j = 0; j < ct.length; j++) {
                var ps = ct[j].getParameterTypes();
                var s = [];
                for (var k = 0; k < ps.length; k++) s.push(ps[k].getName());
                log('  ctor(' + s.join(', ') + ')');
            }
            var ms = C.class.getDeclaredMethods();
            var md = [];
            for (var m = 0; m < ms.length; m++) {
                if (md.length < 20) md.push(ms[m].getName());
            }
            log('  methods=' + md.join(','));
            if (cn === 'com.bytedance.retrofit2.client.FormBody') usable = cn;
        } catch (e) {
            log('\n[' + cn + '] ERR ' + e);
        }
    });

    // 3) 如果 FormBody 可构造，离线造一个来验证 patch 逻辑
    if (usable) {
        try {
            var FB = Java.use(usable);
            var AL = Java.use('java.util.ArrayList');
            var lst = AL.$new();
            lst.add('a'); lst.add('1');
            lst.add('b'); lst.add('2');
            var inst = null;
            // 尝试单参数 ctor
            try { inst = FB.$new(lst); log('\nconstructed FormBody(List) ok'); } catch (e) { log('\nctor(List) fail: ' + e); }
            if (inst !== null) {
                var cn2 = inst.$className;
                log('instClass=' + cn2);
                var fs2 = Java.use(cn2).class.getDeclaredFields();
                for (var z = 0; z < fs2.length; z++) {
                    var fn = fs2[z].getName();
                    try {
                        var v = inst[fn].value;
                        var sz = -1;
                        try { sz = v.size(); } catch (e2) { }
                        log('  field ' + fn + ' type=' + fs2[z].getType().getName() + ' size=' + sz + (sz > 0 ? ' first=' + String(v.get(0)) : ''));
                    } catch (e3) { log('  field ' + fn + ' readErr'); }
                }
                // 尝试就地修改
                try {
                    var l2 = inst['nameAndValue'].value;
                    l2.add('x'); l2.add('9');
                    var bos = BAOS.$new(); inst.writeTo(bos);
                    var arr = bos.toByteArray(); var s = '';
                    for (var q = 0; q < arr.length; q++) s += String.fromCharCode(arr[q] & 0xff);
                    log('  afterAdd writeTo=' + s);
                } catch (e4) { log('  patchTest fail: ' + e4); }
            }
        } catch (e) { log('\noffline test ERR ' + e); }
    }

    log('=== PROBE END');
    flush();
    send({ tag: 'PROBE_OK' });
});
