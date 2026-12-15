// 全字段 dump：PublishModel 构造时打印全部字段（含混淆名），定位发布数据载体
Java.perform(function () {
    function short(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + "..." : s; }

    function dumpAll(obj, tag) {
        if (!obj) return;
        try {
            var cls = obj.getClass();
            var fs = cls.getDeclaredFields();
            console.log("=== " + tag + " class=" + cls.getName() + " fields=" + fs.length + " ===");
            for (var i = 0; i < fs.length; i++) {
                var f = fs[i], fn = f.getName();
                try {
                    f.setAccessible(true);
                    var v = f.get(obj);
                    var ty = f.getType().getName();
                    console.log("  [" + i + "] " + fn + " : " + ty + " = " + (v === null ? "null" : short(v, 300)));
                } catch (e) {
                    console.log("  [" + i + "] " + fn + " : <err " + short(e, 50) + ">");
                }
            }
            console.log("=== " + tag + " done ===");
        } catch (e) { console.log(tag + " fatal " + short(e, 150)); }
    }

    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                console.log("########## PublishModel.$init#" + idx + " ##########");
                dumpAll(this, "PublishModel#" + idx);
                // 打印入参（可能含发布参数）
                for (var a = 0; a < arguments.length; a++) {
                    var arg = arguments[a];
                    console.log("  ARG[" + a + "] = " + (arg === null ? "null" : short(arg, 300)));
                }
                return r;
            };
        });
        console.log("[DUMP] PublishModel hooked");
    } catch (e) { console.log("[DUMP] PublishModel err " + short(e, 180)); }

    // VideoPublishEditModel：hook 所有能 hook 的方法，命中就 dump this
    try {
        var M = Java.use("com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel");
        var hooked = 0;
        var watch = /getPublish|getAweme|buildData|convert|toPublish|create|LIZ|getStory|getAigc|getText/i;
        var ms = M.class.getDeclaredMethods();
        for (var i = 0; i < ms.length && hooked < 8; i++) {
            var mn = ms[i].getName();
            if (!watch.test(mn)) continue;
            try {
                var nm = mn;
                if (M[nm] && M[nm].overloads) {
                    M[nm].overloads.forEach(function (ov) {
                        try {
                            ov.implementation = function () {
                                var r = ov.apply(this, arguments);
                                if (hooked <= 2) dumpAll(this, "VPM." + nm);
                                return r;
                            };
                        } catch (e) {}
                    });
                    hooked++;
                }
            } catch (e) {}
        }
        console.log("[DUMP] VideoPublishEditModel methods hooked=" + hooked);
    } catch (e) { console.log("[DUMP] VPM err " + short(e, 180)); }

    console.log("[DUMPALL] installed");
});
