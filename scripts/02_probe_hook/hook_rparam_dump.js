// Dump V300 NativeVault 解封后的明文配置 + decoy 判定依据
// 只读取，不修改返回值，不触发发布
Java.perform(function () {
    console.log("[DUMP] start");
    var loaderOk = false;
    Java.enumerateClassLoaders({
        onMatch: function (loader) {
            try { loader.loadClass("com.tjx.rparam.NativeVault"); Java.classFactory.loader = loader; loaderOk = true; } catch (e) {}
        },
        onComplete: function () {}
    });
    console.log("[DUMP] loaderOk=" + loaderOk);

    function safeStr(s) {
        if (s === null || s === undefined) return "<null>";
        var r = String(s);
        return r.length > 4000 ? r.slice(0, 4000) + "...(truncated)" : r;
    }

    try {
        var V = Java.use("com.tjx.rparam.NativeVault");

        // 静态字段
        try { console.log("[FIELD] SELF_PKG=" + safeStr(V.SELF_PKG.value)); } catch (e) {}
        try {
            var sha = V.TARGET_PKG_SHA.value;
            console.log("[FIELD] TARGET_PKG_SHA len=" + (sha ? sha.length : "null"));
        } catch (e) {}

        // 判定方法：hook 返回值
        ["allowed", "featurePano", "integrityCheck", "tracerCheck", "launchBlocked", "nativeBoot", "driftAgeTick"].forEach(function (mn) {
            try {
                var fn = V[mn];
                if (!fn || fn.overloads.length === 0) return;
                fn.overloads.forEach(function (ov) {
                    ov.implementation = function () {
                        var r = ov.call(this);
                        console.log("[DECIDE] " + mn + "() = " + r);
                        return r;
                    };
                });
            } catch (e) { console.log("[hookfail] " + mn + " " + String(e).slice(0, 80)); }
        });

        // featRaw() 返回服务端下发的配置明文
        try {
            V.featRaw.overloads.forEach(function (ov) {
                ov.implementation = function () {
                    var r = ov.call(this);
                    console.log("[FEAT_RAW] " + safeStr(r));
                    return r;
                };
            });
        } catch (e) { console.log("[hookfail] featRaw " + String(e).slice(0, 80)); }

        // verifyAndUnseal(s,s,s) -> boolean
        try {
            V.verifyAndUnseal.overloads.forEach(function (ov) {
                ov.implementation = function (a, b, c) {
                    console.log("[VU] arg0=" + safeStr(a));
                    console.log("[VU] arg1=" + safeStr(b));
                    console.log("[VU] arg2=" + safeStr(c));
                    var r = ov.call(this, a, b, c);
                    console.log("[VU] result=" + r);
                    return r;
                };
            });
        } catch (e) { console.log("[hookfail] verifyAndUnseal " + String(e).slice(0, 80)); }

        // unseal(String) -> byte[]
        try {
            V.unseal.overloads.forEach(function (ov) {
                ov.implementation = function (s) {
                    console.log("[UNSEAL] in=" + safeStr(s));
                    var r = ov.call(this, s);
                    console.log("[UNSEAL] out.len=" + (r ? r.length : "null"));
                    return r;
                };
            });
        } catch (e) {}

        // defog(byte[]) -> String
        try {
            V.defog.overloads.forEach(function (ov) {
                ov.implementation = function (arr) {
                    var r = ov.call(this, arr);
                    console.log("[DEFOG] -> " + safeStr(r));
                    return r;
                };
            });
        } catch (e) {}

        // 主动触发一次读取当前状态（模块已 bootstrap，配置已缓存）
        setTimeout(function () {
            try { console.log("[ACTIVE] featRaw=" + safeStr(V.featRaw.call(V))); } catch (e) {}
            try { console.log("[ACTIVE] allowed=" + V.allowed.call(V)); } catch (e) {}
            try { console.log("[ACTIVE] featurePano=" + V.featurePano.call(V)); } catch (e) {}
        }, 1500);

    } catch (e) {
        console.log("[DUMP] fatal " + String(e));
    }
    console.log("[DUMP] done");
});
