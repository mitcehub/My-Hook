// 探查 TypedOutput 接口方法 + 真实 create/aweme body 类，为构造替换体做准备
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var OUT = '/data/data/com.ss.android.ugc.aweme/cache/typedout.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 600);

    try {
        var TO = Java.use('com.bytedance.retrofit2.mime.TypedOutput');
        log('=== TypedOutput methods ===');
        Java.enumerateClassLoadersSync && null;
        var ms = TO.class.getMethods();
        for (var i = 0; i < ms.length; i++) {
            try {
                var m = ms[i];
                log('TOM ' + m.getReturnType().getName() + ' ' + m.getName() + '(' +
                    m.getParameterTypes().map(function (p) { return p.getName(); }).join(',') + ')');
            } catch (e) { log('TOM_ERR ' + e); }
        }
    } catch (e) { log('NO_TO ' + e); }
    flush();
    send({ tag: 'TYPEDOUT_READY' });
});
