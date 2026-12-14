/*
 * VMP 动态实证：确认 libdexvmp.so 加载、JNI_OnLoad、动态注册的方法
 * 低侵入：只做模块枚举 + hook RegisterNatives（启动时一次性）
 */
function L(s) { console.log('[VMP] ' + s); }
Java.perform(function () {
    L('=== 模块枚举 ===');
    var mods = Process.enumerateModules();
    var vmp = mods.filter(function (m) { return /dexvmp|metasec|ttencrypt|Encryptor/i.test(m.name); });
    vmp.forEach(function (m) {
        L('MODULE ' + m.name + ' @ ' + m.base + ' size=' + m.size);
        // 列出导出符号
        try {
            var exps = Module.enumerateExports(m.name);
            L('  exports=' + exps.length);
            exps.slice(0, 20).forEach(function (e) { L('   ' + e.type + ' ' + e.name + ' @ ' + e.address); });
        } catch (e) { L('  expErr ' + String(e).slice(0, 60)); }
    });

    L('=== hook RegisterNatives ===');
    var addr = Module.findExportByName('libart.so', '_ZN3art3JNI15RegisterNativesEP7_JNIEnvP7_jclassPK15JNINativeMethodi');
    if (!addr) {
        // 尝试模糊匹配
        var arts = Module.enumerateExports('libart.so').filter(function (e) { return e.name.indexOf('RegisterNatives') >= 0; });
        if (arts.length) addr = arts[0].address;
    }
    if (addr) {
        L('RegisterNatives @ ' + addr);
        Interceptor.attach(addr, {
            onEnter: function (args) {
                try {
                    var env = args[0];
                    var clazz = args[1];
                    var methods = args[2];
                    var count = args[3].toInt32();
                    // 用 JNI Env 取类名
                    var cname = '';
                    try {
                        var GetObjectClass = ptr(env).readPointer().readPointer(); // 简化
                    } catch (e) {}
                    if (count > 0 && count < 500) {
                        L('REGNATIVE count=' + count);
                        for (var i = 0; i < Math.min(count, 40); i++) {
                            try {
                                var m = methods.add(i * Process.pointerSize * 3);
                                var name = m.readPointer().readCString();
                                var sig = m.add(Process.pointerSize).readPointer().readCString();
                                var fn = m.add(Process.pointerSize * 2).readPointer();
                                if (/sign|encrypt|gorgon|ladon|argus|vmp|tt|verify/i.test(name)) {
                                    L('  * ' + name + ' ' + sig + ' @ ' + fn);
                                }
                            } catch (e) {}
                        }
                    }
                } catch (e) {}
            }
        });
        L('HOOK_OK RegisterNatives');
    } else {
        L('RegisterNatives NOT FOUND');
    }
    L('=== READY ===');
});
