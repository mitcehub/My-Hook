// 诊断3：字段方式读取 Retrofit.server -> Endpoint 结构
'use strict';
Java.perform(function () {
    var r0 = null;
    Java.choose('com.bytedance.retrofit2.Retrofit', {
        onMatch: function (r) { if (!r0) r0 = r; },
        onComplete: function () {
            if (!r0) { send({ tag: 'NONE' }); return; }
            var ep = null;
            try { ep = r0.server.value; } catch (e) { send({ tag: 'F_ERR', e: String(e).slice(0, 100) }); return; }
            if (!ep) { send({ tag: 'EP_NULL' }); return; }
            var ec = ep.getClass();
            send({ tag: 'EP_CLS', c: ec.getName() });
            var fs = ec.getDeclaredFields(), fh = [];
            for (var i = 0; i < fs.length; i++) fh.push(fs[i].getName() + ':' + fs[i].getType().getName());
            var ms = ec.getDeclaredMethods(), mh = [];
            for (var j = 0; j < ms.length; j++) mh.push(ms[j].getName() + '/' + ms[j].getParameterTypes().length);
            send({ tag: 'EP_MEM', f: fh, m: mh });
            var names = ['url', 'baseUrl', 'mUrl'];
            for (var k = 0; k < names.length; k++) {
                try {
                    var v = ep[names[k]].value;
                    if (v !== null && v !== undefined) {
                        send({ tag: 'EP_VAL', n: names[k], t: v.getClass().getName(), s: String(v.toString()) });
                    }
                } catch (e) { send({ tag: 'EP_VAL_ERR', n: names[k], e: String(e).slice(0, 80) }); }
            }
        }
    });
});
