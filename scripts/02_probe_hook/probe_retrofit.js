// 探测 app 里存活的 Retrofit 实例及其 baseUrl
'use strict';
Java.perform(function () {
    var cands = [
        'retrofit2.Retrofit',
        'com.bytedance.retrofit2.Retrofit'
    ];
    cands.forEach(function (cn) {
        var found = false;
        try { Java.use(cn); found = true; } catch (e) { send({ tag: 'NO_CLS', cls: cn, e: String(e).slice(0, 90) }); return; }
        var cnt = 0;
        try {
            Java.choose(cn, {
                onMatch: function (o) {
                    cnt++;
                    if (cnt > 40) return;
                    var url = '';
                    try { url = String(o.server().toString()); }
                    catch (e) {
                        try { url = String(o.baseUrl().toString()); } catch (e2) { }
                    }
                    send({ tag: 'RT', cls: cn, idx: cnt, url: url });
                },
                onComplete: function () { send({ tag: 'RT_DONE', cls: cn, n: cnt }); }
            });
        } catch (e) { send({ tag: 'CHOOSE_ERR', cls: cn, e: String(e).slice(0, 120) }); }
    });
});
