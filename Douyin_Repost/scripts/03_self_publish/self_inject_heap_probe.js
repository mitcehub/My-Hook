// ============================================================
// 堆枚举探测：不依赖构造时机，直接找内存里已存在的 PublishModel / CreationDataOld 实例
// 回答："草稿态写入后，发布页用的是不是同一个对象？值还在不在？"
// 只读 dump，不改任何字段
// ============================================================
Java.perform(function () {

    send("[H] Java.perform ENTER");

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

    function dumpCD(cd, tag) {
        var q = fv(cd, "quickStoryModel");
        var sm = fv(cd, "shootModel");
        var rp = fv(cd, "recordPropModel");
        var ed = fv(cd, "editorData");
        var psd = ed ? fv(ed, "projectStickerData") : null;
        var pd = fv(cd, "passThroughData");
        send("[H] " + tag + " cls=" + short(cd.getClass().getName(), 60));
        send("     story.a=" + (q ? fv(q, "a") : "N/A") + " story.b=" + (q ? fv(q, "b") : "N/A") +
            " shootMode=" + (sm ? fv(sm, "shootMode") : "N/A") +
            " cameraMode=" + (sm ? fv(sm, "cameraShootMode") : "N/A"));
        send("     aigcMode=" + short(rp ? fv(rp, "isAigcSyncPropMode") : "N/A", 30) +
            " aigcPath=" + short(rp ? fv(rp, "aigcSyncPropPhotoPath") : "N/A", 30) +
            " autoText=" + short(psd ? fv(psd, "autoAddText") : "N/A", 30));
        send("     unModifyParams=" + short(pd ? fv(pd, "unModifyPublishParams") : "N/A", 30) +
            " enterFrom=" + (ed ? fv(ed, "enterFrom") : "N/A") +
            " prePage=" + (ed ? fv(ed, "editorPrePage") : "N/A"));
    }

    var foundCD = 0, foundPM = 0;

    // 枚举 PublishModel
    try {
        Java.choose("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel", {
            onMatch: function (inst) {
                foundPM++;
                var cd = fv(inst, "LJIIIIZZ");
                send("[H] PublishModel instance #" + foundPM + " @" + inst.hashCode() + " CD=" + (cd ? cd.hashCode() : "null"));
                if (cd && foundCD < 5) { foundCD++; dumpCD(cd, "PM#" + foundPM + ".CD"); }
            },
            onComplete: function () { send("[H] PublishModel choose COMPLETE found=" + foundPM); }
        });
    } catch (e) { send("[H] choose PublishModel err " + short(e, 120)); }

    // 枚举 CreationDataOld (X.0HJx)
    try {
        Java.choose("X.0HJx", {
            onMatch: function (inst) {
                foundCD++;
                if (foundCD <= 8) dumpCD(inst, "CD#heap" + foundCD);
            },
            onComplete: function () { send("[H] CD choose COMPLETE found=" + foundCD); }
        });
    } catch (e) { send("[H] choose CD err " + short(e, 120)); }

    send("[H] DONE heap probe (read-only)");
});
