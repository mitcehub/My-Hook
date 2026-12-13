/*
 * 抖音 41.5.0 上传/发布全链路控制脚本（frida 16.x）
 * 能力：监控上传鉴权 authkey / 修改发布参数（标题/话题）/ 追踪发布服务调用 / 拦截上传请求
 * 低侵入：只 hook 语义明确的发布链路方法，不碰全局容器
 *
 * 用法：python frida_run.py upload_control_full.js <seconds> none
 * 然后使用抖音正常拍一段/选一段视频进入发布页，脚本会实时打印并注入参数
 */
'use strict';
var L = function (s) { console.log('[UPLOAD] ' + s); };

// ===== 注入配置：修改这里定制发布内容 =====
var INJECT = {
    enabled: false,          // true = 启用参数注入（修改标题）
    title: 'Frida_Hook_Test_标题注入',
    topicSuffix: ' #测试话题'
};

function safe(o) { try { return o != null ? '' + o : ''; } catch (e) { return '<err>'; } }
function trunc(s, k) { s = '' + s; return s.length > k ? s.substring(0, k) + '...' : s; }

Java.perform(function () {
    L('Java.perform OK — install upload chain hooks');

    // ---------- 1) 上传鉴权 AuthKeyCenter ----------
    try {
        var AuthKey = Java.use('com.ss.android.ugc.aweme.shortvideo.publish.AuthKeyCenter');
        var ms = AuthKey.class.getDeclaredMethods();
        L('AuthKeyCenter methods=' + ms.length);
        for (var i = 0; i < ms.length && i < 20; i++) L('  M:' + ms[i].toString());

        // hook 关键鉴权方法，打印参数和返回值
        var mNames = ['LIZ', 'LIZIZ', 'LJII', 'getStoreConfigJson'];
        mNames.forEach(function (nm) {
            try {
                if (AuthKey[nm]) {
                    AuthKey[nm].overloads.forEach(function (ov) {
                        ov.implementation = function () {
                            L('AUTHKEY.' + nm + ' called, args=' + arguments.length);
                            for (var a = 0; a < arguments.length; a++) L('   arg' + a + '=' + trunc(safe(arguments[a]), 200));
                            var ret = ov.apply(this, arguments);
                            L('AUTHKEY.' + nm + ' -> ' + trunc(safe(ret), 400));
                            return ret;
                        };
                    });
                    L('hooked AuthKeyCenter.' + nm);
                }
            } catch (e) {}
        });
    } catch (e) { L('AuthKeyCenter err: ' + safe(e)); }

    // ---------- 2) 发布参数模型 VideoPublishEditModel ----------
    try {
        var Model = Java.use('com.ss.android.ugc.aweme.shortvideo.edit.VideoPublishEditModel');
        // A(String) = 标题 setter（实测确认）
        try {
            Model.A.overload('java.lang.String').implementation = function (s) {
                L('MODEL.setTitle(A) orig=' + trunc(s, 200));
                var news = INJECT.enabled ? INJECT.title : s;
                if (INJECT.enabled) L('   >>> INJECT title = ' + news);
                return this.A(news);
            };
            L('hooked VideoPublishEditModel.A(String) [title setter]');
        } catch (e) { L('A(String) overload err: ' + e); }
        // B(ArrayList) = 话题/参数列表
        try {
            Model.B.overload('java.util.ArrayList').implementation = function (list) {
                L('MODEL.setList(B) size=' + (list ? list.size() : 0));
                return this.B(list);
            };
            L('hooked VideoPublishEditModel.B(ArrayList)');
        } catch (e) {}
    } catch (e) { L('Model err: ' + safe(e)); }

    // ---------- 3) 发布服务 IAVPublishService ----------
    try {
        var Svc = Java.use('com.ss.android.ugc.aweme.services.video.IAVPublishService');
        var sms = Svc.class.getDeclaredMethods();
        L('IAVPublishService methods=' + sms.length);
        ['A3', 'D7', 'Ea'].forEach(function (nm) {
            try {
                if (Svc[nm]) {
                    Svc[nm].overloads.forEach(function (ov) {
                        ov.implementation = function () {
                            L('PUBLISH.' + nm + ' called');
                            for (var a = 0; a < arguments.length; a++) {
                                var v = safe(arguments[a]);
                                // 如果是 PublishModel，尝试 dump 关键字段
                                if (v.indexOf('PublishModel') >= 0 || v.indexOf('VideoPublish') >= 0) {
                                    L('   arg' + a + '=' + trunc(v, 300));
                                }
                            }
                            return ov.apply(this, arguments);
                        };
                    });
                    L('hooked IAVPublishService.' + nm);
                }
            } catch (e) {}
        });
    } catch (e) { L('Svc err: ' + safe(e)); }

    // ---------- 4) 上传网络请求 AuthKey 端点 ----------
    try {
        var URL = Java.use('java.net.URL');
        var init = URL.$init.overload('java.lang.String');
        init.implementation = function (u) {
            if (u && /upload\/authkey|create\/aweme|aweme\/post|pre\/post\/check/i.test(u)) {
                L('UPLOAD-REQ: ' + trunc(u, 500));
            }
            return init.call(this, u);
        };
        L('hooked java.net.URL for upload endpoints');
    } catch (e) {}

    L('=== upload chain hooks ready. INJECT.enabled=' + INJECT.enabled + ' ===');
    send({ type: 'upload_ready', inject: INJECT.enabled });
});
