// forward_inject_frida.js —— Frida 版「只转发」注入，复刻 PublishForwardInjector(转发通道版.apk)
// 入口：hook com.bytedance.retrofit2.Retrofit.create() -> 拿返回 Proxy -> 用 ForwardHandler 替换 InvocationHandler
// 触发：ForwardHandler.invoke() 方法名含 createaweme -> 找 Map 参数 -> inject(map) 注入转发字段
// 关键：aweme_type 不写（服务端结算结果）；视频文件任意；只改发布参数 Map。
'use strict';
Java.perform(function () {
    var Proxy = Java.use('java.lang.reflect.Proxy');
    var IH = Java.use('java.lang.reflect.InvocationHandler');
    var StringCls = Java.use('java.lang.String');
    var HashMap = Java.use('java.util.HashMap');
    var FOS = Java.use('java.io.FileOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'fwd_inject_' + Process.id + '.log';

    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(StringCls.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 1000);

    // === 可配置：源作品信息（从抓包 body_1579 的 share_from 取）===
    var SHARE_AID = '7717278110958304123';
    var SHARE_MID = '';          // 源音乐 mid，留空则不注入 music_id
    var SHARE_UID = '';
    var SHARE_SECUID = '';
    var SHARE_NICK = '';
    var SHARE_CTIME = '';

    // ThreadLocal 防重入（复刻 Xposed isModifying）
    var modifying = Java.use('java.lang.ThreadLocal').$new();

    function put(map, k, v) { try { map.put(k, v); } catch (e) { log('PUT_ERR ' + k + ' ' + e); } }

    function inject(map) {
        try {
            put(map, 'is_share_post', '1');
            put(map, 'shoot_way', 'others_share');
            put(map, 'story_source_type', '3');
            put(map, 'share_from', SHARE_AID);
            if (SHARE_MID) {
                put(map, 'music_id', SHARE_MID);
                put(map, 'music_selected_from', 'others_share');
            }
            put(map, 'video_cnt', '1');
            put(map, 'pic_cnt', '0');
            put(map, 'tab_name', 'photo');
            put(map, 'item_share', '1');
            put(map, 'item_duet', '0');
            put(map, 'dont_share', '0');
            put(map, 'download_type', '0');
            put(map, 'is_story', '0');
            // interaction_stickers type=15 转发标志
            if (SHARE_UID && SHARE_SECUID && SHARE_NICK) {
                var extra = '{"secAuthorUid":"' + SHARE_SECUID + '","enter_from":"homepage_hot","authorUid":"' + SHARE_UID + '","creativeTime":"' + SHARE_CTIME + '"}';
                var stickers = '[{"type":15,"video_share_info":{"author_id":"' + SHARE_UID + '","author_name":"@' + SHARE_NICK + '","aweme_id":"' + SHARE_AID + '","extra":' + JSON.stringify(extra) + ',"sec_author_id":"' + SHARE_SECUID + '","share_from_key":"' + SHARE_AID + '","share_from_type":"1"}}]';
                put(map, 'interaction_stickers', stickers);
                put(map, 'sticker_text', '[{"type":4,"data":["@' + SHARE_NICK + '"]}]');
                put(map, 'related_review_content', '[{"biz":5,"content":"' + SHARE_NICK + '"}]');
            }
            var misc = '{"green_screen":0,"is_teen_video":0,"koi_fish":0,"video_tag":0,"music_begin_time":"0","mv_type":0,"original_gid_distance":1,"original_group_id":"' + SHARE_AID + '","vpa_info":{"show_info_bar_type":0,"show_opt_out_button":false}}';
            put(map, 'misc_info', misc);
            log('INJECT_OK keys=' + (function () { try { return map.size(); } catch (e) { return '?'; } })()
                + ' share_from=' + SHARE_AID + ' aweme_type_untouched');
        } catch (e) { log('INJECT_ERR ' + e); }
        flush();
    }

    // 注册 ForwardHandler（实现 InvocationHandler）
    var ForwardHandler = Java.registerClass({
        name: 'com.wb.ForwardHandler',
        implements: [IH],
        fields: { delegate: 'java.lang.Object', delegateIsHandler: 'boolean' },
        methods: {
            '$init': [{
                returnType: 'void',
                argumentTypes: ['java.lang.Object', 'boolean'],
                implementation: function (d, isH) { this.delegate = d; this.delegateIsHandler = isH; }
            }],
            invoke: [{
                returnType: 'java.lang.Object',
                argumentTypes: ['java.lang.Object', 'java.lang.reflect.Method', '[Ljava.lang.Object;'],
                implementation: function (proxy, method, args) {
                    try {
                        if (args !== null) {
                            var flag = modifying.get();
                            if (flag === null || flag === false) {
                                modifying.set(true);
                                try {
                                    var name = String(method.getName()).toLowerCase();
                                    if (name.indexOf('createaweme') >= 0 || name.indexOf('create_aweme') >= 0) {
                                        log('HIT method=' + method.getName() + ' args=' + args.length);
                                        for (var i = 0; i < args.length; i++) {
                                            var a = args[i];
                                            if (a === null) continue;
                                            var cn = '';
                                            try { cn = String(a.getClass().getName()); } catch (e) { }
                                            if (cn.indexOf('Map') >= 0 || cn.indexOf('HashMap') >= 0 || cn.indexOf('LinkedHashMap') >= 0) {
                                                inject(a);
                                                break;
                                            }
                                        }
                                    }
                                } finally { modifying.set(false); }
                            }
                        }
                    } catch (e) { log('INVOKE_ERR ' + e); }
                    // 调用原 handler
                    if (this.delegateIsHandler === true) {
                        return Java.cast(this.delegate, IH).invoke(proxy, method, args);
                    }
                    return method.invoke(this.delegate, args);
                }
            }]
        }
    });
    log('ForwardHandler registered'); flush();

    // hook Retrofit.create：拿返回 Proxy，替换 InvocationHandler
    try {
        var R = Java.use('com.bytedance.retrofit2.Retrofit');
        R.create.overloads.forEach(function (ov) {
            ov.implementation = function (arg) {
                var ret = ov.apply(this, arguments);
                try {
                    if (ret !== null && Proxy.isProxyClass(ret.getClass())) {
                        var h = Proxy.getInvocationHandler(ret);
                        var hcn = String(h.getClass().getName());
                        if (hcn.indexOf('ForwardHandler') < 0) {
                            var ifaces = ret.getClass().getInterfaces();
                            var ifaceNames = [];
                            for (var k = 0; k < ifaces.length; k++) ifaceNames.push(String(ifaces[k].getName()));
                            var newProxy = Proxy.newProxyInstance(ret.getClass().getClassLoader(), ifaces, ForwardHandler.$new(h, true));
                            log('WRAP iface=' + ifaceNames.join(','));
                            flush();
                            return newProxy;
                        }
                    }
                } catch (e) { log('CREATE_ERR ' + e); flush(); }
                return ret;
            };
        });
        log('Retrofit.create hooked'); flush();
    } catch (e) { log('HOOK_ERR ' + e); flush(); }

    send({ tag: 'FWD_INJECT_READY', aid: SHARE_AID });
});
