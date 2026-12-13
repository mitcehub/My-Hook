// 只读探针：hook 所有 Retrofit.create()，打印被创建的 API 接口类全名 + 方法名
// 目的：定位 40.6 的发布 API 接口类（含 create/aweme 的那个），验证 PublishForwardInjector 的 hook 入口
'use strict';
Java.perform(function () {
    var seen = {};
    function hookRetrofit(clsName) {
        try {
            var R = Java.use(clsName);
            var creates = R.class.getDeclaredMethods();
            var n = 0;
            for (var i = 0; i < creates.length; i++) {
                if (creates[i].getName() !== 'create') continue;
                n++;
            }
            if (n === 0) { send({ tag: 'NO_CREATE', cls: clsName }); return; }
            R.create.overloads.forEach(function (ov) {
                ov.implementation = function (arg) {
                    var ret = ov.apply(this, arguments);
                    try {
                        var cn = '';
                        try { cn = String(arg.getName ? arg.getName() : arg.getClass().getName()); } catch (e) { cn = String(arg); }
                        if (!seen[cn]) {
                            seen[cn] = 1;
                            var methods = [];
                            try {
                                var ms = arg.getDeclaredMethods();
                                for (var j = 0; j < ms.length && j < 40; j++) methods.push(ms[j].getName());
                            } catch (e) { }
                            var interesting = methods.filter(function (m) {
                                return /aweme|create|publish|story|share/i.test(m);
                            });
                            send({ tag: 'API', cls: clsName, iface: cn, methods: methods.length, hit: interesting });
                        }
                    } catch (e) { }
                    return ret;
                };
            });
            send({ tag: 'HOOKED', cls: clsName, overloads: R.create.overloads.length });
        } catch (e) { send({ tag: 'ERR', cls: clsName, e: String(e).slice(0, 140) }); }
    }
    // 40.6 已知 retrofit 包
    hookRetrofit('com.bytedance.retrofit2.Retrofit');
    // 广谱：枚举已加载类里名字含 Retrofit 的
    try {
        Java.enumerateLoadedClasses({
            onMatch: function (name) {
                if (/retrofit2\/Retrofit$/.test(name) && name !== 'com.bytedance.retrofit2.Retrofit') {
                    hookRetrofit(name.replace(/\//g, '.'));
                }
            },
            onComplete: function () { }
        });
    } catch (e) { }
    send({ tag: 'READY' });
});
