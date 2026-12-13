/*
 * 抖音 41.5.0 基础探测脚本
 * 用途：验证 Frida 注入、枚举模块/类、探测关键 native 库是否已加载
 */
'use strict';

console.log("[*] === Douyin Recon Script ===");
console.log("[*] Process: " + Process.processName + " PID=" + Process.id);
console.log("[*] Arch: " + Process.arch + " PointerSize=" + Process.pointerSize);

// 1) 枚举已加载模块，重点标记安全/网络/上传相关 so
var interesting = /ttmverify|dexvmp|Encryptor|fileprotect|ropaencrypt|sscronet|metasec|shadowhook|bytehook|byterts|xg|push/i;
var modules = Process.enumerateModules();
console.log("[*] Total modules loaded: " + modules.length);
console.log("[*] --- Interesting native modules ---");
modules.forEach(function (m) {
    if (interesting.test(m.name)) {
        console.log("    " + m.name + "  base=" + m.base + " size=" + m.size);
    }
});

// 2) 枚举 Java VM 中已加载的关键类
if (Java.available) {
    Java.perform(function () {
        console.log("[*] --- Java VM key classes ---");
        var targets = [
            "com.ss.android.ugc.aweme.shortvideo.publish.PublishManager",
            "com.ss.android.ugc.aweme.shortvideo.publish.AuthKeyCenter",
            "com.ss.android.ugc.aweme.services.video.IAVPublishService",
            "com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel",
            "com.ss.android.ugc.aweme.app.api.Api",
        ];
        targets.forEach(function (name) {
            try {
                var c = Java.use(name);
                console.log("    [FOUND] " + name);
            } catch (e) {
                console.log("    [missing] " + name);
            }
        });

        // 3) hook 负载均衡/网络请求入口：打印所有 URL（观察网络行为）
        try {
            var URL = Java.use("java.net.URL");
            var init = URL.$init.overload('java.lang.String');
            init.implementation = function (u) {
                if (u && (u.indexOf("aweme") >= 0 || u.indexOf("upload") >= 0 || u.indexOf("snssdk") >= 0)) {
                    console.log("[URL] " + u);
                }
                return init.call(this, u);
            };
            console.log("[*] Hooked java.net.URL.<init> for URL tracing");
        } catch (e) {
            console.log("[!] URL hook failed: " + e);
        }
    });
} else {
    console.log("[!] Java VM not available");
}
console.log("[*] === Recon script loaded ===");
