/*
 * 抖音 41.5.0 反检测绕过脚本（frida 16.x）
 * 覆盖：root 检测 / Frida 检测 / 调试检测 / 模拟器检测 / 证书绑定
 * 原则：只 hook 低频、语义明确的方法；不 hook HashMap.put 等高频容器
 * 用法：python frida_run.py bypass_antidetect.js 8 none
 */
'use strict';
var L = function (s) { console.log('[BYPASS] ' + s); };
var Java_avail = (typeof Java !== 'undefined');

// ============ Native 层：检测 so 加载顺序 ============
(function () {
    try {
        var dlopen = Module.findExportByName(null, 'android_dlopen_ext');
        if (!dlopen) dlopen = Module.findExportByName(null, 'dlopen_ext');
        var watch = [
            'libmetasec_ml.so', 'libmsaoaidsec.so', 'liboaidsec.so',
            'libbbhelp.so', 'libdexvmp.so', 'libttmverify.so', 'libEncryptor.so'
        ];
        if (dlopen) {
            Interceptor.attach(dlopen, {
                onEnter: function (args) {
                    try {
                        var p = args[0];
                        var name = p.readCString ? p.readCString() : '';
                        if (name) {
                            for (var i = 0; i < watch.length; i++) {
                                if (name.indexOf(watch[i]) >= 0) {
                                    L('dlopen security SO: ' + name);
                                }
                            }
                        }
                    } catch (e) {}
                }
            });
            L('hooked android_dlopen_ext');
        }
    } catch (e) { L('dlopen hook err: ' + e); }
})();

// ============ Native 层：反 Frida 常见检测点 ============
(function () {
    // 检测点 1: strstr / strcmp 扫描 "frida" 字符串
    ['strstr', 'strcmp'].forEach(function (fn) {
        try {
            var addr = Module.findExportByName('libc.so', fn);
            if (!addr) return;
            Interceptor.attach(addr, {
                onEnter: function (args) {
                    try {
                        var s1 = args[0].readCString();
                        var s2 = args[1].readCString();
                        if (s2 && (s2.indexOf('frida') >= 0 || s2.indexOf('gum-js') >= 0 || s2.indexOf('gadget') >= 0)) {
                            L('blocked libc.' + fn + ' scan: ' + s2);
                            this.hit = true;
                        }
                    } catch (e) {}
                },
                onLeave: function (ret) {
                    if (this.hit) ret.replace(ptr(0));
                }
            });
        } catch (e) {}
    });
    L('hooked libc strstr/strcmp (frida scan)');

    // 检测点 2: fopen / open 检测 /proc/self/maps 里的 frida-server
    ['open', 'openat', 'fopen'].forEach(function (fn) {
        try {
            var addr = Module.findExportByName('libc.so', fn);
            if (!addr) return;
            Interceptor.attach(addr, {
                onEnter: function (args) {
                    try {
                        var p = args[0];
                        if (fn === 'openat') p = args[1];
                        var path = p.readCString ? p.readCString() : '';
                        if (path && (path.indexOf('frida') >= 0 || path.indexOf('/proc/self/maps') >= 0 || path.indexOf('27042') >= 0)) {
                            L('blocked file open: ' + path);
                            this.hit = true;
                        }
                    } catch (e) {}
                },
                onLeave: function (ret) {
                    if (this.hit) ret.replace(ptr(-1));
                }
            });
        } catch (e) {}
    });
    L('hooked libc open/fopen (maps scan)');
})();

// ============ Java 层：root / 调试 / 模拟器检测 ============
if (Java_avail && Java.available) {
    Java.perform(function () {
        L('Java.perform OK');

        // 1) root 文件检测：java.io.File.exists
        try {
            var File = Java.use('java.io.File');
            File.exists.implementation = function () {
                var path = this.getAbsolutePath();
                if (/(^|\/)(su|magisk|busybox|Xposed|frida|supol|daemonsu)(\b|\/)/i.test(path) ||
                    path.indexOf('/system/xbin') >= 0 && /su|magisk/i.test(path)) {
                    L('root check blocked: ' + path);
                    return false;
                }
                return this.exists();
            };
            L('hooked File.exists');
        } catch (e) { L('File hook err: ' + e); }

        // 2) Runtime.exec 检测 su / pm list packages
        try {
            var Runtime = Java.use('java.lang.Runtime');
            Runtime.exec.overload('java.lang.String').implementation = function (cmd) {
                if (/su\b|magisk|xposed|frida|getprop.*ro\.secure/i.test(cmd)) {
                    L('exec blocked: ' + cmd);
                    throw Java.use('java.io.IOException').$new('blocked');
                }
                return this.exec(cmd);
            };
            L('hooked Runtime.exec');
        } catch (e) {}

        // 3) 调试检测：android.os.Debug.isDebuggerConnected
        try {
            var Debug = Java.use('android.os.Debug');
            Debug.isDebuggerConnected.implementation = function () { return false; };
            L('hooked Debug.isDebuggerConnected');
        } catch (e) {}

        // 4) 模拟器特征：Build 字段伪装（可选，按需启用）
        try {
            var Build = Java.use('android.os.Build');
            L('device: MODEL=' + Build.MODEL.value + ' BRAND=' + Build.BRAND.value +
              ' FINGERPRINT=' + (Build.FINGERPRINT.value || '').substring(0, 60));
        } catch (e) {}

        // 5)SSL 证书绑定兜底：OkHttp CertificatePinner（若走 okhttp）
        try {
            var CP = Java.use('okhttp3.CertificatePinner');
            var check = CP.check.overload('java.lang.String', 'java.util.List');
            check.implementation = function (hostname, peers) {
                L('CertificatePinner.check bypass: ' + hostname);
                return;
            };
            L('hooked okhttp3.CertificatePinner.check');
        } catch (e) {}
    });
}

send({ type: 'bypass_ready', java: Java_avail });
L('=== all bypass hooks installed ===');
