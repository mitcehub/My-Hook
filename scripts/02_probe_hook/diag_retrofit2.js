// 诊断2：列出 Retrofit 的 url 相关方法与字段
'use strict';
Java.perform(function () {
    var C = Java.use('com.bytedance.retrofit2.Retrofit');
    var ms = C.class.getDeclaredMethods(), ms2 = C.class.getMethods();
    var mh = [];
    [ms, ms2].forEach(function (arr) {
        for (var i = 0; i < arr.length; i++) {
            var n = arr[i].getName();
            if (/url|server|base/i.test(n)) mh.push(n + '(' + arr[i].getParameterTypes().length + ')');
        }
    });
    var fs = C.class.getDeclaredFields(), fh = [];
    for (var j = 0; j < fs.length; j++) {
        var n2 = fs[j].getName();
        if (/url|server|base|http/i.test(n2)) fh.push(n2 + ':' + fs[j].getType().getName());
    }
    send({ tag: 'RETROFIT_M', m: mh, f: fh });

    var done = false;
    Java.choose('com.bytedance.retrofit2.Retrofit', {
        onMatch: function (r) {
            if (done) return;
            done = true;
            try {
                var f = r.getClass().getDeclaredField('baseUrl');
                f.setAccessible(true);
                var v = f.get(r);
                send({ tag: 'FIELD', cls: v.getClass().getName() });
                try { send({ tag: 'HOST', h: '' + v.host() }); } catch (e) { send({ tag: 'HOST_ERR', e: String(e).slice(0, 80) }); }
                try { send({ tag: 'STR', s: '' + v.toString() }); } catch (e) { send({ tag: 'STR_ERR', e: String(e).slice(0, 80) }); }
            } catch (e) { send({ tag: 'FIELD_ERR', e: String(e).slice(0, 120) }); }
        },
        onComplete: function () { send({ tag: 'DIAG2_DONE' }); }
    });
});
