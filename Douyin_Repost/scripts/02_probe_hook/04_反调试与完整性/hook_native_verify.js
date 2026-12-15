/*
 * Hook libttmverify.so 的证书校验回调 vcn_custom_verify_2
 * 目标：观察/控制抖音 HTTPS 证书校验行为
 * 函数偏移来自 Ghidra 反编译 + REA 导出符号：vcn_custom_verify_2 @ 0x1474
 */
'use strict';

var MOD = "libttmverify.so";
var OFFSET = 0x1474; // vcn_custom_verify_2 (file/VA offset from ELF base)

console.log("[*] === Native Verify Hook ===");

// 等待模块加载
var mods = Process.enumerateModules();
var found = null;
mods.forEach(function (m) {
    if (m.name.indexOf("libttmverify") >= 0) found = m;
});
if (!found) {
    console.log("[!] libttmverify.so not loaded yet, will use module load hook");
    var listener = Module.load === undefined ? null : null;
    // fallback: polling
    var iv = setInterval(function () {
        var ms = Process.enumerateModules();
        for (var i=0;i<ms.length;i++) if (ms[i].name.indexOf("libttmverify")>=0) {
            clearInterval(iv);
            installHook(ms[i]);
        }
    }, 200);
} else {
    installHook(found);
}

function installHook(m) {
    console.log("[*] libttmverify base=" + m.base + " size=" + m.size);
    var addr = m.base.add(0x1474);
    console.log("[*] target addr=" + addr);
    try {
        Interceptor.attach(addr, {
            onEnter: function (args) {
                console.log("[HOOK] vcn_custom_verify_2 called");
                console.log("   ssl=" + args[1] + " host=" + (args[2].isNull()?"<null>":args[2].readCString()) + " port=" + args[3]);
                // 记录调用栈前几帧
                try {
                    var bt = Thread.backtrace(this.context, Backtracer.ACCURATE).slice(0,4)
                        .map(function(a){ return DebugSymbol.fromAddress(a).toString(); });
                    console.log("   bt=" + bt.join(" | "));
                } catch(e){}
            },
            onLeave: function (retval) {
                console.log("[HOOK] vcn_custom_verify_2 ret=" + retval + " (original)");
                // 强制返回 true (1) 以绕过证书校验
                // retval.replace(ptr(1));
                // console.log("[HOOK] -> forced to 1");
            }
        });
        console.log("[*] HOOK INSTALLED on vcn_custom_verify_2 @ " + addr);
    } catch (e) {
        console.log("[!] hook failed: " + e);
    }
}
console.log("[*] native hook script done");
