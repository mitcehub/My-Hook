// 全量网络抓取：不筛 URL、不筛字段，把所有 retrofit 请求（URL/METHOD/HEADERS/BODY 原文）追加落盘
// 输出：/data/data/com.ss.android.ugc.aweme/cache/netcap.jsonl
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var PATH = '/data/data/com.ss.android.ugc.aweme/cache/netcap.jsonl';
    var seq = 0, pending = [], writing = false;

    function flush() {
        if (writing || pending.length === 0) return;
        writing = true;
        var text = pending.join('');
        pending = [];
        try {
            var fos = FOS.$new(PATH, true);
            fos.write(JStr.$new(text).getBytes('UTF-8'));
            fos.close();
        } catch (e) { }
        writing = false;
    }
    setInterval(flush, 1500);

    function b2s(arr, n) {
        var s = '';
        for (var i = 0; i < arr.length && i < n; i++) {
            var v = arr[i] & 0xff;
            s += (v === 10 || v === 13 || (v >= 32 && v < 127)) ? String.fromCharCode(v) : '.';
        }
        return s;
    }

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    R.$init.overloads.forEach(function (ctor) {
        ctor.implementation = function () {
            var r = ctor.apply(this, arguments);
            try {
                seq++;
                var url = '', method = '?', hs = '', body = '';
                try { url = String(this.getUrl()); } catch (e) {
                    try {
                        var f = this.getClass().getDeclaredField('url');
                        f.setAccessible(true);
                        url = String(f.get(this));
                    } catch (e2) { }
                }
                try { method = String(this.getMethod()); } catch (e) { }
                try {
                    var list = this.getHeaders();
                    if (list) {
                        for (var i = 0; i < list.size(); i++) {
                            var h = list.get(i);
                            hs += h.getName() + ': ' + h.getValue() + '\n';
                        }
                    }
                } catch (e) { }
                try {
                    var b = this.getBody();
                    if (b) {
                        var BAOS = Java.use('java.io.ByteArrayOutputStream');
                        var bos = BAOS.$new();
                        b.writeTo(bos);
                        body = b2s(bos.toByteArray(), 300000);
                    }
                } catch (e) { }
                pending.push('=== #' + seq + ' ' + Date.now() + ' ' + method + ' ' + url + '\n--- headers\n' + hs + '--- bodylen=' + body.length + '\n' + body + '\n');
                if (pending.length > 200) flush();
            } catch (e) { }
            return r;
        };
    });
    send({ tag: 'HOOK_OK', overloads: R.$init.overloads.length, file: PATH });
});
