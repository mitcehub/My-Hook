// 抓发布请求：URL + 请求体字节（过滤 aweme 相关接口）
'use strict';
function hex(b, n) {
    var s = [];
    for (var i = 0; i < b.length && i < n; i++) {
        var v = b[i] & 0xff;
        s.push(('0' + v.toString(16)).slice(-2));
    }
    return s.join(' ');
}
function asc(b, n) {
    var s = '';
    for (var i = 0; i < b.length && i < n; i++) {
        var v = b[i] & 0xff;
        s += (v >= 32 && v < 127) ? String.fromCharCode(v) : '.';
    }
    return s;
}
var lastUrl = '';

Java.perform(function () {
    // 1) URL：Cronet 请求构造
    try {
        var C = Java.use('com.ttnet.org.chromium.net.impl.CronetUrlRequest');
        C.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                try {
                    for (var i = 0; i < arguments.length; i++) {
                        var a = arguments[i];
                        if (typeof a !== 'string' || a.indexOf('http') !== 0) continue;
                        if (a.indexOf('aweme') < 0) break;
                        lastUrl = a;
                        send({ tag: 'URL', url: a.slice(0, 300) });
                    }
                } catch (e) { }
                return ctor.apply(this, arguments);
            };
        });
        send({ tag: 'OK', what: 'CronetUrlRequest' });
    } catch (e) { send({ tag: 'ERR', what: 'CronetUrlRequest', e: String(e).slice(0, 100) }); }

    // 2) body：retrofit TypedByteArray / TypedString
    try {
        var T = Java.use('com.bytedance.retrofit2.mime.TypedByteArray');
        T.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                try {
                    var r = ctor.apply(this, arguments);
                    for (var i = 0; i < arguments.length; i++) {
                        var a = arguments[i];
                        if (a === null || typeof a === 'string' || typeof a === 'number') continue;
                        try {
                            var cn = a.getClass().getName();
                            if (cn.indexOf('[B') < 0) continue;
                            send({ tag: 'BODY', kind: 'bytes', len: a.length, hex: hex(a, 160), asc: asc(a, 300) });
                        } catch (e2) { }
                    }
                    return r;
                } catch (e3) { return ctor.apply(this, arguments); }
            };
        });
        send({ tag: 'OK', what: 'TypedByteArray' });
    } catch (e) { send({ tag: 'ERR', what: 'TypedByteArray', e: String(e).slice(0, 100) }); }

    // 3) body 兜底：HttpRequestInfo
    try {
        var H = Java.use('com.bytedance.ttnet.http.HttpRequestInfo');
        ['getRequestBody', 'getBody', 'getUrl'].forEach(function (mn) {
            if (!H[mn]) return;
            H[mn].overloads.forEach(function (ov) {
                ov.implementation = function () {
                    var r = ov.apply(this, arguments);
                    try {
                        if (mn.indexOf('Url') >= 0) return r;
                        var s = (r === null) ? '' : String(r);
                        if (s.length > 0) send({ tag: 'HRI.' + mn, len: s.length, head: s.slice(0, 300) });
                    } catch (e) { }
                    return r;
                };
            });
        });
        send({ tag: 'OK', what: 'HttpRequestInfo' });
    } catch (e) { send({ tag: 'ERR', what: 'HttpRequestInfo', e: String(e).slice(0, 100) }); }

    send({ tag: 'READY' });
});
