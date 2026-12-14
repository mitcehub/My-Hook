// 探测 Aweme 类的真实 id 存取方法/字段
'use strict';
Java.perform(function () {
    var names = [
        'com.ss.android.ugc.aweme.feed.model.Aweme',
        'com.ss.android.ugc.aweme.feed.model.Aweme$1'
    ];
    names.forEach(function (n) {
        try {
            var C = Java.use(n);
            var ms = C.class.getDeclaredMethods();
            var hits = [];
            for (var i = 0; i < ms.length; i++) {
                var mn = ms[i].getName();
                if (/id|aid/i.test(mn) && mn.length < 24) hits.push(mn);
            }
            var fs = C.class.getDeclaredFields();
            var fh = [];
            for (var j = 0; j < fs.length; j++) {
                var fn = fs[j].getName();
                if (/id|aid/i.test(fn) && fn.length < 24) fh.push(fn + ':' + fs[j].getType().getName());
            }
            send({ tag: 'CLS', name: n, hits: hits.slice(0, 40), fields: fh.slice(0, 40) });
        } catch (e) {
            send({ tag: 'CLS_ERR', name: n, e: String(e).slice(0, 120) });
        }
    });
    send({ tag: 'READY' });
});
