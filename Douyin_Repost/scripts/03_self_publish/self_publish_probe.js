// 自研发布参数探针：不依赖 UI / 编辑页 / 账号 / 真实发布
// 直接反射发布参数模型，dump 字段与方法签名，并验证关键字段可写
Java.perform(function () {
    function t(o) {
        if (o === null || o === undefined) return "null";
        try { var s = String(o); return s.length > 160 ? s.slice(0, 160) + "..." : s; }
        catch (e) { return "<obj>"; }
    }
    var KEY = /story|aigc|text|charge|declare|ttl|scene|share|product|commerce|title|caption|music|aweme|aid|item|permission|duet|success|result|publish/i;

    var targets = [
        "com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel",
        "com.ss.android.ugc.aweme.shortvideo.publish.PublishModel",
        "com.ss.android.ugc.aweme.shortvideo.callback.ShortVideoPublishCallback",
        "com.ss.android.ugc.aweme.familiar.api.IDuetAndDownloadPermissionApi",
        "com.ss.android.ugc.aweme.shortvideo.publish.EndResult$Success"
    ];

    console.log("[PROBE] === 反射字段/方法扫描 ===");
    targets.forEach(function (name) {
        try {
            var C = Java.use(name);
            var cls = C.class;
            var fs = cls.getDeclaredFields();
            console.log("[FOUND] " + name + " fields=" + fs.length);
            for (var i = 0; i < fs.length; i++) {
                var f = fs[i]; var fn = f.getName();
                if (KEY.test(fn)) {
                    var ty = "<unknown>";
                    try { ty = f.getType().getName(); } catch (e) {}
                    console.log("  FIELD " + fn + " : " + ty);
                }
            }
            var ms = cls.getDeclaredMethods();
            var rl = [];
            for (var j = 0; j < ms.length; j++) {
                var mn = ms[j].getName();
                if (KEY.test(mn)) rl.push(mn + "(" + ms[j].getParameterTypes().length + ")");
            }
            if (rl.length) console.log("  METHODS " + rl.slice(0, 50).join(", "));
        } catch (e) {
            console.log("[MISS] " + name + " : " + t(e));
        }
    });

    console.log("[PROBE] === 主动实例化 + 关键字段可写性验证 ===");
    try {
        var M = Java.use("com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel");
        var inst = null;
        var ctors = M.class.getDeclaredConstructors();
        console.log("[NEW] constructors=" + ctors.length);
        // 优先无参构造
        for (var c = 0; c < ctors.length && inst === null; c++) {
            if (ctors[c].getParameterTypes().length === 0) {
                try { inst = M.$new(); console.log("[NEW] created via no-arg ctor"); }
                catch (e) { console.log("[NEW] no-arg fail: " + t(e)); }
            }
        }
        if (inst === null) {
            // 退而求其次：用第一个构造，参数填 null/0/false
            try {
                var first = ctors[0];
                var pts = first.getParameterTypes();
                var args = [];
                for (var k = 0; k < pts.length; k++) {
                    var pn = pts[k].getName();
                    if (pn === "int" || pn === "long" || pn === "float" || pn === "double") args.push(0);
                    else if (pn === "boolean") args.push(false);
                    else args.push(null);
                }
                inst = M.$new.apply(M, args);
                console.log("[NEW] created via ctor#0 with " + args.length + " args");
            } catch (e) { console.log("[NEW] ctor#0 fail: " + t(e)); }
        }

        if (inst !== null) {
            var fs = M.class.getDeclaredFields();
            var tested = 0, ok = 0;
            for (var i = 0; i < fs.length; i++) {
                var f = fs[i], fn = f.getName();
                if (/aigc|story|ttl|scene|charge|declare|text_info|common_info/i.test(fn)) {
                    tested++;
                    try {
                        f.setAccessible(true);
                        var ty = f.getType().getName();
                        var val;
                        if (ty === "int" || ty === "long") val = 0;
                        else if (ty === "boolean") val = false;
                        else if (ty === "java.lang.String") val = "{}";
                        else val = null;
                        f.set(inst, val);
                        console.log("  SET " + fn + " (" + ty + ") OK -> " + t(f.get(inst)));
                        ok++;
                    } catch (e) {
                        console.log("  SET " + fn + " FAIL " + t(e).slice(0, 70));
                    }
                }
            }
            console.log("[WRITE] tested=" + tested + " ok=" + ok);
        } else {
            console.log("[WRITE] no instance, skip write test");
        }
    } catch (e) {
        console.log("[NEW] fatal: " + t(e));
    }

    console.log("[PROBE] === 发布请求 Map 构造入口探测 ===");
    var mapTargets = [
        "com.ss.android.ugc.aweme.shortvideo.network.factory.CreativeNetworkFactory",
        "com.ss.android.ugc.aweme.services.video.IAVPublishService",
        "X.0HTf"
    ];
    mapTargets.forEach(function (name) {
        try {
            var C = Java.use(name);
            var ms = C.class.getDeclaredMethods();
            var rl = [];
            for (var i = 0; i < ms.length; i++) {
                var mn = ms[i].getName();
                if (/edit|publish|aweme|put|map|param|liz/i.test(mn)) {
                    var ps = [];
                    var pts = ms[i].getParameterTypes();
                    for (var k = 0; k < pts.length; k++) ps.push(pts[k].getSimpleName());
                    rl.push(mn + "(" + ps.join(",") + ")");
                }
            }
            console.log("[MAP] " + name + " relevant=" + rl.length);
            console.log("      " + rl.slice(0, 25).join("\n      "));
        } catch (e) {
            console.log("[MAP] " + name + " MISS " + t(e).slice(0, 70));
        }
    });

    console.log("[PROBE] done");
});
