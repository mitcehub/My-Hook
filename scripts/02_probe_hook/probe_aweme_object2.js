// probe_aweme_object2.js —— hook Aweme.setAwemeType (服务端解析写入时捕获) + getAwemeType
// 记录 aid + awemeType 配对，识别刚发布作品（share_from=7714580247751970057 的转发作品）
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'aweme_object2.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 350);
    var seen = {};
    function rec(tag, aid, type) {
        var k = aid + '|' + type;
        if (seen[k]) return;
        seen[k] = 1;
        log(tag + ' aid=' + aid + ' awemeType=' + type);
        flush();
    }
    function aidOf(obj) {
        try { return String(obj.getAid()); } catch (e) { return '?'; }
    }

    try {
        var Aweme = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme');
        Aweme.setAwemeType.implementation = function (t) {
            try { rec('SET', aidOf(this), String(t)); } catch (e) { }
            return this.setAwemeType.call(this, t);
        };
        Aweme.getAwemeType.implementation = function () {
            var t = this.getAwemeType.call(this);
            try { rec('GET', aidOf(this), String(t)); } catch (e) { }
            return t;
        };
        log('HOOKS set/get OK'); flush();
    } catch (e) { log('HOOK_ERR ' + e); flush(); }

    send({ tag: 'AWM_OBJ2_READY' });
});
