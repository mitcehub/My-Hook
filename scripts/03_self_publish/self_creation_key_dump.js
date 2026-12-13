// 精准深挖：递归 CreationDataOld 整棵对象树，只打印命中 V300 篡改关键词的字段
// 关键词覆盖 story/aigc/text/scene/charge/declare/ttl/publish/product 等
Java.perform(function () {
    // V300 硬编码篡改族关键词
    var KEY = /story|aigc|ttl|text|charge|declare|scene|share|daily|limit|quick|edit|publish|product|commerce|goods|extra|misc|anchor|create|creation|param|config|flag|mode|sync|ttl|isstory|retention|private|permission|duet|download/i;
    // 值命中关键词（用于对象名不含关键词但值里含的情况）
    var VKEY = /story|aigc|ttl|charge_info|declare|scene|text_info|"scene"|daily/i;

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
    var MAXDEPTH = 5;
    var hits = 0;

    function walk(obj, path, depth) {
        if (!obj || depth > MAXDEPTH || hits > 400) return;
        try {
            var k = objKey(obj);
            if (visited.indexOf(k) >= 0) return;
            visited.push(k);
            var cls = obj.getClass();
            var cn = cls.getName();
            var fs = cls.getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                var f = fs[i], fn = f.getName();
                var nameHit = KEY.test(fn);
                var v = null, ty = "", vs = "";
                try {
                    f.setAccessible(true);
                    v = f.get(obj);
                    ty = f.getType().getName();
                    vs = v === null ? "null" : short(v, 220);
                } catch (e) { continue; }
                var valHit = VKEY.test(vs);
                if (nameHit || valHit) {
                    hits++;
                    console.log("HIT[" + hits + "] " + path + "." + fn + " : " + short(ty, 55) + " = " + vs);
                }
                // 递归进对象子字段（含 java.util 容器里的对象）
                if (v !== null && typeof v === "object" && v.getClass && depth < MAXDEPTH) {
                    if (!PRIM.test(ty)) {
                        walk(v, path + "." + fn, depth + 1);
                    }
                }
            }
        } catch (e) { console.log("WALKERR " + path + " " + short(e, 100)); }
    }

    function extract(pm, tag) {
        try {
            var fs = pm.getClass().getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                if (fs[i].getName() === "LJIIIIZZ") {
                    fs[i].setAccessible(true);
                    var cd = fs[i].get(pm);
                    if (cd) {
                        console.log("##### " + tag + " START ROOT WALK #####");
                        walk(cd, "CD", 0);
                        console.log("##### " + tag + " END hits=" + hits + " #####");
                    }
                    return;
                }
            }
        } catch (e) { console.log("extract err " + short(e, 120)); }
    }

    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                if (idx === 0) { try { extract(this, "PM#" + idx); } catch (e) {} }
                return r;
            };
        });
        console.log("[KEY] PublishModel hooked");
    } catch (e) { console.log("[KEY] PM err " + short(e, 150)); }

    try {
        var CD = Java.use("com.ss.android.ugc.aweme.shortvideo.infini.CreationDataOld");
        var n = 0;
        CD.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                if (n < 1) {
                    n++;
                    console.log("##### CD.$init START #####");
                    walk(this, "CD", 0);
                    console.log("##### CD.$init END hits=" + hits + " #####");
                }
                return r;
            };
        });
        console.log("[KEY] CreationDataOld hooked");
    } catch (e) { console.log("[KEY] CD err " + short(e, 150)); }

    console.log("[KEYDUMP] installed");
});
