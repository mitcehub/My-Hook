// 枚举 alienation 相关类 + 找发布模型里的 alienation 字段（只读，不发请求）
'use strict';
Java.perform(function () {
    send({ tag: 'START' });
    var all = Java.enumerateLoadedClassesSync();
    var hits = [];
    for (var i = 0; i < all.length; i++) {
        var n = all[i];
        var ln = n.toLowerCase();
        if (ln.indexOf('alienation') >= 0 && n.indexOf('campaign') < 0 &&
            n.indexOf('digg') < 0 && n.indexOf('coin') < 0) {
            hits.push(n);
        }
    }
    send({ tag: 'CLASSES', list: hits.slice(0, 80) });

    // 尝试若干发布请求模型类，找 alienation 字段
    var cands = [
        'com.ss.ugc.aweme.CreateAwemeRequest',
        'com.ss.android.ugc.aweme.publish.model.CreateAwemeRequest',
        'com.ss.android.ugc.aweme.shortvideo.model.PublishModel',
        'com.ss.android.ugc.aweme.shortvideo.publish.PublishModel',
        'com.ss.android.ugc.aweme.shortvideo.publish.PublishTask',
        'com.ss.android.ugc.aweme.shortvideo.model.PublishConfig',
        'com.ss.ugc.aweme.PublishPlusAlienation'
    ];
    cands.forEach(function (cn) {
        try {
            var C = Java.use(cn);
            var fs = C.class.getDeclaredFields();
            var fd = [];
            for (var j = 0; j < fs.length; j++) {
                var nm = fs[j].getName();
                fd.push(nm);
                if (nm.toLowerCase().indexOf('alien') >= 0) {
                    send({ tag: 'ALIEN_FIELD', cls: cn, field: nm, type: fs[j].getType().getName() });
                }
            }
            send({ tag: 'MODEL', cls: cn, n: fd.length, fields: fd.slice(0, 120).join(',') });
        } catch (e) {
            send({ tag: 'NOPE', cls: cn });
        }
    });
    send({ tag: 'END' });
});
