// 轻量全量抓包：只 hook Request 构造，不做反射遍历，body 文本/二进制分流，写盘走 JS 定时器批量
// 输出：/data/data/com.ss.android.ugc.aweme/cache/lite_<pid>_<part>.txt
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var MAXTXT = 600000;   // 文本 body 上限
    var PARTMAX = 16 * 1024 * 1024;

    var seq = 0, part = 0, written = 0, q = [], writing = false, fail = 0;

    function flush() {
        if (writing || q.length === 0) return;
        writing = true;
        var text = q.join('');
        q = [];
        try {
            var p = DIR + 'lite_' + Process.id + '_' + part + '.txt';
            var fos = FOS.$new(p, true);
            var b = JStr.$new(text).getBytes('UTF-8');
            fos.write(b);
            fos.close();
            written += b.length;
            if (written > PARTMAX) { part++; written = 0; }
        } catch (e) { fail++; }
        writing = false;
    }
    setInterval(flush, 1200);

    function printable(arr, n) {
        var lim = Math.min(arr.length, n), ok = 0;
        for (var i = 0; i < lim; i++) {
            var v = arr[i] & 0xff;
            if (v === 9 || v === 10 || v === 13 || (v >= 32 && v < 127)) ok++;
        }
        return lim === 0 ? 0 : ok / lim;
    }
    function b2s(arr, n) {
        var s = '', lim = Math.min(arr.length, n);
        for (var i = 0; i < lim; i++) {
            var v = arr[i] & 0xff;
            s += (v === 10 || v === 13 || v === 9 || (v >= 32 && v < 127)) ? String.fromCharCode(v) : '.';
        }
        return s;
    }
    function hex(arr, n) {
        var s = '', lim = Math.min(arr.length, n);
        for (var i = 0; i < lim; i++) s += ('0' + (arr[i] & 0xff).toString(16)).slice(-2);
        return s;
    }

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var ovs = R.$init.overloads;
    ovs.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = '', method = '?', hs = '', blen = 0, body = '';
                try { url = String(this.getUrl()); } catch (e) {
                    try {
                        var f = this.getClass().getDeclaredField('url');
                        f.setAccessible(true);
                        url = String(f.get(this));
                    } catch (e2) { }
                }
                if (url === 'null') url = '';
                try { method = String(this.getMethod()); } catch (e) { }
                try {
                    var list = this.getHeaders();
                    if (list !== null) {
                        for (var i = 0; i < list.size(); i++) {
                            var h = list.get(i);
                            hs += h.getName() + ': ' + h.getValue() + '\n';
                        }
                    }
                } catch (e) { }
                try {
                    var b = this.getBody();
                    if (b !== null) {
                        var bos = BAOS.$new();
                        b.writeTo(bos);
                        var arr = bos.toByteArray();
                        blen = arr.length;
                        if (printable(arr, 512) > 0.9) {
                            body = b2s(arr, MAXTXT);
                        } else {
                            body = '[BINARY] ascii=' + b2s(arr, 2048) + '\n[BINARY] hex=' + hex(arr, 256);
                        }
                    }
                } catch (e) { }
                seq++;
                q.push('=== #' + seq + ' ' + Date.now() + ' ' + method + ' ' + url + '\n--- headers\n' + hs + '--- bodylen=' + blen + '\n' + body + '\n');
                if (q.length > 40) flush();
            } catch (e) { }
            return r;
        };
    });
    send({ tag: 'LITE_OK', overloads: ovs.length, dir: DIR });
});
