// probe_fwd_entry.js —— 只读探针：记录 Retrofit 代理的所有方法调用 + 参数 Map 发布特征
// 目的：证明 hook 入口能否拦截到发布调用；确定真实方法名/接口名；不改任何参数、不阻断请求。
'use strict';
Java.perform(function () {
    var Proxy = Java.use('java.lang.reflect.Proxy');
    var IH = Java.use('java.lang.reflect.InvocationHandler');
    var StringCls = Java.use('java.lang.String');
    var FOS = Java.use('java.io.FileOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'probe_fwd_' + Process.id + '.log';

    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(StringCls.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 1000);

    var modifying = Java.use('java.lang.ThreadLocal').$new();
    var PUB_KEYS = ['creation_source_from', 'video_cnt', 'pic_cnt', 'shoot_way', 'text_extra',
        'aweme_type', 'creation_id', 'upload_path', 'music_id', 'tab_name', 'item_comment',
        'item_share', 'dont_share', 'is_share_post', 'interaction_stickers', 'misc_info'];

    function mapInfo(obj) {
        try {
            var size = obj.size();
            var keys = [];
            var hit = 0;
            var it = obj.keySet().iterator();
            while (it.hasNext()) {
                var k = String(it.next());
                keys.push(k);
                if (PUB_KEYS.indexOf(k) >= 0) hit++;
            }
            return { size: size, hit: hit, keys: keys.slice(0, 24).join(',') };
        } catch (e) { return null; }
    }

    var ProbeHandler = Java.registerClass({
        name: 'com.wb.ProbeHandler',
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
                        var flag = modifying.get();
                        if (flag === null || flag === false) {
                            modifying.set(true);
                            try {
                                var mname = String(method.getName());
                                var decl = '';
                                try { decl = String(method.getDeclaringClass().getName()); } catch (e) { }
                                var mapCount = 0;
                                var bestHit = 0;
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
                                                log('CALL m=' + mname + ' iface=' + decl + ' argc=' + args.length
                                                    + ' arg' + i + '.' + cn + ' size=' + info.size
                                                    + ' pubHit=' + info.hit + ' keys=' + info.keys);
                                            }
                                            mapCount++;
                                        }
                                    }
                                }
                                if (mapCount === 0) {
                                    log('CALL m=' + mname + ' iface=' + decl + ' argc=' + (args ? args.length : 0) + ' noMap');
                                } else {
                                    var isPub = /creat.*aweme|aweme.*creat|publish/i.test(mname) || bestHit >= 3;
                                    log('SUMMARY m=' + mname + ' iface=' + decl + ' bestHit=' + bestHit + ' IS_PUBLISH=' + isPub);
                                    if (isPub) log('>>> PUBLISH_CANDIDATE <<< m=' + mname + ' iface=' + decl + ' bestHit=' + bestHit);
                                }
                            } finally { modifying.set(false); }
                        }
                    } catch (e) { log('INVOKE_ERR ' + e); }
                    if (this.delegateIsHandler === true) {
                        return Java.cast(this.delegate, IH).invoke(proxy, method, args);
                    }
                    return method.invoke(this.delegate, args);
                }
            }]
        }
    });
    log('ProbeHandler registered'); flush();

    try {
        var R = Java.use('com.bytedance.retrofit2.Retrofit');
        R.create.overloads.forEach(function (ov) {
            ov.implementation = function (arg) {
                var ret = ov.apply(this, arguments);
                try {
                    if (ret !== null && Proxy.isProxyClass(ret.getClass())) {
                        var h = Proxy.getInvocationHandler(ret);
                        var hcn = String(h.getClass().getName());
                        if (hcn.indexOf('ProbeHandler') < 0) {
                            var ifaces = ret.getClass().getInterfaces();
                            var names = [];
                            for (var k = 0; k < ifaces.length; k++) names.push(String(ifaces[k].getName()));
                            log('WRAP iface=' + names.join(','));
                            var np = Proxy.newProxyInstance(ret.getClass().getClassLoader(), ifaces, ProbeHandler.$new(h, true));
                            flush();
                            return np;
                        }
                    }
                } catch (e) { log('CREATE_ERR ' + e); flush(); }
                return ret;
            };
        });
        log('Retrofit.create hooked'); flush();
    } catch (e) { log('HOOK_ERR ' + e); flush(); }

    send({ tag: 'PROBE_fwd_READY' });
});
