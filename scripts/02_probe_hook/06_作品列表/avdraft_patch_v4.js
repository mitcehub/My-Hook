/*
 * AVDraftExtras 锚点验证 v4（决定性，全程只读业务、零发布）
 *
 * 背景：v3 实证发布参数里含 shootMode 的对象是 AVDraftExtras，不是 CreationDataOld。
 *   getF 用 getDeclaredField("shootMode") 取不到（hasShootMode=False），
 *   但 getDeclaredFields() 遍历能列出 shootMode —— 故 v4 改用遍历法定位字段。
 *
 * 目标：
 *  1) attach 时从堆枚举 AVDraftExtras，dump 全部关键字段值（quickShare, music, creationId, shootMode, publishStage）
 *  2) 主动：改堆实例 shootMode=SA(88888006)，主动 toJson，检查哨兵是否进序列化，恢复
 *  3) 入口：hook Gson.toJson，遇 AVDraftExtras 改 shootMode=SB(88888007)，二次序列化观察，恢复；返回原结果
 *
 * 业务零副作用：hook 返回 r0（原序列化结果）；所有字段改后恢复。
 */
'use strict';
var SA = 88888006;
var SB = 88888007;
var guard = false;
var seen = {};
var reported = 0;
var GSON = null;

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) + '…[len=' + s.length + ']' : s;
}
function log(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 2000) }); } catch (e) {} }
function res(tag, obj) { try { send({ type: 'RESULT', tag: tag, data: obj }); } catch (e) {} }

// 用 getDeclaredFields() 遍历找字段（规避 getDeclaredField 在此类的失败）
function findField(obj, name) {
    if (obj === null || obj === undefined) return undefined;
    try {
        var c = obj.getClass();
        while (c !== null) {
            try {
                var fs = c.getDeclaredFields();
                for (var i = 0; i < fs.length; i++) {
                    if (fs[i].getName() === name) {
                        fs[i].setAccessible(true);
                        return { f: fs[i], v: fs[i].get(obj) };
                    }
                }
            } catch (e) {}
            c = c.getSuperclass();
        }
    } catch (e) {}
    return undefined;
}
function dumpKeyFields(obj) {
    var out = {};
    var keys = /shootMode|creationId|publishStage|quickShare|origin|music|aweme|share|alienation|stage|pano|spherical/i;
    try {
        var c = obj.getClass();
        while (c !== null) {
            var fs = c.getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                var n = fs[i].getName();
                if (keys.test(n) && Object.keys(out).length < 40) {
                    try {
                        fs[i].setAccessible(true);
                        out[n] = S(fs[i].get(obj), 120);
                    } catch (e) { out[n] = '<ERR>'; }
                }
            }
            c = c.getSuperclass();
        }
    } catch (e) {}
    return out;
}

Java.perform(function () {
    var Integer = Java.use('java.lang.Integer');
    var boxA = Integer.valueOf(SA);
    var boxB = Integer.valueOf(SB);
    try { GSON = Java.use('com.google.gson.Gson').$new(); } catch (e) {}
    var G = Java.use('com.google.gson.Gson');

    // ===== (1)+(2) attach 时堆枚举主动验证 =====
    var tested = 0;
    try {
        Java.choose('com.ss.android.ugc.aweme.draft.model.AVDraftExtras', {
            onMatch: function (obj) {
                if (tested >= 4) return;
                tested++;
                try {
                    var addr = obj.hashCode();
                    var kf = dumpKeyFields(obj);
                    var smF = findField(obj, 'shootMode');
                    var old = smF ? smF.v : null;
                    var okSet = false, hasSentinel = false, snippet = '<none>';
                    if (smF) {
                        try { smF.f.set(obj, boxA); okSet = true; } catch (e) {}
                        if (GSON) {
                            var js = S(GSON.toJson(obj), 60000);
                            hasSentinel = js.indexOf(String(SA)) >= 0;
                            snippet = (js.match(/.{0,15}shootMode.{0,25}/) || ['<none>'])[0];
                        }
                        // 恢复
                        try { smF.f.set(obj, old); } catch (e) {}
                    }
                    res('AV', { addr: addr, oldShootMode: String(old), setOk: okSet,
                                hasSentinel: hasSentinel, snippet: snippet, keyFields: kf });
                } catch (e) { res('AV_ERR', { err: S(e, 200) }); }
            },
            onComplete: function () { log('AV', 'choose done, tested=' + tested); }
        });
    } catch (e) { log('AV', 'choose err ' + S(e, 200)); }

    // ===== (3) toJson 入口 patch：遇 AVDraftExtras 改 shootMode =====
    G.toJson.overloads.forEach(function (ov, idx) {
        ov.implementation = function () {
            var obj = arguments[0];
            var r0 = ov.apply(this, arguments);   // 业务真实结果
            if (guard) return r0;
            guard = true;
            try {
                var isAV = false, cn = '<nonjava>';
                try {
                    if (obj && obj.getClass) {
                        cn = obj.getClass().getName();
                        isAV = (cn.indexOf('AVDraftExtras') >= 0);
                    }
                } catch (e) {}
                if (isAV) {
                    var smF = findField(obj, 'shootMode');
                    if (smF) {
                        var sig = idx + '|' + cn;
                        if (!seen[sig] && reported < 10) {
                            seen[sig] = 1; reported++;
                            var s0 = S(r0, 60000);
                            var before = (s0.match(/"shootMode"\s*:\s*(-?\d+|"[^"]*")/g) || []).slice(0, 3);
                            var hit = false, snip = '', after = [];
                            try {
                                var old = smF.v;
                                smF.f.set(obj, boxB);                   // patch
                                var r1 = ov.apply(this, arguments);     // 观察用二次序列化
                                var s1 = S(r1, 60000);
                                hit = s1.indexOf(String(SB)) >= 0;
                                snip = (s1.match(/.{0,12}88888007.{0,12}/) || [''])[0];
                                after = (s1.match(/"shootMode"\s*:\s*(-?\d+|"[^"]*")/g) || []).slice(0, 3);
                                smF.f.set(obj, old);                    // 恢复
                            } catch (e) { res('PATCH_ERR', { err: S(e, 200) }); }
                            res('PATCH', { ov: idx, cls: cn, before: before, after: after,
                                           hit: hit, snippet: snip });
                        }
                    }
                }
            } catch (e) { res('ERR', { err: S(e, 200) }); }
            guard = false;
            return r0;
        };
    });
    send({ type: 'READY', SA: SA, SB: SB });
});
