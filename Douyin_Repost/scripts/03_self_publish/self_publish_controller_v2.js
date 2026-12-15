// 自研发布控制模块 V2（hook 精确回调签名，只读观测，不真实发布）
// 锚点来自 V2 反射实测：ShortVideoPublishCallback.oc(EndResult,PublishModel) = D22 发布完成回调
Java.perform(function () {
    console.log("[PUB2] controller v2 start");

    function safeObj(o) {
        if (o === null || o === undefined) return "<null>";
        try {
            var s = String(o);
            return s.length > 200 ? s.slice(0, 200) + "..." : s;
        } catch (e) { return "<obj>"; }
    }

    // 1) hook oc(EndResult, PublishModel) —— D22 发布完成回调
    try {
        var CB = Java.use("com.ss.android.ugc.aweme.shortvideo.callback.ShortVideoPublishCallback");
        CB.oc.overloads.forEach(function (ov) {
            ov.implementation = function (endResult, publishModel) {
                console.log("[PUB2] === oc() 发布完成回调触发 ===");
                console.log("[PUB2] endResult=" + safeObj(endResult));
                console.log("[PUB2] publishModel=" + safeObj(publishModel));
                // 若为 Success，取 LIZ 字段（响应对象，含 aid）
                try {
                    var cls = endResult.getClass().getName();
                    console.log("[PUB2] endResult class=" + cls);
                    if (cls.indexOf("Success") >= 0) {
                        var f = endResult.getClass().getDeclaredField("LIZ");
                        f.setAccessible(true);
                        var resp = f.get(endResult);
                        console.log("[PUB2] SUCCESS! resp(LIZ)=" + safeObj(resp));
                        // dump 响应对象字段找 aid
                        try {
                            var rfs = resp.getClass().getDeclaredFields();
                            for (var i = 0; i < rfs.length && i < 30; i++) {
                                rfs[i].setAccessible(true);
                                var vv = rfs[i].get(resp);
                                console.log("[PUB2]   resp." + rfs[i].getName() + " = " + safeObj(vv));
                            }
                        } catch (e) {}
                    }
                } catch (e) { console.log("[PUB2] success parse err " + String(e).slice(0, 80)); }
                return ov.call(this, endResult, publishModel);
            };
        });
        console.log("[PUB2] oc hooked");
    } catch (e) { console.log("[PUB2] oc hook err " + String(e).slice(0, 80)); }

    // 2) hook LIZ(VideoPublishEditModel, Function1) —— 发布编辑模型回调
    try {
        var CB2 = Java.use("com.ss.android.ugc.aweme.shortvideo.callback.ShortVideoPublishCallback");
        CB2.LIZ.overloads.forEach(function (ov) {
            ov.implementation = function (model, fn) {
                console.log("[PUB2] === LIZ() 发布编辑回调 ===");
                // dump model 的发布参数字段
                try {
                    var fs = model.getClass().getDeclaredFields();
                    for (var i = 0; i < fs.length && i < 80; i++) {
                        var nm = fs[i].getName();
                        if (/story|aigc|text|charge|declare|ttl|share|product|commerce|title|caption|music/i.test(nm)) {
                            fs[i].setAccessible(true);
                            console.log("[PUB2]   model." + nm + " = " + safeObj(fs[i].get(model)));
                        }
                    }
                } catch (e) {}
                return ov.call(this, model, fn);
            };
        });
        console.log("[PUB2] LIZ hooked");
    } catch (e) { console.log("[PUB2] LIZ hook err " + String(e).slice(0, 80)); }

    // 3) hook jq(int, PublishModel) —— 发布状态回调
    try {
        var CB3 = Java.use("com.ss.android.ugc.aweme.shortvideo.callback.ShortVideoPublishCallback");
        CB3.jq.overloads.forEach(function (ov) {
            ov.implementation = function (code, model) {
                console.log("[PUB2] jq(code=" + code + ", model=" + safeObj(model) + ")");
                return ov.call(this, code, model);
            };
        });
        console.log("[PUB2] jq hooked");
    } catch (e) {}

    console.log("[PUB2] controller v2 installed");
});
