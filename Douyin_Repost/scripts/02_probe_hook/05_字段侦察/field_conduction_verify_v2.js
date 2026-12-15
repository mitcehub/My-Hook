/*
 * 字段传导验证 v2 —— 对象身份判定
 * 问题：v1 中 PublishModel.$init 写入 shootMode=88888001 成功，
 *       但 Gson 序列化的 CD 里 shootMode 仍为 0。
 * 判定两种可能：
 *   (A) 写入的 CD 与序列化的 CD 是不同实例
 *   (B) 字段路径不对（序列化的 shootMode 来自别的对象）
 *
 * 方法：写入哨兵后，立即主动 gson.toJson(该CD) 并 dump。
 *   若主动序列化含 88888001 -> 写入对象本身带哨兵，序列化 observed 的是另一个 CD（实例不同）
 *   若主动序列化也不含 -> 字段路径不对（改的字段不参与序列化）
 *
 * 全程只读反射 + 序列化，绝不点发布。
 */
'use strict';
var SENTINEL = 88888002;
var GSON = null;
var Integer = null;
var dumped = 0;

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) + '…[len=' + s.length + ']' : s;
}
function log(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 3000) }); } catch (e) {} }
function dump(tag, text) { try { send({ type: 'GSON', tag: tag, text: S(text, 30000) }); } catch (e) {} }
function fval(obj, name) {
    try { var f = obj.getClass().getDeclaredField(name); f.setAccessible(true); return f.get(obj); }
    catch (e) { return undefined; }
}
function fset(obj, name, val) {
    try { var f = obj.getClass().getDeclaredField(name); f.setAccessible(true); f.set(obj, val); return true; }
    catch (e) { return false; }
}

Java.perform(function () {
    Integer = Java.use('java.lang.Integer');
    try { GSON = Java.use('com.google.gson.Gson').$new(); log('INIT','gson instance created'); }
    catch (e) { log('INIT','gson new err=' + S(e,200)); }
    var sb = Integer.valueOf(SENTINEL);

    try {
        var P = Java.use('com.ss.android.ugc.aweme.shortvideo.publish.PublishModel');
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var ret = ov.apply(this, arguments);
                try {
                    var fields = this.getClass().getDeclaredFields();
                    var cd = null, cdField = '';
                    for (var i = 0; i < fields.length; i++) {
                        try {
                            fields[i].setAccessible(true);
                            var v = fields[i].get(this);
                            if (v === null) continue;
                            var cn = v.getClass().getName();
                            if (cn.indexOf('0HJx') >= 0 || cn.indexOf('CreationData') >= 0) {
                                cd = v; cdField = fields[i].getName(); break;
                            }
                        } catch (e) {}
                    }
                    if (cd !== null && dumped < 3) {
                        dumped++;
                        log('CD_ID', 'addr=' + cd.hashCode() + ' viaField=' + cdField + ' type=' + cd.getClass().getName());
                        var sm = fval(cd, 'shootModel') !== undefined ? fval(cd,'shootModel') : fval(cd, 'shootModel');
                        if (sm === undefined || sm === null) sm = fval(cd, 'shootModel');
                        // 正确的字段名是 shootModel（从 creation_key_dump 确认）
                        sm = fval(cd, 'shootModel');
                        log('FIELD', 'shootModel=' + (sm ? sm.getClass().getName() : 'null'));
                        if (sm !== undefined && sm !== null) {
                            var before = fval(sm, 'shootMode');
                            var ok = fset(sm, 'shootMode', sb);
                            var after = fval(sm, 'shootMode');
                            log('SET', 'shootMode before=' + before + ' ok=' + ok + ' after=' + after);
                            // 主动序列化该 CD
                            if (GSON !== null) {
                                try {
                                    var js = GSON.toJson(cd);
                                    dump('CD_SELF_SERIALIZE#' + dumped, js);
                                    log('SELF_CHECK', 'self serialize contains sentinel=' + (String(js).indexOf(String(SENTINEL))>=0));
                                } catch (e) { log('SELF_ERR', S(e,200)); }
                            }
                        }
                    }
                } catch (e) { log('ERR', S(e,300)); }
                return ret;
            };
        });
        log('INIT','PublishModel hooked');
    } catch (e) { log('INIT','PM hook err='+S(e,200)); }

    // 被动捕获的序列化，检查哨兵
    try {
        var G = Java.use('com.google.gson.Gson');
        G.toJson.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try {
                    var s = S(r, 30000);
                    if (s.indexOf(String(SENTINEL))>=0) {
                        log('PASSIVE_HIT','sentinel in passive gson# '+idx);
                        dump('PASSIVE_SENTINEL#'+idx, s);
                    }
                } catch(e){}
                return r;
            };
        });
    } catch(e){}

    send({ type:'READY', sentinel:SENTINEL });
});
