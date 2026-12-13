// probe_fwd_entry_v2.js —— 只读探针 v2
// 方案：hook Retrofit.create -> 拿到返回 Proxy 的 InvocationHandler 实例 -> 直接 hook 该 handler 类的 invoke()
// 避免 newProxyInstance 替换（Frida 下易报 not a function）。不改参数、不阻断请求。
'use strict';
Java.perform(function () {
    var StringCls = Java.use('java.lang.String');
    var FOS = Java.use('java.io.FileOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'probe_fwd_v2_' + Process.id + '.log';

    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(StringCls.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 1000);

    var PUB_KEYS = ['creation_source_from', 'video_cnt', 'pic_cnt', 'shoot_way', 'text_extra',
        'aweme_type', 'creation_id', 'upload_path', 'music_id', 'tab_name', 'item_comment',
        'item_share', 'dont_share', 'is_share_post', 'interaction_stickers', 'misc_info'];

    function mapInfo(obj) {
        try {
            var size = obj.size();
            var keys = [], hit = 0;
            var it = obj.keySet().iterator();
            while (it.hasNext()) {
                var k = String(it.next());
                keys.push(k);
                if (PUB_KEYS.indexOf(k) >= 0) hit++;
            }
            return { size: size, hit: hit, keys: keys.slice(0, 24).join(',') };
        } catch (e) { return null; }
    }

    var hookedHandlers = {};
    function hookHandlerClass(hcn, hObj) {
        if (hookedHandlers[hcn]) return;
        hookedHandlers[hcn] = 1;
        try {
            var H = Java.use(hcn);
            var invokes = H.invoke;
            if (!invokes) { log('NO_INVOKE ' + hcn); flush(); return; }
            invokes.overloads.forEach(function (ov) {
                ov.implementation = function (proxy, method, args) {
                    try {
                        var mname = String(method.getName());
                        var decl = '';
                        try { decl = String(method.getDeclaringClass().getName()); } catch (e) { }
                        var bestHit = 0, mapN = 0;
                        if (args !== null) {
                            for (var i = 0; i < args.length; i++) {
                                var a = args[i];
                                if (a === null) continue;
                                var cn = '';
                                try { cn = String(a.getClass().getName()); } catch (e) { }
                                if (cn.indexOf('Map') >= 0) {
                                    var info = mapInfo(a);
                                    if (info) {
                                        if (info.hit > bestHit) bestHit = info.hit;
                                        log('CALL h=' + hcn + ' m=' + mname + ' iface=' + decl
                                            + ' arg' + i + '.' + cn + ' size=' + info.size
                                            + ' pubHit=' + info.hit);
                                        if (info.hit >= 1) log('  KEYS ' + info.keys);
                                    }
                                    mapN++;
                                }
                            }
                        }
                        var isPub = /creat.*aweme|aweme.*creat|publish/i.test(mname) || bestHit >= 3;
                        if (isPub) log('>>> PUBLISH_CANDIDATE <<< h=' + hcn + ' m=' + mname + ' iface=' + decl + ' bestHit=' + bestHit);
                        else if (mapN === 0) log('CALL h=' + hcn + ' m=' + mname + ' iface=' + decl + ' noMap');
                    } catch (e) { log('INVOKE_ERR ' + hcn + ' ' + e); }
                    return ov.apply(this, arguments);
                };
            });
            log('HOOKED_HANDLER ' + hcn + ' overloads=' + invokes.overloads.length); flush();
        } catch (e) { log('HOOK_HANDLER_ERR ' + hcn + ' ' + e); flush(); }
    }

    try {
        var Proxy = Java.use('java.lang.reflect.Proxy');
        var R = Java.use('com.bytedance.retrofit2.Retrofit');
        R.create.overloads.forEach(function (ov) {
            ov.implementation = function (arg) {
                var ret = ov.apply(this, arguments);
                try {
                    var isp = false;
                    try { isp = Proxy.isProxyClass(ret.getClass()); } catch (e) { log('E_isProxy ' + e); }
                    if (isp) {
                        var h = null;
                        try { h = Proxy.getInvocationHandler(ret); } catch (e) { log('E_getHandler ' + e); }
                        if (h !== null) {
                            var hcn = '';
                            try { hcn = String(h.getClass().getName()); } catch (e) { log('E_hcn ' + e); }
                            log('PROXY iface=' + (function () { try { return String(arg.getName()); } catch (e) { return '?'; } })()
                                + ' handler=' + hcn);
                            hookHandlerClass(hcn, h);
                        }
                    }
                } catch (e) { log('CREATE_ERR ' + e); }
                flush();
                return ret;
            };
        });
        log('Retrofit.create hooked overloads=' + R.create.overloads.length); flush();
    } catch (e) { log('SETUP_ERR ' + e + ' STACK=' + e.stack); flush(); }

    send({ tag: 'PROBE_v2_READY' });
});
