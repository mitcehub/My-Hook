// 自研发布控制模块 P0（只读验证版）
// 目标：复刻"那小子真帅"同款发布能力锚点，hook 发布回调 + dump 参数 + 验证权限API
// 锚点全部在 40.6 实测 FOUND。不真实发布，仅观测。
Java.perform(function () {
    console.log("[PUB] self publish controller start");

    function dumpMap(map, tag) {
        try {
            if (map === null || map === undefined) { console.log(tag + " <null>"); return; }
            var m = Java.cast(map, Java.use("java.util.Map"));
            var it = m.entrySet().iterator();
            var n = 0;
            while (it.hasNext() && n < 60) {
                var e = it.next();
                var k = e.getKey(), v = e.getValue();
                var ks = (k === null) ? "null" : String(k);
                var vs = "";
                try { vs = (v === null) ? "null" : String(v); } catch (ev) { vs = "<obj>"; }
                if (vs.length > 160) vs = vs.slice(0, 160) + "...";
                // 只打印与篡改字段相关的
                if (/story|aigc|text_info|charge|declare|scene|aweme|share|anchor|signature|ttl|is_story|item_title|caption/i.test(ks + vs)) {
                    console.log(tag + " [" + ks + "] = " + vs);
                }
                n++;
            }
        } catch (e) { console.log(tag + " dumpErr " + String(e).slice(0, 80)); }
    }

    // 1) 发布回调：ShortVideoPublishCallback 的所有方法
    try {
        var CB = Java.use("com.ss.android.ugc.aweme.shortvideo.callback.ShortVideoPublishCallback");
        var ms = CB.class.getDeclaredMethods();
        console.log("[PUB] ShortVideoPublishCallback methods=" + ms.length);
        ms.forEach(function (m) {
            var name = m.getName();
            var pn = Array.prototype.map.call(m.getParameterTypes(), function (p) { return p.getName(); });
            console.log("[PUB]   method " + name + "(" + pn.join(",") + ")");
        });
    } catch (e) { console.log("[PUB] CB reflect err " + String(e).slice(0, 80)); }

    // 2) EndResult$Success：发布成功结果，dump 字段（拿 aid 的 D22 逻辑）
    try {
        var S = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.EndResult$Success");
        S.class.getDeclaredFields().forEach(function (f) {
            console.log("[PUB] EndResult$Success field=" + f.getName() + " : " + f.getType().getName());
        });
        S.class.getDeclaredMethods().forEach(function (m) {
            console.log("[PUB] EndResult$Success method=" + m.getName() + "(" + m.getParameterTypes().length + ")");
        });
    } catch (e) { console.log("[PUB] Success reflect err " + String(e).slice(0, 80)); }

    // 3) 权限 API：验证可调用 & dump 方法签名（D22 改合拍/下载权限）
    try {
        var PA = Java.use("com.ss.android.ugc.aweme.familiar.api.IDuetAndDownloadPermissionApi");
        var pms = PA.class.getDeclaredMethods();
        console.log("[PUB] PermissionAPI methods=" + pms.length);
        pms.forEach(function (m) {
            var pn = Array.prototype.map.call(m.getParameterTypes(), function (p) { return p.getName(); });
            console.log("[PUB]   " + m.getName() + "(" + pn.join(",") + ") -> " + m.getReturnType().getName());
        });
    } catch (e) { console.log("[PUB] PermAPI reflect err " + String(e).slice(0, 80)); }

    // 4) VideoPublishEditModel：dump 与发布参数相关的方法（注入点定位）
    try {
        var M = Java.use("com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel");
        var mm = M.class.getDeclaredMethods();
        var hits = [];
        for (var i = 0; i < mm.length; i++) {
            var n = mm[i].getName();
            if (/story|aigc|text|charge|declare|ttl|share|product|commerce|aid|aweme/i.test(n)) {
                hits.push(n + "(" + mm[i].getParameterTypes().length + ")");
            }
        }
        console.log("[PUB] VideoPublishEditModel relevant methods (" + hits.length + "): " + hits.slice(0, 40).join(", "));
    } catch (e) { console.log("[PUB] EditModel reflect err " + String(e).slice(0, 80)); }

    // 5) hook okhttp3.Response.Builder.build —— dump 发布响应（观察响应体字段，只读）
    try {
        var RB = Java.use("okhttp3.Response$Builder");
        RB.build.overloads.forEach(function (ov) {
            ov.implementation = function () {
                var r = ov.call(this);
                try {
                    var req = this.request.value;
                    var url = req.url().toString();
                    if (/aweme\/v1\/(story|aweme\/create|publish)|item\/create|exchange/i.test(url)) {
                        console.log("[PUB-NET] " + url.slice(0, 180));
                    }
                } catch (e) {}
                return r;
            };
        });
        console.log("[PUB] Response.Builder.build hooked");
    } catch (e) { console.log("[PUB] okhttp hook err " + String(e).slice(0, 80)); }

    console.log("[PUB] controller installed");
});
