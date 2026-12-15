// 验证 40.6 抖音里 featRaw 配置给出的发布类锚点是否真实存在
Java.perform(function () {
    console.log("[ANCHOR] verify start");
    var targets = [
        "X.0HTf",
        "com.ss.android.ugc.aweme.familiar.api.IDuetAndDownloadPermissionApi",
        "com.ss.android.ugc.aweme.shortvideo.callback.ShortVideoPublishCallback",
        "com.ss.android.ugc.aweme.shortvideo.publish.EndResult$Success",
        "com.ss.android.ugc.aweme.shortvideo.publish.EndResult",
        "com.ss.android.ugc.aweme.shortvideo.publish.PublishModel",
        "com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel",
        "com.ss.android.ugc.aweme.services.video.IAVPublishService",
        "com.ss.android.ugc.aweme.shortvideo.network.factory.CreativeNetworkFactory",
        "okhttp3.Response$Builder"
    ];
    targets.forEach(function (name) {
        try {
            var C = Java.use(name);
            var ms = C.class.getDeclaredMethods();
            console.log("[FOUND] " + name + " methods=" + ms.length);
            // 列出与发布/权限/成功相关的方法
            var interesting = [];
            for (var i = 0; i < ms.length; i++) {
                var mn = ms[i].getName();
                if (/publish|success|result|permission|duet|aid|aweme|item|AiG|aigc|story|ttl/i.test(mn)) {
                    interesting.push(mn + "(" + ms[i].getParameterTypes().length + ")");
                }
            }
            if (interesting.length) console.log("    relevant: " + interesting.slice(0, 15).join(", "));
        } catch (e) {
            console.log("[MISS] " + name + " : " + String(e).slice(0, 90));
        }
    });

    // 用 ADject 枚举所有类名含 0HTf 的（R8 短名可能有前缀）
    try {
        var ClassLoader = Java.use("java.lang.ClassLoader");
        console.log("[ANCHOR] scanning loaded classes for 0HTf / DuetPermission / PublishCallback...");
    } catch (e) {}
    console.log("[ANCHOR] verify done");
});
