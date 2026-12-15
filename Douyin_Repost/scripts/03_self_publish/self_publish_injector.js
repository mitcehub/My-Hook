// 自研参数注入模块：hook X.0HTf 发布参数入口（提交前构造阶段）
// 原理：账号被限制发布不影响"提交前参数构造"，LinkedHashMap 在此阶段完整可见
// 首轮只读：dump 参数 Map，验证捕获能力；INJECT=true 后写入 V300 硬编码值
Java.perform(function () {
    var INJECT = false; // 首轮只读，确认字段后再开

    var KEY_FIELDS = /story_ttl|is_story|aigc|text_info|user_declare_info|common_info|charge_info|scene|share_info|aweme|aid|item_title|caption|declare|ttl|commerce|product/i;

    function shorten(s, n) {
        s = String(s);
        return s.length > n ? s.slice(0, n) + "..." : s;
    }

    function dumpMap(map, tag) {
        if (map === null || map === undefined) { console.log(tag + " map=null"); return; }
        try {
            var size = -1;
            try { size = map.size(); } catch (e) {}
            var cname = "<unknown>";
            try { cname = map.getClass().getName(); } catch (e) {}
            console.log(tag + " === map size=" + size + " class=" + cname + " ===");
            var it = map.entrySet().iterator();
            var count = 0;
            while (it.hasNext() && count < 400) {
                var e = it.next();
                var k = shorten(e.getKey(), 120);
                var v = e.getValue();
                var vs = v === null ? "null" : shorten(v, 500);
                if (KEY_FIELDS.test(k)) console.log(tag + "  [KEY] " + k + " = " + vs);
                else console.log(tag + "  " + k + " = " + shorten(vs, 150));
                count++;
            }
            console.log(tag + " dumped " + count + " entries");
        } catch (e) {
            console.log(tag + " dump err: " + shorten(e, 200));
        }
    }

    function injectFields(map, tag) {
        var vals = {
            "story_ttl": "0",
            "is_story": "0",
            "aigc": "{}",
            "user_declare_info": "{}",
            "scene": "7"
        };
        Object.keys(vals).forEach(function (k) {
            try {
                map.put(k, vals[k]);
                console.log(tag + "  [INJECTED] " + k + "=" + vals[k]);
            } catch (e) {
                console.log(tag + "  [INJECT FAIL] " + k + " " + shorten(e, 100));
            }
        });
    }

    function scanArgs(tag, args) {
        for (var i = 0; i < args.length; i++) {
            var a = args[i];
            var isMap = false;
            if (a !== null && a !== undefined && a.getClass) {
                try { isMap = /Map|HashMap/i.test(a.getClass().getName()); } catch (e) {}
            }
            if (isMap) {
                dumpMap(a, tag + " arg[" + i + "]");
                if (INJECT) injectFields(a, tag + " arg[" + i + "]");
            } else {
                console.log(tag + " arg[" + i + "] = " + shorten(a, 200));
            }
        }
    }

    function hookAll(cls, name, tag) {
        try {
            var m = cls[name];
            if (!m || !m.overloads) { console.log(tag + " no overloads"); return; }
            var n = m.overloads.length;
            m.overloads.forEach(function (ov, idx) {
                ov.implementation = function () {
                    console.log("===== " + tag + "#" + idx + " HIT =====");
                    scanArgs(tag + "#" + idx, arguments);
                    return ov.apply(this, arguments);
                };
            });
            console.log("[OK] " + tag + " hooked overloads=" + n);
        } catch (e) {
            console.log("[ERR] " + tag + " hook err: " + shorten(e, 180));
        }
    }

    try {
        var HTF = Java.use("X.0HTf");
        console.log("[OK] X.0HTf use success");
        hookAll(HTF, "LIZ", "X.0HTf.LIZ");
        hookAll(HTF, "LIZIZ", "X.0HTf.LIZIZ");
        hookAll(HTF, "LIZJ", "X.0HTf.LIZJ");
        hookAll(HTF, "LIZLLL", "X.0HTf.LIZLLL");
    } catch (e) {
        console.log("[ERR] X.0HTf use err: " + shorten(e, 200));
    }

    console.log("[INJECTOR] installed INJECT=" + INJECT);
});
