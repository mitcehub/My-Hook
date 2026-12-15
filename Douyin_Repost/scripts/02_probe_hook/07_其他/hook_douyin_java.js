/*
 * 抖音 41.5.0 Java 层 hook 验证脚本（frida 16.x）
 * 验证 Java bridge、探测发布链路类、hook 网络请求入口
 */
'use strict';
console.log("[*] Java=" + typeof Java + " available=" + (typeof Java !== "undefined" ? Java.available : "?"));

if (typeof Java !== "undefined" && Java.available) {
  Java.perform(function () {
    console.log("[*] === Java.perform on Douyin ===");

    // 1) 探测发布链路核心类是否已加载
    var targets = [
      "com.ss.android.ugc.aweme.shortvideo.publish.PublishManager",
      "com.ss.android.ugc.aweme.shortvideo.publish.AuthKeyCenter",
      "com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel",
      "com.ss.android.ugc.aweme.services.video.IAVPublishService",
      "com.ss.android.ugc.aweme.app.api.Api",
      "com.ss.android.ugc.aweme.base.api.NetworkClient",
      "android.os.Build",
    ];
    targets.forEach(function (name) {
      try {
        var C = Java.use(name);
        console.log("    [FOUND] " + name);
        // 列出方法（前12个）
        try {
          var methods = C.class.getDeclaredMethods();
          for (var i = 0; i < methods.length && i < 12; i++) {
            console.log("        - " + methods[i].toString());
          }
        } catch (e) {}
      } catch (e) {
        console.log("    [missing] " + name);
      }
    });

    // 2) hook android.os.Build 静态字段 —— 设备指纹模拟验证
    try {
      var Build = Java.use("android.os.Build");
      console.log("    MODEL=" + Build.MODEL.value + " DEVICE=" + Build.DEVICE.value);
    } catch (e) {}

    // 3) hook java.net.URL 构造 —— 抓所有请求 URL
    try {
      var URL = Java.use("java.net.URL");
      var init = URL.$init.overload('java.lang.String');
      init.implementation = function (u) {
        if (u && (u.indexOf("aweme") >= 0 || u.indexOf("snssdk") >= 0 || u.indexOf("zijieapi") >= 0)) {
          console.log("[URL] " + u);
        }
        return init.call(this, u);
      };
      console.log("[*] Hooked java.net.URL.<init>");
    } catch (e) {
      console.log("[!] URL hook failed: " + e);
    }
  });
}
console.log("[*] === Java hook script loaded ===");
