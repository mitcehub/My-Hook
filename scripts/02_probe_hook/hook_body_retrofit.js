// 抓 create/aweme 请求的完整 body：
// 1) hook retrofit2 Request 构造，命中 URL 含 create/aweme 时，用 TypedOutput.writeTo 读出全部字节
// 2) 兜底：HttpRequestInfo 字段里的 byte[]/String
'use strict';
function ascii(b, n) {
    var s = '';
    for (var i = 0; i < b.length && i < n; i++) {
        var v = b[i] & 0xff;
        s += (v >= 32 && v < 127) ? String.fromCharCode(v) : '.';
    }
    return s;
}
function dumpBytes(b, tag) {
    send({ tag: tag, len: b.length, asc: ascii(b, 7000) });
}

Java.perform(function () {
    // ---- retrofit2 Request ----
    try {
        var R = Java.use('com.bytedance.retrofit2.client.Request');
        R.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                var url = '';
                var bodyObj = null;
                for (var i = 0; i < arguments.length; i++) {
                    var a = arguments[i];
                    if (typeof a === 'string' && a.indexOf('http') === 0) { url = a; }
                    try {
                        if (a && a.getClass && a.getClass().getName().indexOf('TypedOutput') >= 0) { bodyObj = a; }
                    } catch (e) { }
                }
                var r = ctor.apply(this, arguments);
                if (url.indexOf('create/aweme') < 0) return r;
                send({ tag: 'HIT', url: url.slice(0, 260) });
                try {
                    if (!bodyObj) { bodyObj = this.getBody(); }
                } catch (e) { }
                if (bodyObj) {
                    try {
                        send({ tag: 'BODY_CLS', cls: bodyObj.getClass().getName() });
                        var BAOS = Java.use('java.io.ByteArrayOutputStream');
                        var bos = BAOS.$new();
                        bodyObj.writeTo(bos);
                        dumpBytes(bos.toByteArray(), 'BODY_RETROFIT');
                    } catch (e) { send({ tag: 'BODY_ERR', e: String(e).slice(0, 120) }); }
                } else {
                    send({ tag: 'NO_BODY_OBJ' });
                }
                return r;
            };
        });
        send({ tag: 'OK', what: 'retrofit2.Request' });
    } catch (e) { send({ tag: 'ERR', what: 'retrofit2.Request', e: String(e).slice(0, 120) }); }

    // ---- HttpRequestInfo 兜底 ----
    try {
        var H = Java.use('com.bytedance.ttnet.http.HttpRequestInfo');
        H.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                var r = ctor.apply(this, arguments);
                try {
                    var fs = this.getClass().getDeclaredFields();
                    for (var i = 0; i < fs.length; i++) {
                        var f = fs[i];
                        f.setAccessible(true);
                        var v = f.get(this);
                        if (v === null) continue;
                        var cn = v.getClass().getName();
                        if (cn === '[B') {
                            dumpBytes(v, 'HRI_BYTES');
                        } else if (cn === 'java.lang.String' && String(v).indexOf('create/aweme') >= 0) {
                            send({ tag: 'HRI_URL', v: String(v).slice(0, 260) });
                        }
                    }
                } catch (e) { }
                return r;
            };
        });
        send({ tag: 'OK', what: 'HttpRequestInfo' });
    } catch (e) { send({ tag: 'ERR', what: 'HttpRequestInfo', e: String(e).slice(0, 120) }); }

    send({ tag: 'READY' });
});
