// 抓 ttnet Cronet 请求 URL（只打印含 aweme 的），用于定位发布接口与请求格式
Java.perform(function () {
    var seen = {};
    try {
        var C = Java.use('com.ttnet.org.chromium.net.impl.CronetUrlRequest');
        var ctors = C.$init.overloads;
        send({ tag: 'CTORS', n: ctors.length });
        ctors.forEach(function (ctor, idx) {
            ctor.implementation = function () {
                try {
                    for (var i = 0; i < arguments.length; i++) {
                        var a = arguments[i];
                        if (typeof a !== 'string') continue;
                        if (a.indexOf('http') !== 0) continue;
                        if (a.indexOf('aweme') < 0) continue;
                        var key = a.slice(0, 120);
                        if (seen[key]) break;
                        seen[key] = 1;
                        send({ tag: 'URL', url: a.slice(0, 320) });
                    }
                } catch (e) { }
                return ctor.apply(this, arguments);
            };
        });
    } catch (e) {
        send({ tag: 'ERR', e: String(e).slice(0, 140) });
    }
});
