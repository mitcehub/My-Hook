/*
 * 最后一次锚点定位：dump Gson.toJson 传入对象的真实类名
 * 目标：找到"序列化结果里含 shootMode 键"时，obj 到底是什么类
 * 全程只读，绝不发布
 */
'use strict';
function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) + '…' : s;
}
function r(tag, msg) { try { send({ type: 'TOJ', tag: tag, msg: S(msg, 2000) }); } catch (e) {} }

Java.perform(function () {
    var G = Java.use('com.google.gson.Gson');
    var seen = {};
    var reported = 0;
    G.toJson.overloads.forEach(function (ov, idx) {
        ov.implementation = function () {
            var obj = arguments[0];
            var r0 = ov.apply(this, arguments);
            try {
                var s = S(r0, 40000);
                // 只关心"序列化结果含 shootMode 或 creationId"的发布参数对象
                if (/\bshootMode\b|creationId|extraParams/.test(s)) {
                    var cn = '<nonjava>';
                    try { if (obj && obj.getClass) cn = obj.getClass().getName(); } catch (e) {}
                    var key = idx + '|' + cn;
                    if (!seen[key] && reported < 40) {
                        seen[key] = 1; reported++;
                        // 检查 obj 能否反射到 shootModel / shootMode
                        var hasShootModel = false, hasShootMode = false;
                        try {
                            if (obj && obj.getClass) {
                                var fs = obj.getClass().getDeclaredFields();
                                for (var i=0;i<fs.length;i++){
                                    var fn = fs[i].getName();
                                    if (fn === 'shootModel') hasShootModel = true;
                                    if (fn === 'shootMode') hasShootMode = true;
                                }
                            }
                        } catch(e){}
                        // 序列化里 shootMode 的实际值
                        var smVals = (s.match(/"shootMode"\s*:\s*(-?\d+|"[^"]*")/g)||[]).slice(0,4);
                        r('OBJ', 'ov=' + idx + ' class=' + cn + ' hasShootModelField=' + hasShootModel +
                          ' hasShootModeField=' + hasShootMode + ' serShootMode=' + JSON.stringify(smVals) +
                          ' len=' + s.length);
                    }
                }
            } catch (e) {}
            return r0;
        };
    });
    r('INIT', 'tojson object dump installed');
    send({ type: 'READY' });
});
