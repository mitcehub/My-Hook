// 探查 Request.$init 各 overload 的参数类型 + Request 类字段，确定 body 改写落点
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var OUT = '/data/data/com.ss.android.ugc.aweme/cache/req_fields.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 600);

    log('=== Request class fields ===');
    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var Rcls = R.class;
    var fields = Rcls.getDeclaredFields();
    for (var i = 0; i < fields.length; i++) {
        try {
            var f = fields[i];
            f.setAccessible(true);
            log('FIELD ' + f.getType().getName() + ' ' + f.getName());
        } catch (e) { log('FIELD_ERR ' + e); }
    }
    log('=== Request methods ===');
    var methods = Rcls.getDeclaredMethods();
    for (var j = 0; j < methods.length; j++) {
        try { log('METHOD ' + methods[j].getName()); } catch (e) { }
    }
    log('=== $init overloads ===');
    R.$init.overloads.forEach(function (ov, idx) {
        log('OV' + idx + ' ' + ov.argumentTypes.map(function (t) { return t.className; }).join(','));
    });

    // Builder 类字段
    try {
        var B = Java.use('com.bytedance.retrofit2.client.Request$Builder');
        log('=== Builder fields ===');
        var bf = B.class.getDeclaredFields();
        for (var k = 0; k < bf.length; k++) {
            try { bf[k].setAccessible(true); log('BFIELD ' + bf[k].getType().getName() + ' ' + bf[k].getName()); } catch (e) { }
        }
    } catch (e) { log('NO_BUILDER ' + e); }

    // 抓一次真实 create/aweme 的 body 对象类型
    R.$init.overloads.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = String(this.getUrl());
                if (url.indexOf('create/aweme') < 0) return r;
                log('=== HIT url=' + url.slice(0, 100));
                var b = this.getBody();
                log('BODY_CLASS=' + (b ? b.getClass().getName() : 'null'));
                if (b !== null) {
                    var bcls = b.getClass();
                    var bfs = bcls.getDeclaredFields();
                    for (var m = 0; m < bfs.length; m++) {
                        try {
                            bfs[m].setAccessible(true);
                            var v = bfs[m].get(b);
                            var vs = (v === null) ? 'null' : String(v);
                            log('BFIELD ' + bfs[m].getType().getName() + ' ' + bfs[m].getName() + ' = ' + vs.slice(0, 80));
                        } catch (e) { log('BFIELD_ERR ' + e); }
                    }
                }
                flush();
            } catch (e) { log('HOOK_ERR ' + e); flush(); }
            return r;
        };
    });
    flush();
    send({ tag: 'REQ_FIELDS_READY' });
});
