// 诊断4：找非空 server 字段，dump Endpoint 结构
'use strict';
Java.perform(function () {
    var total = 0, nonnull = 0, firstEp = null;
    Java.choose('com.bytedance.retrofit2.Retrofit', {
        onMatch: function (r) {
            total++;
            try {
                var ep = r.server.value;
                if (ep) { nonnull++; if (!firstEp) firstEp = ep; }
            } catch (e) { }
        },
        onComplete: function () {
            send({ tag: 'CNT', total: total, nonnull: nonnull });
            if (!firstEp) return;
            var ec = firstEp.getClass();
            send({ tag: 'EP', cls: ec.getName() });
            var fs = ec.getDeclaredFields(), fh = [];
            for (var i = 0; i < fs.length; i++) fh.push(fs[i].getName() + ':' + fs[i].getType().getName());
            var ms = ec.getDeclaredMethods(), mh = [];
            for (var j = 0; j < ms.length; j++) mh.push(ms[j].getName() + '/' + ms[j].getParameterTypes().length);
            send({ tag: 'EP_MEM', f: fh, m: mh });
            // 依次尝试读字段
            for (var k = 0; k < fs.length; k++) {
                try {
                    var v = firstEp[fs[k].getName()].value;
                    if (v === null || v === undefined) { send({ tag: 'EP_F', n: fs[k].getName(), v: 'null' }); continue; }
                    send({ tag: 'EP_F', n: fs[k].getName(), t: v.getClass().getName(), v: String(v.toString()).slice(0, 120) });
                } catch (e) { }
            }
        }
    });
});
