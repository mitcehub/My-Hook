// 深挖 CreationDataOld (X.0HJx)：V300 篡改参数的真实载体
// 从 PublishModel.LJIIIIZZ 拿到实例，递归 dump 其内部所有字段
Java.perform(function () {
    function short(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + "..." : s; }

    var KEY = /story|aigc|ttl|text|charge|declare|scene|share|music|aweme|aid|item|commerce|product|title|caption|time|daily|limit|edit|publish|scene|flag|mode|type|id/i;

    function dumpObj(obj, tag, depth) {
        if (!obj || depth > 2) return;
        try {
            var cls = obj.getClass();
            var cname = cls.getName();
            var fs = cls.getDeclaredFields();
            console.log("--- " + tag + " " + cname + " fields=" + fs.length + " ---");
            var n = 0;
            for (var i = 0; i < fs.length && n < 200; i++) {
                var f = fs[i], fn = f.getName();
                if (!KEY.test(fn)) continue;
                try {
                    f.setAccessible(true);
                    var v = f.get(obj);
                    var ty = f.getType().getName();
                    var vs = v === null ? "null" : short(v, 200);
                    console.log("  " + fn + " [" + short(ty, 60) + "] = " + vs);
                    n++;
                } catch (e) {}
            }
            console.log("--- " + tag + " dumped " + n + " ---");
        } catch (e) { console.log(tag + " err " + short(e, 120)); }
    }

    // 从 PublishModel.$init 拿到 CreationDataOld 实例并深挖
    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try {
                    var cd = this.LJIIIIZZ.value; // CreationDataOld
                    if (cd !== null && cd !== undefined) {
                        console.log("########## CreationDataOld captured ##########");
                        dumpObj(cd, "CreationDataOld", 0);
                        // 再挖它的关键子对象
                        try {
                            var cfs = cd.getClass().getDeclaredFields();
                            for (var i = 0; i < cfs.length; i++) {
                                var f = cfs[i];
                                if (!/story|aigc|text|publish|edit|creation|model|info|config/i.test(f.getName())) continue;
                                f.setAccessible(true);
                                var sub = f.get(cd);
                                if (sub !== null && typeof sub === "object" && sub.getClass) {
                                    dumpObj(sub, "sub." + f.getName(), 1);
                                }
                            }
                        } catch (e) {}
                    }
                } catch (e) { console.log("capture err " + short(e, 150)); }
                return r;
            };
        });
        console.log("[CD] PublishModel hook installed");
    } catch (e) { console.log("[CD] hook err " + short(e, 180)); }

    console.log("[CDDUMP] installed");
});
