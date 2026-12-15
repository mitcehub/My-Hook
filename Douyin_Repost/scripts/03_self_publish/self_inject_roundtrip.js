// ============================================================
// 决定性与否测试：在当前发布页对象写哨兵 -> UI页面往返 -> 复查哨兵是否还在
// 若往返后对象被重建(地址变化)且哨兵丢失 => 会被写回
// 若地址不变且哨兵保持 => 不会被写回，注入持久化
// ============================================================
Java.perform(function () {

    send("[R] Java.perform ENTER");
    var Integer = Java.use("java.lang.Integer");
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
        } catch (e) {}
        return undefined;
    }
    function fv(obj, name) { var s = getF(obj, name); return s ? s.value : null; }
    function setF(obj, name, v) {
        var s = getF(obj, name); if (!s) { send("  [SKIP] " + name); return false; }
        try { s.field.set(obj, v); return true; } catch (e) { send("  [SET-ERR] " + name + " " + short(e, 70)); return false; }
    }

    var S_A = 777, S_STR = "PERSIST_SENTINEL_X";
    var Integer = Java.use("java.lang.Integer");
    var StringCls = Java.use("java.lang.String");

    function dumpCD(cd, tag) {
        var q = fv(cd, "quickStoryModel");
        var sm = fv(cd, "shootModel");
        var rp = fv(cd, "recordPropModel");
        var ed = fv(cd, "editorData");
        var psd = ed ? fv(ed, "projectStickerData") : null;
        var a = q ? fv(q, "a") : "N/A";
        var mode = rp ? fv(rp, "isAigcSyncPropMode") : "N/A";
        var txt = psd ? fv(psd, "autoAddText") : "N/A";
        function mk(v, s) { return String(v) === String(s) ? "★SENTINEL" : "default"; }
        send("[H] " + tag +
            " story.a=" + a + "(" + mk(a, S_A) + ")" +
            " shootMode=" + (sm ? fv(sm, "shootMode") : "N/A") +
            " aigcMode=" + short(mode, 24) + "(" + mk(mode, S_STR) + ")" +
            " autoText=" + short(txt, 24) + "(" + mk(txt, S_STR) + ")");
    }

    // 阶段1：枚举当前所有 PublishModel/CD，写哨兵（不写回）
    var savedCDs = [];
    Java.choose("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel", {
        onMatch: function (inst) {
            var cd = fv(inst, "LJIIIIZZ");
            if (cd) {
                savedCDs.push(cd);
                dumpCD(cd, "PHASE1 before @" + cd.hashCode());
                var q = fv(cd, "quickStoryModel");
                var rp = fv(cd, "recordPropModel");
                var ed = fv(cd, "editorData");
                var psd = ed ? fv(ed, "projectStickerData") : null;
                if (q) setF(q, "a", Integer.valueOf(S_A));
                if (rp) setF(rp, "isAigcSyncPropMode", StringCls.valueOf(S_STR));
                if (psd) setF(psd, "autoAddText", StringCls.valueOf(S_STR));
                dumpCD(cd, "PHASE1 AFTER-WRITE @" + cd.hashCode());
            }
        },
        onComplete: function () { send("[H] PHASE1 choose complete saved=" + savedCDs.length); }
    });

    // 阶段2：10秒/20秒后回读同一批对象，看哨兵是否还在（异步写回检测）
    [10, 20].forEach(function (sec) {
        setTimeout(function () {
            Java.perform(function () {
                send("[H] === RECHECK @" + sec + "s (savedCDs=" + savedCDs.length + ") ===");
                for (var i = 0; i < savedCDs.length; i++) {
                    try { dumpCD(savedCDs[i], "RECHECK#" + i + " @" + savedCDs[i].hashCode()); }
                    catch (e) { send("[H] recheck err " + short(e, 70)); }
                }
                // 同时重新枚举 PublishModel 看是否有新实例/值被重置
                var cnt = 0;
                Java.choose("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel", {
                    onMatch: function (inst) { cnt++; var cd = fv(inst, "LJIIIIZZ"); if (cd) dumpCD(cd, "FRESH-PM#" + cnt + " @" + cd.hashCode()); },
                    onComplete: function () { send("[H] recheck PM count=" + cnt); }
                });
            });
        }, sec * 1000);
    });

    send("[H] SENTINEL-WRITE PROBE INSTALLED (no restore, watch persistence)");
});
