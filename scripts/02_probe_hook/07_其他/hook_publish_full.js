// 抓 create/aweme 完整 body 落盘到 /sdcard/pb_<len>.txt（不打印长内容）
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JString = Java.use('java.lang.String');

    function save(text) {
        try {
            var name = '/data/data/com.ss.android.ugc.aweme/cache/pb_' + (text.indexOf('&is_story=1&') >= 0 ? 'story' : 'normal') + '_' + Date.now() + '.txt';
            var fos = FOS.$new(name);
            fos.write(JString.$new(text).getBytes('UTF-8'));
            fos.close();
            send({ tag: 'SAVED', f: name, len: text.length });
        } catch (e) { send({ tag: 'SAVE_ERR', e: String(e).slice(0, 120) }); }
    }
    function ascii(b, n) {
        var s = '';
        for (var i = 0; i < b.length && i < n; i++) {
            var v = b[i] & 0xff;
            s += (v >= 32 && v < 127) ? String.fromCharCode(v) : '.';
        }
        return s;
    }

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
                    var b = null;
                    try { b = this.getBody(); } catch (e) { }
                    if (!b) return r;
                    var BAOS = Java.use('java.io.ByteArrayOutputStream');
                    var bos = BAOS.$new();
                    b.writeTo(bos);
                    save(ascii(bos.toByteArray(), 40000));
                } catch (e) { }
                return r;
            };
        });
        send({ tag: 'OK' });
    } catch (e) { send({ tag: 'ERR', e: String(e).slice(0, 120) }); }
    send({ tag: 'READY' });
});
