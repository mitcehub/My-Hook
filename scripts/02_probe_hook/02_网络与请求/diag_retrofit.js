// 诊断 Retrofit baseUrl 取值
'use strict';
Java.perform(function () {
    var cnt = 0;
    Java.choose('com.bytedance.retrofit2.Retrofit', {
        onMatch: function (r) {
            cnt++;
            if (cnt > 3) return;
            var out = { tag: 'DIAG', idx: cnt };
            try { out.server_cls = r.server().getClass().getName(); } catch (e) { out.server_err = String(e).slice(0, 80); }
            try { var s = r.server().toString(); out.t = typeof s; out.s = s === null ? 'null' : ('' + s); out.slen = ('' + s).length; } catch (e) { out.s_err = String(e).slice(0, 80); }
            try { out.host = '' + r.server().host(); } catch (e) { out.host_err = String(e).slice(0, 80); }
            send(out);
        },
        onComplete: function () { send({ tag: 'DIAG_DONE', n: cnt }); }
    });
});
