// probe_aweme_object.js —— 直接读 Aweme 对象的 awemeType 字段（渲染必经，绕开缓存）
// 思路：hook 作品列表/详情 Adapter 的 onBindViewHolder，反射遍历 Aweme 对象找 awemeType 字段值
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'aweme_object.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 400);

    // 1) 探查 Aweme 类的字段与方法名
    try {
        var Aweme = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme');
        var cls = Aweme.class;
        var fields = cls.getDeclaredFields();
        var fNames = [];
        for (var i = 0; i < fields.length; i++) {
            var nm = fields[i].getName();
            if (nm.toLowerCase().indexOf('awemetype') >= 0 || nm.toLowerCase().indexOf('type') >= 0) fNames.push(nm);
        }
        log('FIELDS type-related: ' + fNames.join(','));
        var methods = cls.getDeclaredMethods();
        var mNames = [];
        for (var j = 0; j < methods.length; j++) {
            var mn = methods[j].getName();
            if (mn.toLowerCase().indexOf('awemetype') >= 0) mNames.push(mn);
        }
        log('METHODS awemeType-related: ' + mNames.join(','));
        flush();
    } catch (e) { log('CLASS_ERR ' + e); flush(); }

    // 2) hook getAwemeType (若存在)，记录所有调用返回值 + 关联 awemeId
    try {
        var Aweme2 = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme');
        if (Aweme2.getAwemeType) {
            Aweme2.getAwemeType.implementation = function () {
                var t = this.getAwemeType.call(this);
                try {
                    var aid = '';
                    try { aid = String(this.getAid()); } catch (e) { }
                    log('getAwemeType=' + t + ' aid=' + aid);
                    flush();
                } catch (e) { }
                return t;
            };
            log('HOOK getAwemeType OK'); flush();
        } else {
            log('NO getAwemeType method'); flush();
        }
    } catch (e) { log('HOOK_ERR ' + e); flush(); }

    // 3) hook 字段读取: 反射扫描所有 Aweme 实例的 awemeType 字段（通过 getAwemeType 已覆盖大部分）
    send({ tag: 'AWM_OBJ_READY' });
});
