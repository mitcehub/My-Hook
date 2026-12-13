// probe_aweme_type2.js —— 底层锚点: okio.Buffer.readUtf8 / readByteArray
// 抖音 Gson 解析走 okio，这里拦截所有 Buffer 读取，过滤含 aweme_type 的 JSON
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'aweme_type_probe2.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 400);
    var seen = {};

    function scan(text, tag) {
        try {
            if (!text || text.length < 100) return;
            if (text.indexOf('aweme_type') < 0) return;
            // 提取 aweme_type 与 aweme_id 配对
            var re = /"aweme_type"[: ]+(\d+)/g, m, vals = [];
            while ((m = re.exec(text)) !== null) { vals.push(m[1]); if (vals.length > 30) break; }
            var key = tag + '_' + vals.join(',');
            if (seen[key]) return;
            seen[key] = 1;
            log(tag + ' len=' + text.length + ' aweme_types=[' + vals.join(',') + ']');
            var idx = text.indexOf('"aweme_type"');
            if (idx >= 0) log('CTX ' + text.slice(Math.max(0, idx - 150), idx + 80).replace(/\\n/g, ' '));
            flush();
        } catch (e) { log('SCAN_ERR ' + e); flush(); }
    }

    try {
        var Buf = Java.use('okio.Buffer');
        Buf.readUtf8.overloads.forEach(function (ov) {
            ov.implementation = function () {
                var s = ov.apply(this, arguments);
                try { scan(s, 'readUtf8'); } catch (e) { }
                return s;
            };
        });
        Buf.readByteArray.overloads.forEach(function (ov) {
            ov.implementation = function () {
                var b = ov.apply(this, arguments);
                try { if (b) scan(JStr.$new(b, 'UTF-8').toString(), 'readByteArray'); } catch (e) { }
                return b;
            };
        });
        log('HOOKS_SET okio.Buffer.readUtf8/readByteArray'); flush();
    } catch (e) { log('HOOK_SET_ERR ' + e); flush(); }

    send({ tag: 'AWTYPE2_READY' });
});
