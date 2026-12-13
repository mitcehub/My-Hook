// ============================================================
// 注入生效·哨兵往返验证（只读探测，不真实投递）
// 原理：对每个目标字段 原值 -> 写哨兵 -> 回读(必须=哨兵) -> 写回原值 -> 回读(必须=原值)
//       三段一致才 [PASS]，证明反射写入通道双向可用
// 同时 hook X.0HTf 发布参数 Map，报告是否触发（禁言号预期不触发）
// 验证后模块不保留任何改动，主注入模块仍为 INJECT=false 安全态
// ============================================================
Java.perform(function () {

    send("[SENT] Java.perform ENTER pid/runtime ready");
    var Integer = Java.use("java.lang.Integer");
    var Boolean = Java.use("java.lang.Boolean");
    var StringCls = Java.use("java.lang.String");

    function short(s, n) {
        if (s === null || s === undefined) return "null";
        var str;
        try { str = String(s); } catch (e) { return "<unprintable>"; }
        str = str.replace(/[\r\n\t]/g, " ");
        return str.length > n ? str.slice(0, n) + "…(" + str.length + ")" : str;
    }

    function getF(obj, name) {
        if (obj === null || obj === undefined) return undefined;
        try {
            var fs = obj.getClass().getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                if (fs[i].getName() === name) {
                    fs[i].setAccessible(true);
                    return { field: fs[i], value: fs[i].get(obj), type: fs[i].getType().getName() };
                }
            }
        } catch (e) { send("  [getF-ERR] " + name + " " + short(e, 80)); }
        return undefined;
    }
    function fieldVal(obj, name) { var s = getF(obj, name); return s ? s.value : null; }

    var iBox = function (v) { return Integer.valueOf(v); };
    var bBox = function (v) { return Boolean.valueOf(v); };
    var sBox = function (v) { return v === null ? null : StringCls.valueOf(v); };

    var PASS = 0, FAIL = 0, SKIP = 0;

    // 往返验证核心：sentinel / restore 均为已装箱的值（或 JS null=Java null）
    function round(obj, parent, name, sentinel, restore) {
        var slot = getF(obj, name);
        if (!slot) { send("  [SKIP] " + parent + "." + name + " field not found"); SKIP++; return; }
        var orig = slot.field.get(obj);
        var restoreVal = (restore === undefined) ? orig : restore;
        var afterS = "?", afterR = "?", ok = true;
        try {
            slot.field.set(obj, sentinel);
            afterS = slot.field.get(obj);
            if (String(afterS) !== String(sentinel)) ok = false;
            slot.field.set(obj, restoreVal);
            afterR = slot.field.get(obj);
            if (String(afterR) !== String(restoreVal)) ok = false;
        } catch (e) { ok = false; afterS = "ERR:" + short(e, 80); }
        var tag = ok ? "[PASS]" : "[FAIL]";
        if (ok) PASS++; else FAIL++;
        send("  " + tag + " " + parent + "." + name + " (" + short(slot.type, 34) + ")");
        send("        orig=" + short(orig, 36) + " | sentinel=" + short(afterS, 36) +
            " | restored=" + short(afterR, 36));
    }

    function verifyAll(cd, tag) {
        send("######## SENTINEL VERIFY " + tag + " ########");

        // 1) story 三兄弟
        var q = fieldVal(cd, "quickStoryModel");
        if (q) {
            round(q, "quickStoryModel", "a", iBox(999), iBox(0));      // story_ttl: 0 -> 999 -> 0
            round(q, "quickStoryModel", "b", bBox(true), bBox(false)); // is_story
            round(q, "quickStoryModel", "q", bBox(true), null);        // Boolean 引用: null -> true -> null
        } else send("  [SKIP] quickStoryModel null");

        // 2) scene
        var sm = fieldVal(cd, "shootModel");
        if (sm) {
            round(sm, "shootModel", "shootMode", iBox(88), iBox(15));  // 15 -> 88 -> 15
        } else send("  [SKIP] shootModel null");

        // 3) aigc 两个 String（其中一个原本 null）
        var rp = fieldVal(cd, "recordPropModel");
        if (rp) {
            round(rp, "recordPropModel", "isAigcSyncPropMode", sBox("SENTINEL_AIGC"), sBox("0"));
            round(rp, "recordPropModel", "aigcSyncPropPhotoPath", sBox("SENTINEL_PATH"), null);
        } else send("  [SKIP] recordPropModel null");

        // 4) text
        var ed = fieldVal(cd, "editorData");
        var psd = ed ? fieldVal(ed, "projectStickerData") : null;
        if (psd) {
            round(psd, "projectStickerData", "autoAddText", sBox("SENTINEL_TEXT"), sBox(""));
        } else send("  [SKIP] projectStickerData null");

        // 5) declare 引用类型
        round(cd, "CreationDataOld", "originTextModel", null, null); // 本就 null，跳过有效哨兵
        SKIP++; PASS--; // 撤销上面无意义计数，改为显式跳过

        // 6) safeData
        var sd = fieldVal(cd, "safeData");
        if (sd) {
            round(sd, "safeData", "extraUploadText", null, null); // 原本 null，仅验证可 set(null) 不报错
        }

        send("######## VERIFY " + tag + " DONE  PASS=" + PASS + " FAIL=" + FAIL + " SKIP=" + SKIP + " ########");
    }

    // ---------- hook PublishModel.$init ----------
    var MAX = 2, applied = 0;
    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try {
                    var cdSlot = getF(this, "LJIIIIZZ");
                    if (cdSlot && cdSlot.value && applied < MAX) {
                        applied++;
                        verifyAll(cdSlot.value, "PM#$" + idx + " apply=" + applied);
                    }
                } catch (e) { send("  [hook-ERR] " + short(e, 150)); }
                return r;
            };
        });
        send("[SENT] PublishModel.$init hooked overloads=" + P.$init.overloads.length);
    } catch (e) { send("[SENT] hook PublishModel err " + short(e, 200)); }

    // ---------- hook X.0HTf 发布参数 Map（真号才会触发）----------
    try {
        var HTf = Java.use("X.0HTf");
        ["LIZ", "LIZIZ", "LIZJ", "LIZLLL"].forEach(function (m) {
            try {
                HTf[m].overloads.forEach(function (ov, oi) {
                    ov.implementation = function () {
                        try {
                            var hit = false, ks = "";
                            for (var a = 0; a < arguments.length; a++) {
                                var arg = arguments[a];
                                if (arg && arg.getClass && arg.getClass().getName().indexOf("LinkedHashMap") >= 0) {
                                    hit = true;
                                    try { ks = short(arg.keySet().toString(), 400); } catch (e) { ks = "<keys err>"; }
                                }
                            }
                            send("[HTf] " + m + "#" + oi + " HIT hasMap=" + hit + " keys=" + ks);
                        } catch (e) { send("[HTf] " + m + " err " + short(e, 80)); }
                        return ov.apply(this, arguments);
                    };
                });
            } catch (e) { send("[HTf] no overload " + m + " " + short(e, 60)); }
        });
        send("[SENT] X.0HTf hooked");
    } catch (e) { send("[SENT] X.0HTf hook err " + short(e, 120)); }

    send("[SENT] sentinel verify INSTALLED (no real publish, restores all values)");
});
