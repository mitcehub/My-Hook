/*
 * 抖音 41.5.0 网络明文抓包 hook（frida 16.x）
 * 等效中间人代理：在网络栈 Java 层直接 dump 请求 URL / 签名头 / body / 响应
 * 不修改设备代理、不安装证书、不重启 App，attach 即用
 */
'use strict';

var COUNT = { req: 0, cronet: 0, resp: 0, body: 0 };
var MAXLEN = 4000;

function L(s) { console.log('[NET] ' + s); }
function trunc(s) {
    if (!s) return '';
    s = '' + s;
    return s.length > MAXLEN ? s.substring(0, MAXLEN) + '...<truncated>' : s;
}
function safeStr(obj) {
    try { return obj != null ? obj.toString() : ''; } catch (e) { return '<err>'; }
}

Java.perform(function () {
    L('Java.perform OK — installing network capture hooks');

    // ---------- 1) okhttp3.Call.execute / enqueue —— 同步/异步请求入口 ----------
    try {
        var Call = Java.use('okhttp3.Call');
        if (Call.execute) {
            Call.execute.implementation = function () {
                try { dumpRequest(this.request()); } catch (e) { L('dumpReq err:' + e); }
                var r = this.execute();
                try { dumpResponse(r); } catch (e) {}
                return r;
            };
        }
        L('hooked okhttp3.Call.execute');
    } catch (e) { L('Call hook skip: ' + e); }

    // ---------- 2) okhttp3.OkHttpClient.newCall —— 每个 okhttp 请求必经 ----------
    try {
        var OKC = Java.use('okhttp3.OkHttpClient');
        var newCall = OKC.newCall.overload('okhttp3.Request');
        newCall.implementation = function (req) {
            COUNT.req++;
            try { dumpRequest(req); } catch (e) {}
            return newCall.call(this, req);
        };
        L('hooked okhttp3.OkHttpClient.newCall');
    } catch (e) { L('newCall hook skip: ' + e); }

    // ---------- 3) 抖音自研 Cronet 请求构造 ----------
    try {
        var CRU = Java.use('com.ttnet.org.chromium.net.impl.CronetUrlRequest');
        var ctors = CRU.$init.overloads;
        L('CronetUrlRequest ctors: ' + ctors.length);
        ctors.forEach(function (ctor, idx) {
            try {
                ctor.implementation = function () {
                    var args = [];
                    for (var i = 0; i < arguments.length; i++) {
                        var a = arguments[i];
                        if (typeof a === 'string' && (a.indexOf('http') === 0)) args.push('URL=' + a);
                        else if (a != null && a.hasOwnProperty && a.getClass) args.push('arg' + i + '=' + safeStr(a).substring(0, 120));
                    }
                    if (args.length) {
                        COUNT.cronet++;
                        L('CRONET#' + COUNT.cronet + ' ' + args.join(' | '));
                    }
                    return ctor.apply(this, arguments);
                };
            } catch (e) {}
        });
        L('hooked CronetUrlRequest ctors');
    } catch (e) { L('Cronet hook skip: ' + e); }

    // ---------- 4) 响应体解码 —— okio.BufferedSource.readUtf8 / ResponseBody.string ----------
    try {
        var RB = Java.use('okhttp3.ResponseBody');
        RB.string.implementation = function () {
            var s = this.string();
            COUNT.body++;
            if (s && (s.indexOf('{') === 0 || s.indexOf('[') === 0)) {
                L('BODY#' + COUNT.body + ' len=' + s.length + ' ' + trunc(s));
            }
            return s;
        };
        L('hooked okhttp3.ResponseBody.string');
    } catch (e) { L('ResponseBody hook skip: ' + e); }

    // ---------- 辅助：dump Request ----------
    function dumpRequest(req) {
        if (!req) return;
        try {
            var url = req.url().toString();
            var method = req.method();
            var headers = req.headers();
            L('REQ#' + COUNT.req + ' ' + method + ' ' + trunc(url));
            try {
                var names = headers.names();
                var it = names.iterator();
                var hs = [];
                while (it.hasNext()) {
                    var n = it.next();
                    var v = headers.get(n);
                    if (/^(x-|X-|as$|cp$|msToken|verify|sign|aid$|device|_signature|passport|t_)/i.test(n) || /sign|token|ladon|abogus|verify/i.test(n)) {
                        hs.push(n + '=' + trunc(v));
                    }
                }
                if (hs.length) L('   SIGN-HEADERS: ' + hs.join(' ; '));
            } catch (e) {}
            // 请求体
            try {
                var body = req.body();
                if (body) {
                    var buf = Java.use('okio.Buffer');
                    var b = buf.$new();
                    body.writeTo(b);
                    var bs = b.readUtf8();
                    if (bs && bs.length > 0) L('   REQ-BODY: ' + trunc(bs));
                }
            } catch (e) {}
        } catch (e) {}
    }

    function dumpResponse(resp) {
        if (!resp) return;
        try {
            var code = resp.code();
            var url = resp.request().url().toString();
            L('RESP#' + COUNT.resp + ' code=' + code + ' ' + trunc(url));
        } catch (e) {}
    }

    L('=== all hooks installed ===');
    send({ type: 'ready', count: COUNT });
});
