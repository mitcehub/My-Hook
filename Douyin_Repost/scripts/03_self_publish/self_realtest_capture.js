/*
 * 真号发布参数抓取 + 发布阻断（防真实发出）
 * 目标：抓 X.0HTf.LIZ(LinkedHashMap) 四方法提交前的完整发布参数 Map 真实值
 * 安全：BLOCK=true 时，抓到参数后立即 throw 阻断发布，作品绝不会真实发布
 * 通道：全部走 send()（console.log 在该进程被吞）
 */
'use strict';

var INJECT = false;   // 只读优先：不改任何参数
var BLOCK  = true;    // 抓到参数后抛异常阻断发布，保证 100% 不真实发出
var MAX_ENTRIES = 600;
var VAL_LEN = 800;

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<unprintable>'; }
    return s.length > n ? s.slice(0, n) + '…[len=' + s.length + ']' : s;
}
function emit(tag, msg) {
    try { send({ type: 'LOG', tag: tag, msg: S(msg, 2000) }); } catch (e) {}
}
function signal(kind, tag) {
    try { send({ type: kind, tag: tag }); } catch (e) {}
}

// 完整 dump 一个 Map，并把结构化文本 send 出去
function dumpMap(map, tag) {
    var lines = [];
    try {
        var size = -1;
        try { size = map.size(); } catch (e) {}
        var cn = '?';
        try { cn = map.getClass().getName(); } catch (e) {}
        lines.push(tag + ' size=' + size + ' class=' + cn);
        var it = map.entrySet().iterator();
        var c = 0;
        while (it.hasNext() && c < MAX_ENTRIES) {
            var e = it.next();
            var k = S(e.getKey(), 300);
            var v = e.getValue();
            var vs = (v === null) ? 'null' : S(v, VAL_LEN);
            lines.push('  [' + c + '] ' + k + ' = ' + vs);
            c++;
        }
        lines.push(tag + ' dumped=' + c);
    } catch (e) {
        lines.push(tag + ' DUMP_ERR ' + S(e, 300));
    }
    signal('HTF_HIT', tag);              // 触发 Python 立即断网
    send({ type: 'HTF_DUMP', tag: tag, text: lines.join('\n') });
    return lines.length;
}

// 扫描参数里的所有 Map
function scanArgs(tag, args) {
    var found = 0;
    for (var i = 0; i < args.length; i++) {
        var a = args[i];
        if (a !== null && a !== undefined && a.getClass) {
            var isMap = false;
            try { isMap = /Map|HashMap/i.test(a.getClass().getName()); } catch (e) {}
            if (isMap) {
                found += dumpMap(a, tag + ' arg[' + i + ']');
            } else {
                emit(tag, 'arg[' + i + '](' + S(a.getClass ? a.getClass().getName() : '?', 80) + ')=' + S(a, 300));
            }
        } else {
            emit(tag, 'arg[' + i + ']=null');
        }
    }
    return found;
}

function hookAll(cls, name, tag) {
    try {
        var m = cls[name];
        if (!m || !m.overloads) { emit(tag, 'NO_OVERLOADS'); return; }
        var n = m.overloads.length;
        m.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var t = tag + '#' + idx;
                emit(t, 'HIT nargs=' + arguments.length);
                var maps = 0;
                for (var i = 0; i < arguments.length; i++) {
                    var a = arguments[i];
                    if (a && a.getClass) {
                        var isMap = false;
                        try { isMap = /Map|HashMap/i.test(a.getClass().getName()); } catch (e) {}
                        if (isMap) { dumpMap(a, t + ' arg[' + i + ']'); maps++; }
                        else emit(tag, 'arg[' + i + ']=' + S(a, 300));
                    }
                }
                if (maps === 0) emit(t, 'NO_MAP_ARG (still hit)');
                if (BLOCK) {
                    emit(t, '>>> BLOCK: throw to prevent real publish');
                    throw new Error('[REALTEST-BLOCK] ' + tag + ' publish blocked to avoid real post');
                }
                return ov.apply(this, arguments);
            };
        });
        emit(tag, 'HOOKED overloads=' + n);
    } catch (e) {
        emit(tag, 'HOOK_ERR ' + S(e, 300));
    }
}

Java.perform(function () {
    send({ type: 'LOG', tag: 'INIT', msg: 'Java.perform ENTER, INJECT=' + INJECT + ' BLOCK=' + BLOCK });

    // 1) X.0HTf 四方法：真号发布参数入口
    try {
        var HTF = Java.use('X.0HTf');
        emit('X.0HTf', 'USE ok');
        hookAll(HTF, 'LIZ', 'X.0HTf.LIZ');
        hookAll(HTF, 'LIZIZ', 'X.0HTf.LIZIZ');
        hookAll(HTF, 'LIZJ', 'X.0HTf.LIZJ');
        hookAll(HTF, 'LIZLLL', 'X.0HTf.LIZLLL');
    } catch (e) {
        emit('X.0HTf', 'USE_ERR ' + S(e, 300));
    }

    // 2) PublishModel.$init：抓 CreationDataOld 关键字段作对照
    try {
        var PM = Java.use('com.ss.android.ugc.aweme.shortvideo.publish.PublishModel');
        PM.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try {
                    var fs = this.getClass().getDeclaredFields();
                    var out = [];
                    for (var i = 0; i < fs.length; i++) {
                        var f = fs[i];
                        try {
                            f.setAccessible(true);
                            var v = f.get(this);
                            if (v !== null) {
                                var vn = v.getClass().getName();
                                if (/CreationData|VideoPublishEditModel|Story|Aigc|Text|Sticker/i.test(fnName(f)) || /CreationData|Story|Aigc|PublishEdit/i.test(vn)) {
                                    out.push(fnName(f) + ':' + vn.split('.').pop() + '=' + S(v, 120));
                                }
                            }
                        } catch (e2) {}
                    }
                    send({ type: 'PM_DUMP', tag: 'PM.$init#' + idx, text: out.join('\n') });
                } catch (e) {}
                signal('PM_HIT', 'PM.$init#' + idx);
                return r;
            };
        });
        emit('PM', 'PublishModel.$init hooked');
    } catch (e) {
        emit('PM', 'PublishModel hook err ' + S(e, 200));
    }

    function fnName(f) { try { return f.getName(); } catch (e) { return '?'; } }

    send({ type: 'READY', block: BLOCK, inject: INJECT });
});
