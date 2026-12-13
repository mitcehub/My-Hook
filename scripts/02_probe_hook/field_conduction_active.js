/*
 * 字段传导主动验证（不依赖 UI 触发，attach 即执行，全程只读反射+序列化，绝不发布）
 *
 * 回答两个决定性问题：
 *  (A) 改对 CD 实例后，shootMode 到底会不会进 Gson 序列化？
 *      -> Java.choose 找堆里所有 CD/PublishModel，改 shootMode=哨兵，主动 Gson.toJson，检查输出。
 *         若 hasSentinel=true -> 字段本身可被序列化，问题只是"实例选错"；
 *         若 false -> Gson 根本不序列化该字段（transient/adapter 排除），改实例也没用。
 *  (B) 在 Gson.toJson(obj) 入口直接改 obj 字段，能否控制序列化输出？
 *      -> hook toJson，入口改 arguments[0] 的 shootMode=哨兵2，apply 后检查，随后恢复原值。
 *         若命中 -> 注入锚点应放在 toJson 入口（真实待序列化对象）。
 *
 * 两个哨兵区分：(A)=88888003 (B)=88888004
 */
'use strict';
var SA = 88888003;
var SB = 88888004;
var GSON = null;
var Integer = null;

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) + '…[len=' + s.length + ']' : s;
}
function log(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 3000) }); } catch (e) {} }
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
function setF(obj, name, val) {
    var s = getF(obj, name);
    if (!s) return false;
    try { s.f.set(obj, val); return true; } catch (e) { return false; }
}

Java.perform(function () {
    Integer = Java.use('java.lang.Integer');
    try { GSON = Java.use('com.google.gson.Gson').$new(); } catch (e) { log('INIT', 'gson err ' + S(e, 200)); }
    var boxA = Integer.valueOf(SA), boxB = Integer.valueOf(SB);
    log('INIT', 'active verify start SA=' + SA + ' SB=' + SB);

    // ===== (A) 主动：找所有 CD，改 shootMode=SA，主动序列化，检查，恢复 =====
    var tested = 0;
    function activeTest(cd, tag) {
        if (tested >= 6) return;
        tested++;
        try {
            var smS = getF(cd, 'shootModel');
            var sm = smS ? smS.v : null;
            var addr = cd.hashCode();
            var cls = cd.getClass().getName();
            if (!sm) { res('A_NOSM', { tag: tag, addr: addr, cls: cls }); return; }
            var mS = getF(sm, 'shootMode');
            var oldVal = mS ? mS.v : null;
            var ok = setF(sm, 'shootMode', boxA);
            var js = GSON !== null ? S(GSON.toJson(cd), 30000) : '<no gson>';
            var has = js.indexOf(String(SA)) >= 0;
            // 恢复
            if (mS) { try { mS.f.set(sm, oldVal); } catch (e) {} }
            res('A_RESULT', {
                tag: tag, addr: addr, cls: cls,
                smClass: sm.getClass().getName(),
                oldShootMode: String(oldVal), setOk: ok,
                hasSentinelInSerialization: has,
                serialLen: js.length,
                shootModeSnippet: (js.match(/.{0,20}shootMode.{0,20}/) || ['<none>'])[0]
            });
        } catch (e) { res('A_ERR', { tag: tag, err: S(e, 300) }); }
    }

    // 从 PublishModel 拿 CD
    try {
        Java.choose('com.ss.android.ugc.aweme.shortvideo.publish.PublishModel', {
            onMatch: function (pm) {
                var cdS = getF(pm, 'LJIIIIZZ');
                var cd = cdS ? cdS.v : null;
                if (cd) activeTest(cd, 'from_PM@' + pm.hashCode());
            },
            onComplete: function () { log('A', 'PM choose done, tested=' + tested); }
        });
    } catch (e) { log('A', 'PM choose err ' + S(e, 200)); }

    // 直接枚举 CD 类（常见映射）
    ['X.0HJx'].forEach(function (cn) {
        try {
            Java.choose(cn, {
                onMatch: function (cd) { activeTest(cd, 'heap_' + cn); },
                onComplete: function () { log('A', cn + ' choose done, tested=' + tested); }
            });
        } catch (e) { log('A', cn + ' choose err ' + S(e, 200)); }
    });

    // ===== (B) toJson 入口直接改 obj，控制序列化输出 =====
    try {
        var G = Java.use('com.google.gson.Gson');
        G.toJson.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var obj = arguments[0];
                var restore = null;
                try {
                    if (obj && obj.getClass && typeof obj.getClass === 'function') {
                        // 只处理像发布参数对象的大对象：含 shootModel 字段
                        var smS = getF(obj, 'shootModel');
                        if (smS && smS.v) {
                            var mS = getF(smS.v, 'shootMode');
                            if (mS) {
                                restore = { f: mS.f, sm: smS.v, old: mS.v };
                                mS.f.set(smS.v, boxB);
                            }
                        }
                    }
                } catch (e) {}
                var r = ov.apply(this, arguments);
                try {
                    if (restore) {
                        var s = S(r, 30000);
                        if (s.indexOf(String(SB)) >= 0) {
                            res('B_HIT', { overload: idx, objClass: obj.getClass().getName(), sentinel: SB });
                        }
                        restore.f.set(restore.sm, restore.old);
                    }
                } catch (e) {}
                return r;
            };
        });
        log('B', 'toJson hooked for entry-patch, overloads=' + G.toJson.overloads.length);
    } catch (e) { log('B', 'hook err ' + S(e, 200)); }

    send({ type: 'READY', SA: SA, SB: SB });
});
