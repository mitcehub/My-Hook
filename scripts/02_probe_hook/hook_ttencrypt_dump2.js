/* 反射式抓取 ttEncrypt/LIZ 全部重载的真实入参与返回 */
function L(s) { console.log('[TTENC] ' + s); }
function desc(v) {
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    var t = typeof v;
    if (t === 'string' || t === 'number' || t === 'boolean') return t + ':' + String(v).slice(0, 160);
    try {
        var cls = v.getClass ? v.getClass().getName() : t;
        if (String(cls).indexOf('[B') === 0) {
            var s = '', n = Math.min(v.length, 80);
            for (var i = 0; i < n; i++) s += ('0' + (v[i] & 0xff).toString(16)).slice(-2);
            return '[B(' + v.length + ')=' + s;
        }
        return cls + ':' + String(v).slice(0, 160);
    } catch (e) { return t + ':' + String(v).slice(0, 100); }
}
Java.perform(function () {
    try {
        var EU = Java.use('com.bytedance.frameworks.encryptor.EncryptorUtil');
        ['ttEncrypt', 'LIZ'].forEach(function (mn) {
            try {
                EU[mn].overloads.forEach(function (ol, idx) {
                    ol.implementation = function () {
                        var args = [];
                        for (var q = 0; q < arguments.length; q++) args.push(desc(arguments[q]));
                        L(mn + '#' + idx + '(' + args.join(', ') + ')');
                        var r = ol.apply(this, arguments);
                        L(mn + '#' + idx + ' RET=' + desc(r));
                        return r;
                    };
                });
                L('HOOK_OK ' + mn + ' overloads=' + EU[mn].overloads.length);
            } catch (e) { L('HOOKERR ' + mn + ' ' + String(e).slice(0, 100)); }
        });
    } catch (e) { L('CLASS_ERR ' + String(e).slice(0, 100)); }
    L('=== READY ===');
});
