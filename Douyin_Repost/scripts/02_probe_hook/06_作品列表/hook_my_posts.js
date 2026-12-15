// 抓个人主页作品列表响应，提取 aweme_id（用 peekBody，不消费原 body）
'use strict';
Java.perform(function () {
    try {
        var B = Java.use('okhttp3.Response$Builder');
        B.build.implementation = function () {
            var r = this.build();
            try {
                var url = String(r.request().url().toString());
                if (url.indexOf('aweme/post') >= 0 || url.indexOf('aweme/detail') >= 0) {
                    var s = r.peekBody(400000).string();
                    send({ tag: 'RESP', url: url.slice(0, 140), len: s.length, body: s.slice(0, 4000) });
                }
            } catch (e) { }
            return r;
        };
        send({ tag: 'OK', what: 'okhttp3.Response' });
    } catch (e) { send({ tag: 'ERR', e: String(e).slice(0, 120) }); }
    send({ tag: 'READY' });
});
