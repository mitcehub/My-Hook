// probe_aweme_type3.js —— 锚点: com.google.gson.Gson.fromJson (String / Reader)
// 拿到完整响应 JSON, 过滤 aweme_type
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'aweme_type_probe3.log';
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
            if (!text || text.length < 80 || text.indexOf('aweme_type') < 0) return;
            var re = /"aweme_type"[: ]+(\d+)/g, m, vals = [];
            while ((m = re.exec(text)) !== null) { vals.push(m[1]); if (vals.length > 40) break; }
            var key = vals.join(',');
            if (seen[key]) return;
            seen[key] = 1;
            log(tag + ' len=' + text.length + ' aweme_types=[' + vals.join(',') + '] count=' + vals.length);
            var idx = text.indexOf('"aweme_type"');
            log('CTX ' + text.slice(Math.max(0, idx - 160), idx + 90).replace(/\n/g, ' '));
            flush();
        } catch (e) { log('SCAN_ERR ' + e); flush(); }
    }

    try {
        var Gson = Java.use('com.google.gson.Gson');
        // fromJson(String, ...) —— 对所有 overload hook, 首参为 String 才 scan
        var gsonHooked = 0;
        Gson.fromJson.overloads.forEach(function (ov) {
            ov.implementation = function () {
                try {
                    var a0 = arguments[0];
                    if (typeof a0 === 'string') scan(a0, 'gson.String');
                } catch (e) { }
                return ov.apply(this, arguments);
            };
            gsonHooked++;
        });
        log('GSON fromJson hooks set n=' + gsonHooked); flush();
    } catch (e) { log('GSON_ERR ' + e); flush(); }

    // 备选: okhttp3.ResponseBody.string() / bytes()
    try {
        var RB = Java.use('okhttp3.ResponseBody');
        RB.string.implementation = function () {
            var s = this.string.call(this);
            try { scan(s, 'rb.string'); } catch (e) { }
            return s;
        };
        RB.bytes.implementation = function () {
            var b = this.bytes.call(this);
            try { if (b) scan(JStr.$new(b, 'UTF-8').toString(), 'rb.bytes'); } catch (e) { }
            return b;
        };
        log('RB hooks set'); flush();
    } catch (e) { log('RB_ERR ' + e); flush(); }

    send({ tag: 'AWTYPE3_READY' });
});
