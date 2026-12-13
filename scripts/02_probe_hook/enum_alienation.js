// 枚举异化发布/作品交换/转发相关模型，打印字段名与 Gson 序列化名
Java.perform(function () {
    var RE = /Alienation|AwemeExchange|StoryExchange|SharePost|ShareInfo|PublishPlus/i;
    var all = Java.enumerateLoadedClassesSync();
    var hits = all.filter(function (c) { return RE.test(c); });
    send({ tag: 'SUM', loaded: all.length, hits: hits.length });
    hits.forEach(function (c) {
        try {
            var K = Java.use(c);
            var flds = K.class.getDeclaredFields();
            var out = [];
            for (var i = 0; i < flds.length && out.length < 60; i++) {
                var f = flds[i];
                var sn = '';
                try {
                    var ann = f.getAnnotation(Java.use('com.google.gson.annotations.SerializedName').class);
                    if (ann) { sn = ann.value(); }
                } catch (e) { }
                out.push(f.getName() + (sn ? '(' + sn + ')' : ''));
            }
            send({ tag: 'CLS', name: c, n: flds.length, fields: out });
        } catch (e) {
            send({ tag: 'ERR', name: c, err: String(e).slice(0, 80) });
        }
    });
});
