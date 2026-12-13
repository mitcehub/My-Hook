// probe_aweme_type.js —— 抓作品列表/详情 API 响应里的 aweme_type（服务端结算值）
// 锚点：okhttp3.Response / retrofit2 Response 的 body 读取；这里用 ByteArrayOutputStream 拦截
// 目标：从 /aweme/v1/web/aweme/post/ 或 /aweme/v1/aweme/detail/ 响应里提取 aweme_type
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'aweme_type_probe.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 500);

    // 抓 okhttp3.ResponseBody.string() 与 bytes —— 这里用 ResponseBody 的 source/readUtf8
    var RB = Java.use('okhttp3.ResponseBody');
    var targets = ['aweme/post', 'aweme/detail', 'aweme/list', 'user/profile', 'create/aweme'];

    // 方案: hook okhttp3.ResponseBody.string() —— 很多解析路径走它
    RB.string.implementation = function () {
        var s = this.string.call(this);
        try {
            if (s && s.length > 200) {
                var hit = targets.some(function (t) { return s.indexOf(t) >= 0 || s.indexOf('aweme_type') >= 0; });
                if (hit && s.indexOf('aweme_type') >= 0) {
                    // 提取所有 aweme_type 值
                    var re = /"aweme_type":(\d+)/g, m, vals = [];
                    while ((m = re.exec(s)) !== null) { vals.push(m[1]); }
                    var re2 = /"aweme_id":"(\d+)"/g, ids = [], n = 0;
                    while ((m = re2.exec(s)) !== null && n < 8) { ids.push(m[1]); n++; }
                    log('RB.string len=' + s.length + ' aweme_type_vals=[' + vals.join(',') + '] ids=[' + ids.join(',') + ']');
                    // 存前 3 个作品的上下文片段
                    var idx = s.indexOf('"aweme_type"');
                    if (idx >= 0) log('CTX ' + s.slice(Math.max(0, idx - 120), idx + 60).replace(/\n/g, ' '));
                    flush();
                }
            }
        } catch (e) { log('ERR ' + e); flush(); }
        return s;
    };

    // 备选: hook create/aweme 响应（可能直接返回 aweme_type）
    send({ tag: 'AWTYPE_PROBE_READY' });
});
