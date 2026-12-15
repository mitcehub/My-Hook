// Deep dump: fwdParams/sign/verifyCmd/seedSecret/unseal 调用参数 + decoy 判定链
Java.perform(function () {
    var ok = false;
    Java.enumerateClassLoaders({
        onMatch: function (l) { try { l.loadClass("com.tjx.rparam.NativeVault"); Java.classFactory.loader = l; ok = true; } catch (e) {} },
        onComplete: function () {}
    });
    console.log("[DEEP] loaderOk=" + ok);
    function hex(b) {
        if (!b) return "<null>";
        try {
            var arr = Java.use("[B");
            var s = "";
            var n = Math.min(b.length, 96);
            for (var i = 0; i < n; i++) { var v = (b[i] + 256) % 256; s += ("0" + v.toString(16)).slice(-2); }
            return "len=" + b.length + " hex=" + s;
        } catch (e) { return "len=" + b.length; }
    }
    function bs2str(b) {
        if (!b) return "<null>";
        try { return Java.use("java.lang.String").$new(Array.prototype.slice.call(b), "UTF-8").toString(); } catch (e) { return "<decode-fail>"; }
    }
    try {
        var V = Java.use("com.tjx.rparam.NativeVault");

        V.fwdParams.overloads.forEach(function (ov) {
            ov.implementation = function () {
                var r = ov.call(this);
                console.log("[fwdParams] " + hex(r) + " str=" + bs2str(r));
                return r;
            };
        });
        V.sign.overloads.forEach(function (ov) {
            ov.implementation = function (a) {
                console.log("[sign] in=" + hex(a) + " inStr=" + bs2str(a));
                var r = ov.call(this, a);
                console.log("[sign] out=" + hex(r));
                return r;
            };
        });
        V.seedSecret.overloads.forEach(function (ov) {
            ov.implementation = function (a) {
                console.log("[seedSecret] " + hex(a));
                return ov.call(this, a);
            };
        });
        V.pinOk.overloads.forEach(function (ov) {
            ov.implementation = function (a) {
                var r = ov.call(this, a);
                console.log("[pinOk] " + hex(a) + " = " + r);
                return r;
            };
        });
        V.verifyCmd.overloads.forEach(function (ov) {
            ov.implementation = function () {
                var args = Array.prototype.slice.call(arguments);
                console.log("[verifyCmd] nargs=" + args.length + " args=" + JSON.stringify(args.map(function (x) { return String(x).slice(0, 60); })));
                var r = ov.apply(this, args);
                console.log("[verifyCmd] = " + r);
                return r;
            };
        });
        V.driftPendingReport.overloads.forEach(function (ov) {
            ov.implementation = function () {
                var r = ov.call(this);
                if (r && String(r).length > 2) console.log("[driftPendingReport] " + String(r).slice(0, 500));
                return r;
            };
        });
        V.extract.overloads.forEach(function (ov) {
            ov.implementation = function (a, b, c) {
                console.log("[extract] a=" + a + " b=" + b + " c=" + c);
                var r = ov.call(this, a, b, c);
                console.log("[extract] -> " + r);
                return r;
            };
        });
        console.log("[DEEP] hooks installed");
    } catch (e) { console.log("[DEEP] fatal " + String(e)); }
});
