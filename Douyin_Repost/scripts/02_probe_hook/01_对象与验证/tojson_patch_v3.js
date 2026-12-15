/*
 * toJson 入口锚点合一验证 v3（全程只读业务、零发布）
 *
 * 一次性回答三个问题：
 *  1) 业务发布流程里，序列化结果含 shootMode/creationId 时，传入 Gson.toJson 的 obj 究竟是什么类？
 *  2) 该 obj 能否反射到 shootModel.shootMode？
 *  3) 在 toJson 入口改 obj.shootMode=哨兵，序列化输出是否随之改变？（入口 patch 是否可控）
 *
 * 副作用控制：hook 内先 ov.apply 得业务真实结果 r0 并【返回 r0】；
 *   patch 观察用第二次 ov.apply（仅本地观察，不返回给业务），随后立即恢复字段。
 *   业务链路看到的字段值与序列化结果完全不变。
 *
 * 哨兵 SB=88888004
 */
'use strict';
var SB = 88888004;
var guard = false;
var seen = {};
var reported = 0;

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) + '…[len=' + s.length + ']' : s;
}
function log(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 2000) }); } catch (e) {} }
function res(tag, obj) { try { send({ type: 'RESULT', tag: tag, data: obj }); } catch (e) {} }
function getF(obj, name) {
    if (obj === null || obj === undefined) return undefined;
    try {
        var c = obj.getClass();
        while (c !== null) {
            try {
                var f = c.getDeclaredField(name);
                f.setAccessible(true);
                return { f: f, v: f.get(obj) };
            } catch (e) { c = c.getSuperclass(); }
        }
    } catch (e) {}
    return undefined;
}
function fieldNames(obj, lim) {
    var out = [];
    try {
        var c = obj.getClass();
        while (c !== null && out.length < lim) {
            var fs = c.getDeclaredFields();
            for (var i = 0; i < fs.length && out.length < lim; i++) {
                var n = fs[i].getName();
                if (/shoot|music|creation|aweme|story|share|extra|stage/i.test(n)) out.push(n);
            }
            c = c.getSuperclass();
        }
    } catch (e) {}
    return out;
}

Java.perform(function () {
    var Integer = Java.use('java.lang.Integer');
    var boxB = Integer.valueOf(SB);
    var G = Java.use('com.google.gson.Gson');
    var ovCount = G.toJson.overloads.length;
    log('INIT', 'toJson entry verify v3, overloads=' + ovCount + ' SB=' + SB);

    G.toJson.overloads.forEach(function (ov, idx) {
        ov.implementation = function () {
            var obj = arguments[0];
            // 业务真实结果，原样返回
            var r0 = ov.apply(this, arguments);
            if (guard) return r0;
            guard = true;
            try {
                var s = S(r0, 60000);
                if (/shootMode|creationId|extraParams|"stage"/.test(s)) {
                    var cn = '<nonjava>';
                    try { if (obj && obj.getClass) cn = obj.getClass().getName(); } catch (e) {}
                    var smVals = (s.match(/"shootMode"\s*:\s*(-?\d+|"[^"]*")/g) || []).slice(0, 6);
                    var sig = idx + '|' + cn + '|' + smVals.join(',');
                    var first = !seen[sig];
                    if (first && reported < 30) {
                        seen[sig] = 1; reported++;
                        var smS = getF(obj, 'shootModel');
                        var sm = smS ? smS.v : null;
                        var mS = sm ? getF(sm, 'shootMode') : null;
                        var names = (obj && obj.getClass) ? fieldNames(obj, 24) : [];
                        res('TOJ', {
                            ov: idx, cls: cn, len: s.length,
                            serShootMode: smVals,
                            hasShootModel: !!sm, hasShootMode: !!mS,
                            keyFields: names
                        });
                    }
                    // 入口 patch 端到端：仅当能拿到 shootMode 字段时做一次观察
                    if (mS && first) {
                        var patchHit = false, patchSnip = '';
                        try {
                            var old = mS.v;
                            mS.f.set(sm, boxB);                 // patch
                            var r1 = ov.apply(this, arguments); // 观察用二次序列化
                            var s1 = S(r1, 60000);
                            patchHit = s1.indexOf(String(SB)) >= 0;
                            patchSnip = (s1.match(/.{0,12}88888004.{0,12}/) || [''])[0];
                            mS.f.set(sm, old);                  // 立即恢复
                            res('PATCH', {
                                ov: idx, cls: cn, hit: patchHit,
                                snippet: patchSnip, restored: String(getF(sm, 'shootMode').v)
                            });
                        } catch (e) {
                            res('PATCH_ERR', { ov: idx, cls: cn, err: S(e, 200) });
                            try { mS.f.set(sm, mS.v); } catch (e2) {}
                        }
                    }
                }
            } catch (e) { res('ERR', { err: S(e, 200) }); }
            guard = false;
            return r0;
        };
    });
    send({ type: 'READY', ov: ovCount, SB: SB });
});
