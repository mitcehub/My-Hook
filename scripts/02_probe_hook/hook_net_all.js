// 全量抓包（不筛 URL / 不筛字段）：请求 + 响应，通用字段反射 dump
// 落盘：/data/data/com.ss.android.ugc.aweme/cache/netcap_<pid>_<part>.txt，单文件约 16MB 自动切分
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var MAXB = 2000000;      // 单条文本上限 2MB
    var PARTMAX = 16 * 1024 * 1024;

    var seq = 0, part = 0, written = 0, pending = [], writing = false, dropped = 0;

    function fname() { return DIR + 'netcap_' + Process.id + '_' + part + '.txt'; }

    function flush() {
        if (writing || pending.length === 0) return;
        writing = true;
        var text = pending.join('');
        pending = [];
        try {
            var fos = FOS.$new(fname(), true);
            var b = JStr.$new(text).getBytes('UTF-8');
            fos.write(b);
            fos.close();
            written += b.length;
            if (written > PARTMAX) { part++; written = 0; }
        } catch (e) {
            dropped++;
        }
        writing = false;
    }
    setInterval(flush, 1500);

    function b2s(arr, n) {
        var s = '', lim = Math.min(arr.length, n);
        for (var i = 0; i < lim; i++) {
            var v = arr[i] & 0xff;
            s += (v === 10 || v === 13 || v === 9 || (v >= 32 && v < 127)) ? String.fromCharCode(v) : '.';
        }
        return s;
    }
    function hex(arr, n) {
        var s = '', lim = Math.min(arr.length, n);
        for (var i = 0; i < lim; i++) s += ('0' + (arr[i] & 0xff).toString(16)).slice(-2);
        return s;
    }

    // 通用对象 dump：遍历类字段 + 常见 getter
    function dumpObj(o, depth) {
        if (!o || depth > 1) return '';
        var out = '';
        var cls;
        try { cls = o.getClass(); } catch (e) { return ''; }
        var guard = 0;
        while (cls && guard++ < 6) {
            var fs;
            try { fs = cls.getDeclaredFields(); } catch (e) { break; }
            for (var i = 0; i < fs.length; i++) {
                var n = fs[i].getName();
                var tn = '';
                try { tn = fs[i].getType().getName(); } catch (e) { continue; }
                var v = null;
                try { fs[i].setAccessible(true); v = fs[i].get(o); } catch (e) { continue; }
                if (v === null) { out += '  ' + n + '(' + tn + ') = null\n'; continue; }
                if (tn === 'java.lang.String') {
                    var s = String(v);
                    out += '  ' + n + '(String,len' + s.length + ') = ' + s.slice(0, MAXB) + '\n';
                } else if (tn === '[B') {
                    out += '  ' + n + '(byte[],len' + v.length + ') ascii=' + b2s(v, 4000) + '\n';
                    out += '  ' + n + ' hex=' + hex(v, 128) + '\n';
                } else if (/^(int|long|boolean|float|double|short|byte|java\.lang\.(Integer|Long|Boolean|Float|Double|Short|Byte))$/.test(tn)) {
                    out += '  ' + n + '(' + tn + ') = ' + String(v) + '\n';
                } else if (tn.indexOf('java.util') === 0 && tn.indexOf('Map') >= 0) {
                    try {
                        var ms = v.entrySet().iterator(), cnt = 0;
                        out += '  ' + n + '(map) {\n';
                        while (ms.hasNext() && cnt++ < 200) {
                            var en = ms.next();
                            out += '    ' + String(en.getKey()) + ' = ' + String(en.getValue()).slice(0, 2000) + '\n';
                        }
                        out += '  }\n';
                    } catch (e) { }
                } else if (tn.indexOf('java.util.List') === 0 || tn.indexOf('java.util.ArrayList') === 0) {
                    try {
                        out += '  ' + n + '(list,size' + v.size() + ') {\n';
                        for (var k = 0; k < v.size() && k < 200; k++) out += '    ' + String(v.get(k)).slice(0, 1000) + '\n';
                        out += '  }\n';
                    } catch (e) { }
                } else {
                    out += '  ' + n + '(' + tn + ') = obj:' + String(v).slice(0, 300) + '\n';
                }
            }
            try { cls = cls.getSuperclass(); } catch (e) { break; }
        }
        return out;
    }

    function rec(kind, clsName, obj) {
        seq++;
        var head = '=== #' + seq + ' ' + Date.now() + ' ' + kind + ' ' + clsName + '\n';
        var body = '';
        try { body = dumpObj(obj, 0); } catch (e) { body = '  <dump err ' + e + '>\n'; }
        pending.push(head + body + '\n');
        if (pending.length > 50) flush();
    }

    function hookCtor(cls) {
        try {
            var C = Java.use(cls);
            var ovs = C.$init.overloads;
            ovs.forEach(function (ov) {
                ov.implementation = function () {
                    var r = ov.apply(this, arguments);
                    try { rec('CTOR', cls, this); } catch (e) { }
                    return r;
                };
            });
            send({ tag: 'HOOK', cls: cls, n: ovs.length });
        } catch (e) {
            send({ tag: 'NOHOOK', cls: cls });
        }
    }

    // 请求侧（bytedance retrofit）
    hookCtor('com.bytedance.retrofit2.client.Request');
    // 响应侧
    hookCtor('com.bytedance.retrofit2.client.Response');
    // okhttp（若走）
    hookCtor('okhttp3.Request');
    hookCtor('okhttp3.Response');
    // TTNet 兜底
    hookCtor('com.bytedance.ttnet.http.HttpRequestInfo');

    send({ tag: 'READY', pid: Process.id, dir: DIR });
});
