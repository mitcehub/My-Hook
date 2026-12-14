/*
 * 字段传导验证（0→1 决定性实验，全程只读，绝不点发布）
 * 目的：验证 CreationDataOld 的可写字段是否真的传导进入 create/aweme 发布请求对象
 *
 * 方法：
 *   1) hook PublishModel.$init -> 反射拿 CreationDataOld，在关键字段打唯一哨兵值
 *      shootMode  = 88888001 (Integer) —— 自然流程绝不可能出现的值
 *      originTextModel 里的文本也打哨兵（若能定位）
 *   2) hook Gson.toJson -> 抓所有疑似发布参数对象的序列化 JSON
 *   3) 检查序列化输出里是否出现哨兵数字 88888001
 *
 * 判据：
 *   - 哨兵出现在 GSON 输出 -> 字段传导成立（写进内存 = 进入请求对象）
 *   - 哨兵从未出现 -> 字段传导不成立（注入不进入发布请求，需下移 hook 点）
 *
 * 安全：只 hook、只反射读写、只序列化读取；不调用任何发布/提交方法。
 */
'use strict';

var SENTINEL = 88888001;
var Integer = null;
var hitCount = 0;

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) + '…[len=' + s.length + ']' : s;
}
function log(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 3000) }); } catch (e) {} }
function dump(tag, text) { try { send({ type: 'GSON', tag: tag, text: S(text, 30000) }); } catch (e) {} }

// 反射读字段
function fval(obj, name) {
    try {
        var c = obj.getClass();
        var f = c.getDeclaredField(name);
        f.setAccessible(true);
        return f.get(obj);
    } catch (e) { return undefined; }
}
// 反射写字段（Integer 装箱）
function fset(obj, name, val) {
    try {
        var c = obj.getClass();
        var f = c.getDeclaredField(name);
        f.setAccessible(true);
        f.set(obj, val);
        return true;
    } catch (e) { return false; }
}

Java.perform(function () {
    Integer = Java.use('java.lang.Integer');
    var sentinelBox = Integer.valueOf(SENTINEL);
    log('INIT', 'field conduction verify installed, SENTINEL=' + SENTINEL + ' boxClass=' + sentinelBox.getClass().getName());

    // ===== 1) PublishModel.$init: 拿 CreationDataOld 打哨兵 =====
    try {
        var P = Java.use('com.ss.android.ugc.aweme.shortvideo.publish.PublishModel');
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var ret = ov.apply(this, arguments);
                try {
                    // 反射找 CreationDataOld 引用字段（LJIIIIZZ 及其别名）
                    var fields = this.getClass().getDeclaredFields();
                    var cd = null;
                    for (var i = 0; i < fields.length; i++) {
                        try {
                            fields[i].setAccessible(true);
                            var v = fields[i].get(this);
                            if (v === null) continue;
                            var cn = v.getClass().getName();
                            // CreationDataOld 是 X.0HJx（40.6 映射），按字段类型名匹配
                            if (cn.indexOf('0HJx') >= 0 || cn.indexOf('CreationData') >= 0) {
                                cd = v;
                                log('PM.$init#' + idx, 'CD found via field=' + fields[i].getName() + ' type=' + cn);
                                break;
                            }
                        } catch (e) {}
                    }
                    if (cd === null) {
                        log('PM.$init#' + idx, 'CD not found; fields=' + fields.length);
                    } else {
                        // 打哨兵到 shootModel.shootMode
                        var sm = fval(cd, 'shootModel');
                        if (sm !== undefined && sm !== null) {
                            var before = fval(sm, 'shootMode');
                            var ok = fset(sm, 'shootMode', sentinelBox);
                            var after = fval(sm, 'shootMode');
                            log('SENTINEL_SET', 'shootModel.shootMode before=' + before + ' setOk=' + ok + ' after=' + after);
                        } else {
                            log('SENTINEL_SET', 'shootModel null, skip');
                        }
                        // 也打到 CD 顶层可能的 mark 字段（若有 int 型），记录全部可读 int 字段
                    }
                } catch (e) { log('PM.$init#' + idx, 'err=' + S(e, 300)); }
                return ret;
            };
        });
        log('INIT', 'PublishModel.$init hooked overloads=' + P.$init.overloads.length);
    } catch (e) { log('INIT', 'PublishModel hook err=' + S(e, 300)); }

    // ===== 2) Gson.toJson: 抓发布参数对象序列化，检测哨兵 =====
    try {
        var G = Java.use('com.google.gson.Gson');
        G.toJson.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try {
                    var s = S(r, 30000);
                    // 宽松过滤：疑似发布参数（含 creation/story/video/shoot/text_info 等）
                    if (s.length > 80 && /creation|creationId|shoot_way|text_info|story|aweme|video|music|extraParams|extra_params/i.test(s)) {
                        var hasSentinel = s.indexOf(String(SENTINEL)) >= 0;
                        if (hasSentinel) hitCount++;
                        dump('GSON#' + idx + (hasSentinel ? ' ***SENTINEL_HIT***' : ''), s);
                        if (hasSentinel) {
                            log('SENTINEL_HIT', '!!! 哨兵 ' + SENTINEL + ' 出现在 Gson.toJson 输出，字段传导成立 !!! hitCount=' + hitCount);
                        }
                    }
                } catch (e) {}
                return r;
            };
        });
        log('INIT', 'Gson.toJson hooked overloads=' + G.toJson.overloads.length);
    } catch (e) { log('INIT', 'Gson hook err=' + S(e, 300)); }

    send({ type: 'READY', sentinel: SENTINEL });
});
