// hook SecureEntry.o000o0000 看 host integrity 检测的 mods 内容
Java.perform(function () {
    var ok = false;
    Java.enumerateClassLoaders({
        onMatch: function (l) {
            try { l.loadClass("com.tjx.rparam.SecureEntry"); Java.classFactory.loader = l; ok = true; } catch (e) {}
        },
        onComplete: function () {}
    });
    console.log("[INTG] loaderOk=" + ok);
    try {
        var S = Java.use("com.tjx.rparam.SecureEntry");
        S.o000o0000.overloads.forEach(function (ov) {
            ov.implementation = function (ctx, arr) {
                console.log("[INTG] o000o0000 called, ctx=" + ctx);
                if (arr) {
                    console.log("[INTG] boolean[] len=" + arr.length + " vals=" + JSON.stringify(Array.prototype.slice.call(arr)));
                }
                var r = ov.call(this, ctx, arr);
                console.log("[INTG] result=" + r + " arrAfter=" + (arr ? JSON.stringify(Array.prototype.slice.call(arr)) : "null"));
                return r;
            };
        });
        // isTarget
        S.isTarget.overloads.forEach(function (ov) {
            ov.implementation = function (pkg) {
                var r = ov.call(this, pkg);
                console.log("[INTG] isTarget(" + pkg + ")=" + r);
                return r;
            };
        });
        console.log("[INTG] hooks installed");
    } catch (e) { console.log("[INTG] fatal " + String(e)); }
});
