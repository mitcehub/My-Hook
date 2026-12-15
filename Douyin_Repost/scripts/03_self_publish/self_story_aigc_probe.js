// 定点深挖 V300 篡改落点：quickStoryModel(X.0GyU) / shootModel / recordPropModel / passThroughData
// 用 Java.choose 从堆上取 CreationDataOld 实例，不走 UI 流程
Java.perform(function () {
    function short(s, n) {
        if (s === null || s === undefined) return "null";
        var str;
        try { str = String(s); } catch (e) { return "<unprintable>"; }
        str = str.replace(/[\r\n\t]/g, " ");
        return str.length > n ? str.slice(0, n) + "…(" + str.length + ")" : str;
    }
    var visited = [];
    function objKey(o) {
        try { if (typeof o.hashCode === "function") return "h" + o.hashCode(); } catch (e) {}
        try { return "s" + o.toString(); } catch (e) {}
        return "unknown";
    }
    var PRIM = /^(java\.lang\.(String|Integer|Long|Boolean|Float|Double|Short|Byte|Character|Number|Object)|int|long|boolean|float|double|short|byte|char|void|\[)/;

    function fieldsOf(obj, tag, maxDepth, maxFields) {
        if (!obj || maxDepth < 0) return;
        try {
            var k = objKey(obj);
            if (visited.indexOf(k) >= 0) return;
            visited.push(k);
            var cls = obj.getClass();
            var fs = cls.getDeclaredFields();
            console.log("=== " + tag + " | " + cls.getName() + " | fields=" + fs.length + " ===");
            var subs = [];
            for (var i = 0; i < fs.length && i < (maxFields || 200); i++) {
                var f = fs[i], fn = f.getName();
                try {
                    f.setAccessible(true);
                    var v = f.get(obj);
                    var ty = f.getType().getName();
                    console.log("  [" + i + "] " + fn + " : " + short(ty, 50) + " = " + short(v, 300));
                    if (v !== null && typeof v === "object" && v.getClass && !PRIM.test(ty)) {
                        subs.push([fn, v]);
                    }
                } catch (e) {}
            }
            if (maxDepth > 0) {
                for (var s = 0; s < subs.length && s < 10; s++) {
                    fieldsOf(subs[s][1], tag + "." + subs[s][0], maxDepth - 1, 60);
                }
            }
        } catch (e) { console.log("ERR " + tag + " " + short(e, 100)); }
    }

    // 1) 打印 X.0GyU (quickStoryModel) 的类结构（含方法）
    try {
        var G = Java.use("X.0GyU");
        var gm = G.class.getDeclaredMethods();
        console.log("### X.0GyU methods=" + gm.length + " ###");
        for (var i = 0; i < gm.length; i++) {
            console.log("  M " + gm[i].getName() + " (" + gm[i].getParameterTypes().length + " args)");
        }
        var gf = G.class.getDeclaredFields();
        console.log("### X.0GyU static fields=" + gf.length + " ###");
        for (var j = 0; j < gf.length; j++) {
            console.log("  F " + gf[j].getName() + " : " + short(gf[j].getType().getName(), 50));
        }
    } catch (e) { console.log("X.0GyU class err " + short(e, 150)); }

    // 2) 从堆上取 CreationDataOld 实例，定点 dump 核心子对象
    var found = 0;
    Java.choose("com.ss.android.ugc.aweme.shortvideo.infini.CreationDataOld", {
        onMatch: function (inst) {
            if (found >= 2) return;
            found++;
            console.log("########## CreationDataOld instance #" + found + " ##########");
            var targets = ["quickStoryModel", "shootModel", "recordPropModel", "passThroughData", "originTextModel", "todoData", "safeData", "uiConfigData"];
            var fs = inst.getClass().getDeclaredFields();
            for (var t = 0; t < targets.length; t++) {
                for (var i = 0; i < fs.length; i++) {
                    if (fs[i].getName() !== targets[t]) continue;
                    try {
                        fs[i].setAccessible(true);
                        var v = fs[i].get(inst);
                        if (v !== null && v !== undefined) {
                            fieldsOf(v, "CD." + targets[t], 2, 120);
                        } else {
                            console.log("--- CD." + targets[t] + " = null ---");
                        }
                    } catch (e) { console.log("target err " + targets[t] + " " + short(e, 80)); }
                    break;
                }
            }
        },
        onComplete: function () {
            console.log("##### Java.choose complete found=" + found + " #####");
        }
    });

    console.log("[SPROBE] installed");
});
