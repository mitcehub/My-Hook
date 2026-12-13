/*
 * 抖音 41.5.0 控制能力实证脚本
 * 1) 设备指纹模拟：hook Build.MODEL / DEVICE / 序列号
 * 2) 上传鉴权监控：hook AuthKeyCenter.LIZ (获取上传 authkey)
 * 3) 参数监控：hook VideoPublishEditModel 关键 setter
 */
'use strict';

if (typeof Java !== "undefined" && Java.available) {
  Java.perform(function () {
    console.log("[*] === Control hooks installing ===");

    // ---- 1) 设备指纹模拟 ----
    try {
      var Build = Java.use("android.os.Build");
      var origModel = Build.MODEL.value;
      console.log("[*] Original MODEL=" + origModel);
      // 静态 final 字段运行时改值（演示改机）
      Build.MODEL.value = "Pixel_Proof_Device";
      console.log("[*] Changed MODEL -> " + Build.MODEL.value);
    } catch (e) {
      console.log("[!] Build hook failed: " + e);
    }

    // ---- 2) 上传鉴权 hook ----
    try {
      var AuthKey = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.AuthKeyCenter");
      AuthKey.LIZ.implementation = function () {
        var key = this.LIZ();
        console.log("[AUTHKEY] LIZ() => " + key);
        return key;
      };
      console.log("[*] Hooked AuthKeyCenter.LIZ()");
    } catch (e) {
      console.log("[!] AuthKey hook failed: " + e);
    }

    // ---- 3) 发布参数模型 hook ----
    try {
      var Model = Java.use("com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel");
      // hook setTitle 类方法 A(String) —— 标题注入点
      Model.A.overload('java.lang.String').implementation = function (s) {
        console.log("[PARAM] VideoPublishEditModel.A(String) arg=" + s);
        // 参数注入示例：改写标题
        // return this.A.call(this, "[INJECTED] " + s);
        return this.A.call(this, s);
      };
      console.log("[*] Hooked VideoPublishEditModel.A(String) [title setter]");
    } catch (e) {
      console.log("[!] VideoPublishEditModel hook failed: " + e);
    }

    // ---- 4) API 网络入口 hook ----
    try {
      var Api = Java.use("com.ss.android.ugc.aweme.app.api.Api");
      var LIZIZ = Api.LIZIZ.overload('java.lang.String', 'java.lang.String', 'org.json.JSONObject');
      LIZIZ.implementation = function (a, b, c) {
        console.log("[API] LIZIZ(path=" + a + ", method=" + b + ")");
        return LIZIZ.call(this, a, b, c);
      };
      console.log("[*] Hooked Api.LIZIZ (request entry)");
    } catch (e) {
      console.log("[!] Api hook failed: " + e);
    }

    console.log("[*] === All control hooks installed ===");
  });
}
