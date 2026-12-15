// 抓 TTNet 请求 URL（含 device_id 等公共参数）；顺便探测 device_id 提供者
'use strict';
Java.perform(function () {
    // 1) HttpRequestInfo 构造里找 URL
    try {
        var H = Java.use('com.bytedance.ttnet.http.HttpRequestInfo');
        H.$init.overloads.forEach(function (ctor) {
            ctor.implementation = function () {
                var r = ctor.apply(this, arguments);
                try {
                    var f = this.getClass().getDeclaredField('mUrlString');
                    f.setAccessible(true);
                    var u = String(f.get(this));
                    if (u && u.indexOf('aweme/v1') >= 0) send({ tag: 'TT_URL', u: u.slice(0, 600) });
                } catch (e) { }
                return r;
            };
        });
        send({ tag: 'OK_HRI' });
    } catch (e) { send({ tag: 'ERR_HRI', e: String(e).slice(0, 120) }); }

    // 2) 探测 device_id 静态 API
    var probes = [
        ['com.ss.android.deviceregister.DeviceRegisterManager', 'getDeviceId'],
        ['com.ss.android.common.applog.AppLog', 'getDeviceId'],
        ['com.bytedance.applog.AppLog', 'getDeviceId'],
        ['com.ss.android.ugc.aweme.utils.DeviceUtils', 'getDeviceId'],
        ['com.ss.android.ugc.aweme.utils.AppLogUtil', 'getDeviceId']
    ];
    probes.forEach(function (p) {
        try {
            var C = Java.use(p[0]);
            var m = C[p[1]];
            if (!m) { send({ tag: 'P_NOM', c: p[0] }); return; }
            var ovs = m.overloads;
            ovs.forEach(function (ov) {
                try {
                    var v = ov.invoke(null);
                    send({ tag: 'P_OK', c: p[0] + '.' + p[1], n: ov.argumentTypes.length, v: String(v) });
                } catch (e) {
                    send({ tag: 'P_INV_ERR', c: p[0] + '.' + p[1], n: ov.argumentTypes.length, e: String(e).slice(0, 100) });
                }
            });
        } catch (e) { send({ tag: 'P_ERR', c: p[0], e: String(e).slice(0, 100) }); }
    });
    send({ tag: 'READY' });
});
