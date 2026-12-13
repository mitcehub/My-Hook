// 找“哪个类含 PublishPlusAlienation 类型字段”，即发布请求模型
Java.perform(function () {
    var all = Java.enumerateLoadedClassesSync();
    var cands = all.filter(function (c) { return c.indexOf('com.ss.ugc.aweme') === 0; });
    send({ tag: 'SUM', ugcClasses: cands.length });
    var found = 0;
    cands.forEach(function (c) {
        try {
            var K = Java.use(c);
            var fs = K.class.getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                var tn = '';
                try { tn = fs[i].getType().getName(); } catch (e) { continue; }
                if (tn.indexOf('PublishPlusAlienation') < 0) continue;
                var sn = '';
                try {
                    var ann = fs[i].getAnnotation(Java.use('com.google.gson.annotations.SerializedName').class);
                    if (ann) { sn = ann.value(); }
                } catch (e) { }
                send({ tag: 'HOLDER', cls: c, field: fs[i].getName(), serialized: sn, type: tn });
                found++;
            }
        } catch (e) { }
    });
    send({ tag: 'DONE', found: found });
});
