// 只读：反射 dump 内存中 12 作品 vs 0 作品的完整 Aweme 字段（不发请求、不发布）
'use strict';
Java.perform(function () {
    var TARGETS = [];
    var seen = {};

    function typeName(f) { try { return f.getType().getName(); } catch (e) { return '?'; } }

    function valStr(v, max) {
        if (v === null || v === undefined) return null;
        try {
            var cn = v.$className || '';
            if (cn === 'java.lang.String') return String(v).substring(0, max || 200);
            if (cn.indexOf('java.lang.Integer') >= 0 || cn.indexOf('java.lang.Long') >= 0 ||
                cn.indexOf('java.lang.Boolean') >= 0 || cn.indexOf('java.lang.Float') >= 0 ||
                cn.indexOf('java.lang.Double') >= 0) return String(v);
            if (typeof v === 'number' || typeof v === 'boolean') return String(v);
            return '<obj:' + cn + '>';
        } catch (e) { return '<err>'; }
    }

    function dumpObj(o, prefix, depth) {
        if (!o || depth > 2) return;
        var cn = '';
        try { cn = o.$className; } catch (e) { return; }
        send({ tag: 'OBJ', pre: prefix, cls: cn });
        var C;
        try { C = Java.use(cn); } catch (e) { send({ tag: 'OBJ_ERR', pre: prefix, e: String(e).slice(0, 120) }); return; }
        var fs;
        try { fs = C.class.getDeclaredFields(); } catch (e) { return; }
        for (var i = 0; i < fs.length; i++) {
            var f = fs[i];
            var mods = f.getModifiers();
            if ((mods & 8) !== 0) continue; // static
            var name = f.getName();
            var tn = typeName(f);
            var v = null;
            try { v = f.get(o); } catch (e) { continue; }
            if (v === null) continue;
            var vs = valStr(v, 300);
            if (vs !== null && vs.indexOf('<obj:') !== 0) {
                send({ tag: 'F', pre: prefix, n: name, t: tn.split('.').pop(), v: vs });
            } else if (depth < 2 && (name.toLowerCase().indexOf('share') >= 0 ||
                       name.toLowerCase().indexOf('alien') >= 0 ||
                       name.toLowerCase().indexOf('label') >= 0 ||
                       name.toLowerCase().indexOf('story') >= 0)) {
                // 递归关键对象
                try { dumpObj(v, prefix + '.' + name, depth + 1); } catch (e) { }
            }
        }
    }

    Java.choose('com.ss.android.ugc.aweme.feed.model.Aweme', {
        onMatch: function (o) {
            try {
                var aid = String(o.aid.value);
                if (seen[aid]) return;
                var nick = String(o.author.value.nickname.value);
                var t = o.awemeType.value;
                var want = false;
                if (nick.indexOf('那小子') >= 0 && t === 12) want = true;
                if (nick.indexOf('麦麦') >= 0 && t === 0) want = true;
                if (!want) return;
                seen[aid] = 1;
                TARGETS.push({ o: o, aid: aid, t: t, nick: nick });
            } catch (e) { }
        },
        onComplete: function () {
            send({ tag: 'FOUND', n: TARGETS.length });
            var n12 = 0, n0 = 0;
            for (var i = 0; i < TARGETS.length; i++) {
                var T = TARGETS[i];
                if (T.t === 12 && n12 >= 1) continue;
                if (T.t === 0 && n0 >= 1) continue;
                if (T.t === 12) n12++; else n0++;
                send({ tag: '=====AW=====', aid: T.aid, type: T.t, nick: T.nick });
                dumpObj(T.o, 'aweme', 0);
                if (n12 >= 1 && n0 >= 1) break;
            }
            send({ tag: 'ALLDONE' });
        }
    });
});
