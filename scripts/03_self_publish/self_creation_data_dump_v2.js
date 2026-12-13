// 深挖 CreationDataOld (X.0HJx) v2 —— 纯反射访问，修正 v1 的 .value 写法失败
// 从 PublishModel.$init 反射拿 LJIIIIZZ 字段实例，全字段 dump + Map/List 展开 + 子对象递归
Java.perform(function () {
    function short(s, n) {
        if (s === null || s === undefined) return "null";
        var str;
        try { str = String(s); } catch (e) { return "<unprintable>"; }
        str = str.replace(/[\r\n\t]/g, " ");
        return str.length > n ? str.slice(0, n) + "…(" + str.length + ")" : str;
    }
    function objKey(o) {
        try { if (typeof o.hashCode === "function") return "h" + o.hashCode(); } catch (e) {}
        try { return "s" + o.toString(); } catch (e) {}
        return "unknown";
    }
    var visited = [];
    var PRIM = /^(java\.lang\.(String|Integer|Long|Boolean|Float|Double|Short|Byte|Character|Number|Object)|int|long|boolean|float|double|short|byte|char|void|\[)/;

    function dumpMapList(v, tag) {
        try {
            var cn = v.getClass().getName();
            if (/Map/.test(cn)) {
                var it = v.entrySet().iterator();
                var i = 0;
                while (it.hasNext() && i < 40) {
                    var e = it.next();
                    console.log("    " + tag + " {" + short(e.getKey(), 60) + " => " + short(e.getValue(), 260) + "}");
                    i++;
                }
            } else if (/List|Collection|Set|Queue/.test(cn)) {
                var it2 = v.iterator();
                var j = 0;
                while (it2.hasNext() && j < 40) {
                    console.log("    " + tag + " [" + j + "] = " + short(it2.next(), 260));
                    j++;
                }
            }
        } catch (e) { console.log("    " + tag + " <container err " + short(e, 60) + ">"); }
    }

    function dumpAll(obj, tag, depth, maxFields, values) {
        if (!obj || depth > 2) return;
        try {
            var k = objKey(obj);
            if (visited.indexOf(k) >= 0) { console.log("  [cyclic] " + tag); return; }
            visited.push(k);
            var cls = obj.getClass();
            var fs = cls.getDeclaredFields();
            console.log("=== " + tag + " | " + cls.getName() + " | fields=" + fs.length + " ===");
            var lim = maxFields || 200;
            var objFields = [];
            for (var i = 0; i < fs.length && i < lim; i++) {
                var f = fs[i], fn = f.getName();
                try {
                    f.setAccessible(true);
                    var v = f.get(obj);
                    var ty = f.getType().getName();
                    if (values === false) {
                        console.log("  [" + i + "] " + fn + " : " + short(ty, 70));
                    } else {
                        console.log("  [" + i + "] " + fn + " : " + short(ty, 70) + " = " + short(v, 380));
                        if (v !== null && /^java\.util\./.test(ty)) dumpMapList(v, fn);
                        if (v !== null && typeof v === "object" && v.getClass && !PRIM.test(ty) && !/^java\./.test(ty)) {
                            objFields.push([fn, v]);
                        }
                    }
                } catch (e) {
                    console.log("  [" + i + "] " + fn + " : <err> " + short(e, 50));
                }
            }
            if (values !== false && depth < 2) {
                for (var q = 0; q < objFields.length && q < 12; q++) {
                    dumpAll(objFields[q][1], tag + "." + objFields[q][0], depth + 1, 80, true);
                }
            }
        } catch (e) { console.log("!!! " + tag + " fatal " + short(e, 200)); }
    }

    function extractCreationData(pm, tag) {
        try {
            var fs = pm.getClass().getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                if (fs[i].getName() === "LJIIIIZZ") {
                    fs[i].setAccessible(true);
                    var cd = fs[i].get(pm);
                    if (cd !== null && cd !== undefined) {
                        console.log("##### " + tag + " CreationDataOld CAPTURED #####");
                        dumpAll(cd, "CreationDataOld", 0, 300, true);
                    } else {
                        console.log("##### " + tag + " LJIIIIZZ=null #####");
                    }
                    return;
                }
            }
            console.log("##### " + tag + " no LJIIIIZZ field #####");
        } catch (e) { console.log("extract err " + short(e, 200)); }
    }

    // 主路径：PublishModel.$init -> 反射取 LJIIIIZZ
    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try { extractCreationData(this, "PublishModel#" + idx); } catch (e) {}
                return r;
            };
        });
        console.log("[CD2] PublishModel.$init hooked overloads=" + P.$init.overloads.length);
    } catch (e) { console.log("[CD2] PublishModel err " + short(e, 250)); }

    // 兜底路径：直接 hook CreationDataOld 类构造
    try {
        var CD = Java.use("com.ss.android.ugc.aweme.shortvideo.infini.CreationDataOld");
        var cnt = 0;
        CD.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                if (cnt < 2) {
                    cnt++;
                    console.log("##### CreationDataOld.$init#" + idx + " direct #####");
                    dumpAll(this, "CreationDataOld.direct", 0, 300, true);
                }
                return r;
            };
        });
        console.log("[CD2] CreationDataOld.$init hooked");
    } catch (e) { console.log("[CD2] CreationDataOld hook err " + short(e, 250)); }

    console.log("[CD2] installed");
});
