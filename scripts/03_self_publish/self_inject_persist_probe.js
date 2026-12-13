// ============================================================
// 注入持久化探测：写入哨兵后不写回，观察后续构造/异步是否被抖音覆盖
// 回答用户问题："草稿状态写入，点下一步会不会被写回？"
// 只读探测 + 一次性哨兵写入（仅创作参数，不碰风控），禁言号草稿箱路径
// ============================================================
Java.perform(function () {

    send("[P] Java.perform ENTER");
    var Integer = Java.use("java.lang.Integer");
    var Boolean = Java.use("java.lang.Boolean");
    var StringCls = Java.use("java.lang.String");

    function short(s, n) {
        if (s === null || s === undefined) return "null";
        var str; try { str = String(s); } catch (e) { return "<unprintable>"; }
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
        } catch (e) { send("  [getF-ERR] " + name + " " + short(e, 70)); }
        return undefined;
    }
    function fv(obj, name) { var s = getF(obj, name); return s ? s.value : null; }
    function setF(obj, name, v) {
        var s = getF(obj, name); if (!s) return false;
        try { s.field.set(obj, v); return true; } catch (e) { send("  [SET-ERR] " + name + " " + short(e, 80)); return false; }
    }

    var SENTINEL_A = 999, SENTINEL_STR = "PERSIST_SENTINEL_X", SENTINEL_MODE = 88;

    // dump 一个 CD 的关键字段（含哨兵标记）
    function dump(cd, tag) {
        var q = fv(cd, "quickStoryModel");
        var sm = fv(cd, "shootModel");
        var rp = fv(cd, "recordPropModel");
        var ed = fv(cd, "editorData");
        var psd = ed ? fv(ed, "projectStickerData") : null;
        var a = q ? fv(q, "a") : "N/A";
        var b = q ? fv(q, "b") : "N/A";
        var mode = rp ? fv(rp, "isAigcSyncPropMode") : "N/A";
        var shoot = sm ? fv(sm, "shootMode") : "N/A";
        var txt = psd ? fv(psd, "autoAddText") : "N/A";
        function mark(v, sv) { return String(v) === String(sv) ? "★SENTINEL" : "default"; }
        send("[P] " + tag +
            " | story.a=" + a + "(" + mark(a, SENTINEL_A) + ")" +
            " story.b=" + b +
            " shootMode=" + shoot + "(" + mark(shoot, SENTINEL_MODE) + ")" +
            " aigcMode=" + short(mode, 30) + "(" + mark(mode, SENTINEL_STR) + ")" +
            " autoText=" + short(txt, 30) + "(" + mark(txt, SENTINEL_STR) + ")" +
            " prePage=" + (ed ? fv(ed, "editorPrePage") : "N/A"));
    }

    // 写哨兵（不写回！）
    function writeSentinel(cd, tag) {
        send("[P] >>> WRITE SENTINEL at " + tag + " (NO restore) <<<");
        var q = fv(cd, "quickStoryModel");
        var sm = fv(cd, "shootModel");
        var rp = fv(cd, "recordPropModel");
        var ed = fv(cd, "editorData");
        var psd = ed ? fv(ed, "projectStickerData") : null;
        if (q) setF(q, "a", Integer.valueOf(SENTINEL_A));
        if (sm) setF(sm, "shootMode", Integer.valueOf(SENTINEL_MODE));
        if (rp) setF(rp, "isAigcSyncPropMode", StringCls.valueOf(SENTINEL_STR));
        if (psd) setF(psd, "autoAddText", StringCls.valueOf(SENTINEL_STR));
        dump(cd, tag + " AFTER-WRITE");
    }

    var ctorCount = 0;
    var firstCd = null;          // 保存第一次完整 CD 引用，用于延迟回读
    var sentinelWritten = false;

    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                ctorCount++;
                try {
                    var cdSlot = getF(this, "LJIIIIZZ");
                    if (cdSlot && cdSlot.value) {
                        var cd = cdSlot.value;
                        // 只处理字段完整的构造（缺 quickStoryModel 的是半成品草稿壳）
                        var q = fv(cd, "quickStoryModel");
                        if (q) {
                            dump(cd, "CTOR#" + ctorCount + " (BEFORE)");
                            if (!sentinelWritten) {
                                sentinelWritten = true;
                                firstCd = cd;
                                writeSentinel(cd, "CTOR#" + ctorCount);
                            }
                        } else {
                            send("[P] CTOR#" + ctorCount + " 半成品(quickStoryModel=null) 跳过");
                        }
                    }
                } catch (e) { send("  [hook-ERR] " + short(e, 140)); }
                return r;
            };
        });
        send("[P] PublishModel.$init hooked overloads=" + P.$init.overloads.length);
    } catch (e) { send("[P] hook PM err " + short(e, 180)); }

    // hook X.0HTf 发布参数 Map（真号触发，禁言号应不触发）
    try {
        var HTf = Java.use("X.0HTf");
        ["LIZ", "LIZIZ", "LIZJ", "LIZLLL"].forEach(function (m) {
            try {
                HTf[m].overloads.forEach(function (ov, oi) {
                    ov.implementation = function () {
                        try {
                            for (var a = 0; a < arguments.length; a++) {
                                var arg = arguments[a];
                                if (arg && arg.getClass && arg.getClass().getName().indexOf("LinkedHashMap") >= 0) {
                                    var map = arg;
                                    send("[P] X.0HTf." + m + "#" + oi + " HIT mapKeys=" + short(map.keySet().toString(), 500));
                                    // 检查关键参数是否带哨兵
                                    ["story_ttl", "is_story", "aigc", "text_info", "scene", "shoot_mode", "creation_id"].forEach(function (k) {
                                        try { send("     map[" + k + "]=" + short(String(map.get(k)), 80)); } catch (e) {}
                                    });
                                }
                            }
                        } catch (e) { send("[P] HTf err " + short(e, 80)); }
                        return ov.apply(this, arguments);
                    };
                });
            } catch (e) {}
        });
        send("[P] X.0HTf hooked");
    } catch (e) { send("[P] X.0HTf hook err " + short(e, 100)); }

    // 延迟回读第一次 CD：3秒 / 8秒后看哨兵是否还在（检测异步覆盖）
    function delayedCheck(sec) {
        setTimeout(function () {
            Java.perform(function () {
                try {
                    if (firstCd) dump(firstCd, "DELAYED@" + sec + "s (异步覆盖检测)");
                    else send("[P] DELAYED@" + sec + "s firstCd=null");
                } catch (e) { send("[P] delayed err " + short(e, 100)); }
            });
        }, sec * 1000);
    }
    delayedCheck(3);
    delayedCheck(8);

    send("[P] INSTALLED — 写哨兵不写回，观察后续构造/异步是否覆盖");
});
