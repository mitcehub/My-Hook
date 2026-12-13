// 枚举运行时已加载类里与 VideoLabel 相关的模型，打印字段名与 Gson 序列化名
Java.perform(function () {
    var all = Java.enumerateLoadedClassesSync();
    var hits = all.filter(function (c) { return /VideoLabel|videoLabel/i.test(c); });
    send({ tag: 'SUM', loaded: all.length, hits: hits.length });
    hits.forEach(function (c) {
        try {
            var K = Java.use(c);
            var flds = K.class.getDeclaredFields();
            var out = [];
            for (var i = 0; i < flds.length; i++) {
                var f = flds[i];
                var sn = '';
                try {
                    var ann = f.getAnnotation(Java.use('com.google.gson.annotations.SerializedName').class);
                    if (ann) { sn = ann.value(); }
                } catch (e) { }
                out.push(f.getName() + (sn ? '(' + sn + ')' : ''));
            }
            send({ tag: 'CLS', name: c, fields: out });
        } catch (e) {
            send({ tag: 'ERR', name: c, err: String(e) });
        }
    });
});
