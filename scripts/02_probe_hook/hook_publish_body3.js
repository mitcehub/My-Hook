// 抓发布请求体：hook bytedance retrofit2 Request 构造，命中 create/aweme 时读 body 并输出 key 列表
'use strict';
function keysOf(text) {
    var ks = [];
    text.split('&').forEach(function (kv) {
        var i = kv.indexOf('=');
        ks.push(i > 0 ? kv.slice(0, i) : kv);
    });
    return ks;
}
function ascii(b, n) {
    var s = '';
    for (var i = 0; i < b.length && i < n; i++) {
        var v = b[i] & 0xff;
        s += (v >= 32 && v < 127) ? String.fromCharCode(v) : '.';
    }
    return s;
}
function report(text, tag) {
    var ks = keysOf(text);
    var pick = {};
    ks.forEach(function (k) {
        if (/story|is_diy|mixed|publish_plus|alienation|activity_video|create_scale|stickers|follow_material|music|share_from/i.test(k)) {
            var m = new RegExp('[&?]' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^&]*)').exec('?' + text);
            if (m) pick[k] = decodeURIComponent(m[1]).slice(0, 120);
        }
    });
    send({ tag: tag, len: text.length, nkeys: ks.length, keys: ks, pick: pick });
}

Java.perform(function () {
    try {
        var R = Java.use('com.bytedance.retrofit2.client.Request');
        R.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                var r = ctor.apply(this, arguments);
                try {
                    var url = '';
                    try {
                        var f = this.getClass().getDeclaredField('url');
                        f.setAccessible(true);
                        var u = f.get(this);
                        url = u ? String(u.toString()) : '';
                    } catch (e) { }
                    if (url.indexOf('create/aweme') < 0) return r;
                    send({ tag: 'HIT', url: url.slice(0, 200) });
                    var b = null;
                    try { b = this.getBody(); } catch (e) { }
                    if (b) {
                        var BAOS = Java.use('java.io.ByteArrayOutputStream');
                        var bos = BAOS.$new();
                        b.writeTo(bos);
                        var arr = bos.toByteArray();
                        var txt = ascii(arr, 20000);
                        report(txt, 'BODY');
                    } else {
                        send({ tag: 'NO_BODY' });
                    }
                } catch (e) { send({ tag: 'E', e: String(e).slice(0, 140) }); }
                return r;
            };
        });
        send({ tag: 'OK', what: 'retrofit Request' });
    } catch (e) { send({ tag: 'ERR', e: String(e).slice(0, 140) }); }

    // 兜底：TTNet HttpRequestInfo 里的 byte[] / String
    try {
        var H = Java.use('com.bytedance.ttnet.http.HttpRequestInfo');
        H.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                var r = ctor.apply(this, arguments);
                try {
                    var fs = this.getClass().getDeclaredFields();
                    for (var i = 0; i < fs.length; i++) {
                        fs[i].setAccessible(true);
                        var v = fs[i].get(this);
                        if (v === null) continue;
                        var cn = v.getClass().getName();
                        if (cn === '[B') {
                            var t = ascii(v, 20000);
                            if (t.indexOf('create/aweme') >= 0 || t.indexOf('creation_id=') >= 0) report(t, 'HRI_BODY');
                        } else if (cn === 'java.lang.String') {
                            var s = String(v);
                            if (s.indexOf('create/aweme') >= 0) send({ tag: 'HRI_URL', u: s.slice(0, 200) });
                        }
                    }
                } catch (e) { }
                return r;
            };
        });
        send({ tag: 'OK2', what: 'HttpRequestInfo' });
    } catch (e) { send({ tag: 'ERR2', e: String(e).slice(0, 140) }); }
    send({ tag: 'READY' });
});
