/*
 * 真号发布参数抓取（Cronet 网络层，适配 40.6）
 * 40.6 发布走 CronetUrlRequest，不是 X.0HTf（那是 41.5.0 映射）
 * 锚点：
 *   1) CronetUrlRequest.$init 第二参 = URL，过滤发布端点
 *   2) CronetUrlRequest.setUploadDataProvider 携带 POST body provider，反射读 body
 *   3) Gson.toJson 抓发布参数对象序列化 JSON
 * 安全：BLOCK=true 时对发布请求 start() 抛异常，作品绝不真实发出
 */
'use strict';
var BLOCK = true;
var PUB_RE = /aweme\/post|aweme\/create|story\/aweme\/exchange|\/post\/aweme|create_aweme|publish/i;

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) + '…[len=' + s.length + ']' : s;
}
function log(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 2500) }); } catch (e) {} }
function dump(tag, text) { try { send({ type: 'HTF_DUMP', tag: tag, text: S(text, 20000) }); } catch (e) {} }
function hit(tag) { try { send({ type: 'HTF_HIT', tag: tag }); } catch (e) {} }

Java.perform(function () {
    log('INIT', 'Cronet capture installed BLOCK=' + BLOCK);

    // ---- 1) CronetUrlRequest.$init: 抓 URL ----
    try {
        var CR = Java.use('com.ttnet.org.chromium.net.impl.CronetUrlRequest');
        CR.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var url = arguments.length > 1 ? S(arguments[1], 600) : '';
                if (PUB_RE.test(url)) {
                    log('CRONET.$init#' + idx, '*** PUBLISH URL: ' + url);
                    hit('CRONET_PUB_URL');
                    // 把发布 URL 记到实例字段，供 start() 判断
                    try { this.__isPub = true; } catch (e) {}
                }
                return ov.apply(this, arguments);
            };
        });
        log('INIT', 'CronetUrlRequest.$init hooked');

        // ---- 2) setUploadDataProvider: 反射读 body ----
        try {
            CR.setUploadDataProvider.implementation = function (provider, executor) {
                if (this.__isPub) {
                    try {
                        var body = readProvider(provider);
                        dump('PUBLISH_BODY', body);
                        log('CRONET', 'PUBLISH_BODY captured len=' + body.length);
                    } catch (e) { log('CRONET', 'read body err=' + S(e, 200)); }
                }
                return this.setUploadDataProvider(provider, executor);
            };
            log('INIT', 'setUploadDataProvider hooked');
        } catch (e) { log('INIT', 'setUploadDataProvider err=' + S(e, 150)); }

        // ---- 3) start(): 阻断发布请求 ----
        try {
            CR.start.implementation = function () {
                if (this.__isPub) {
                    hit('CRONET_PUB_START');
                    if (BLOCK) {
                        log('CRONET', '>>> BLOCK start() to prevent real publish');
                        throw new Error('[REALTEST-BLOCK] publish request blocked');
                    }
                }
                return this.start();
            };
            log('INIT', 'start hooked');
        } catch (e) { log('INIT', 'start err=' + S(e, 150)); }
    } catch (e) { log('INIT', 'CronetUrlRequest use err=' + S(e, 250)); }

    // ---- 反射读 UploadDataProvider 的 body ----
    function readProvider(provider) {
        var out = [];
        try {
            var cls = provider.getClass();
            out.push('provider=' + cls.getName());
            var fs = allFields(cls);
            for (var i = 0; i < fs.length; i++) {
                var f = fs[i];
                try {
                    f.setAccessible(true);
                    var v = f.get(provider);
                    var tn = f.getType().getName();
                    if (v === null) { out.push('  ' + f.getName() + ':' + tn + '=null'); continue; }
                    if (/byte\[\]|java.nio.ByteBuffer|java.lang.String/.test(tn)) {
                        out.push('  ' + f.getName() + ':' + tn + '=' + S(bytesToStr(v), 8000));
                    } else {
                        out.push('  ' + f.getName() + ':' + tn + '=' + S(v, 300));
                    }
                } catch (e) {}
            }
        } catch (e) { out.push('readProvider err=' + S(e, 200)); }
        return out.join('\n');
    }
    function bytesToStr(v) {
        try {
            if (typeof v === 'string') return v;
            if (v instanceof Array || (v.length !== undefined && typeof v !== 'string')) {
                var a = [];
                for (var i = 0; i < v.length && i < 20000; i++) a.push(String.fromCharCode(((v[i] + 256) % 256)));
                return a.join('');
            }
            if (v.toString) return v.toString();
        } catch (e) {}
        return '<unreadable>';
    }
    function allFields(cls) {
        var arr = [];
        try {
            var c = cls;
            while (c && c !== java.lang.Object.class) {
                var fs = c.getDeclaredFields();
                for (var i = 0; i < fs.length; i++) arr.push(fs[i]);
                c = c.getSuperclass();
            }
        } catch (e) {}
        return arr;
    }

    // ---- 4) Gson.toJson: 抓发布参数对象序列化（备用锚点）----
    try {
        var G = Java.use('com.google.gson.Gson');
        G.toJson.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try {
                    var s = S(r, 6000);
                    if (/aweme|story|title|video|text_info|music|create/i.test(s) && s.length > 100) {
                        // 仅记录疑似发布参数对象，避免刷屏
                        if (/text_info|share_info|video|music_info|aweme_type|creation/i.test(s)) {
                            dump('GSON_TOJSON#' + idx, s);
                        }
                    }
                } catch (e) {}
                return r;
            };
        });
        log('INIT', 'Gson.toJson hooked');
    } catch (e) { log('INIT', 'Gson hook err=' + S(e, 150)); }

    send({ type: 'READY', block: BLOCK });
});
