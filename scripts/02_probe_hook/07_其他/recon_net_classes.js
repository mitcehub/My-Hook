/*
 * 探测 40.6 网络响应/JSON 解析相关类，确定作品列表数据 hook 落点
 */
'use strict';
Java.perform(function () {
    var targets = [];
    try {
        Java.enumerateLoadedClasses({
            onMatch: function (name) {
                if (/CronetUrlRequest|UrlRequestCallback|CronetUrlRequestCallback|Gson|JSONTokener|aweme.*list|UserAweme/i.test(name)) {
                    targets.push(name);
                }
            },
            onComplete: function () {}
        });
    } catch (e) { console.log('[RECON] enum err: ' + e); }
    console.log('[RECON] matched classes = ' + targets.length);
    targets.slice(0, 120).forEach(function (n) { console.log('[CLS] ' + n); });

    // 检查关键类是否可直接 use
    ['com.ttnet.org.chromium.net.impl.CronetUrlRequest',
     'com.ttnet.org.chromium.net.impl.CronetUrlRequest$Callback',
     'com.ttnet.org.chromium.net.impl.UrlRequestCallback',
     'com.google.gson.Gson',
     'okhttp3.ResponseBody',
     'org.json.JSONObject'].forEach(function (cn) {
        try { var C = Java.use(cn); console.log('[USE-OK] ' + cn + ' methods=' + (C.class.getDeclaredMethods ? C.class.getDeclaredMethods().length : '?')); }
        catch (e) { console.log('[USE-NO] ' + cn + ' -> ' + e); }
    });
});
