// 侦察 V300 模块在抖音进程里的类与方法，定位 decoy 判定链
Java.perform(function () {
    console.log("[RECON] start");
    var found = [];
    Java.enumerateClassLoaders({
        onMatch: function (loader) {
            try {
                var c = loader.loadClass("com.tjx.rparam.NativeVault");
                Java.classFactory.loader = loader;
                found.push(loader);
            } catch (e) {}
        },
        onComplete: function () {}
    });
    console.log("[RECON] loaders with NativeVault: " + found.length);
    if (found.length === 0) {
        console.log("[RECON] no module classloader found, try default");
        Java.classFactory.loader = Java.use("java.lang.ClassLoader").getSystemClassLoader();
    }

    var targets = [
        "com.tjx.rparam.NativeVault",
        "com.tjx.rparam.SecureEntry",
        "com.tjx.rparam.Entry",
        "com.tjx.rparam.RParamVault",
        "com.tjx.rparam.RParamMain",
        "com.tjx.rparam.NativeVault"
    ];
    targets.forEach(function (name) {
        try {
            var C = Java.use(name);
            console.log("=== CLASS " + name + " ===");
            var methods = C.class.getDeclaredMethods();
            for (var i = 0; i < methods.length; i++) {
                var m = methods[i];
                console.log("  M " + m.getName() + "(" + Array.prototype.map.call(m.getParameterTypes(), function (p) { return p.getName(); }).join(",") + ") -> " + m.getReturnType().getName());
            }
            var fields = C.class.getDeclaredFields();
            for (var j = 0; j < fields.length; j++) {
                console.log("  F " + fields[j].getName() + " : " + fields[j].getType().getName());
            }
        } catch (e) {
            console.log("[miss] " + name + " : " + String(e).slice(0, 100));
        }
    });
    console.log("[RECON] done");
});
