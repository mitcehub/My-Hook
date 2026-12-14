// 捕获 Retrofit.create(serviceClass) 组合，看看 app 用哪个 Retrofit 建哪些 API
'use strict';
Java.perform(function () {
    var seen = {};
    try {
        var R = Java.use('com.bytedance.retrofit2.Retrofit');
        R.create.overloads.forEach(function (ov) {
            ov.implementation = function (cls) {
                var ret = ov.apply(this, arguments);
                try {
                    var n = cls ? String(cls.getName()) : 'null';
                    if (!seen[n]) {
                        seen[n] = 1;
                        send({ tag: 'CREATE', svc: n, idx: Object.keys(seen).length });
                    }
                } catch (e) { }
                return ret;
            };
        });
        send({ tag: 'OK', n: R.create.overloads.length });
    } catch (e) { send({ tag: 'ERR', e: String(e).slice(0, 150) }); }
    send({ tag: 'READY' });
});
