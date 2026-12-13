// 编辑模型层 hook：账号被禁时发布 API 不触发，改在 VideoPublishEditModel 构造/方法处提取提交前参数
Java.perform(function () {
    var KEY = /story|aigc|ttl|text|charge|declare|scene|share|music|aweme|aid|item|commerce|product|title|caption|time|daily|limit/i;

    function short(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + "..." : s; }

    function dumpFields(obj, tag) {
        if (!obj) return;
        try {
            var fs = obj.getClass().getDeclaredFields();
            console.log("=== " + tag + " fields=" + fs.length + " ===");
            var count = 0;
            for (var i = 0; i < fs.length && count < 120; i++) {
                var f = fs[i], fn = f.getName();
                if (!KEY.test(fn)) continue;
                try {
                    f.setAccessible(true);
                    var v = f.get(obj);
                    var ty = f.getType().getName();
                    console.log("  " + fn + " [" + ty + "] = " + (v === null ? "null" : short(v, 250)));
                    count++;
                } catch (e) {
                    console.log("  " + fn + " <unreadable: " + short(e, 60) + ">");
                }
            }
            console.log("=== " + tag + " dumped " + count + " key fields ===");
        } catch (e) {
            console.log(tag + " dump err " + short(e, 150));
        }
    }

    try {
        var M = Java.use("com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel");
        var ctors = M.$init.overloads;
        console.log("[MODEL] $init overloads=" + ctors.length);
        ctors.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                console.log("########## VideoPublishEditModel.$init#" + idx + " ##########");
                dumpFields(this, "ctor#" + idx);
                return r;
            };
        });
        console.log("[MODEL] $init hooked");
    } catch (e) {
        console.log("[MODEL] $init hook err " + short(e, 180));
    }

    // 兜底：hook getPublishModel / 关键 getter，命中即 dump
    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        var po = P.$init.overloads;
        console.log("[PUB] PublishModel.$init overloads=" + po.length);
        po.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                console.log("########## PublishModel.$init#" + idx + " ##########");
                dumpFields(this, "PublishModel#" + idx);
                return r;
            };
        });
        console.log("[PUB] PublishModel.$init hooked");
    } catch (e) {
        console.log("[PUB] hook err " + short(e, 150));
    }

    console.log("[MODELHOOK] installed");
});
