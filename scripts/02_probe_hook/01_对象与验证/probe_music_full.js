// probe_music_full.js —— 遍历继承链 dump Music 全部字段（含父类 title/owner）
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'music_full_' + Process.id + '.log';
    var lines = [];
    function log(s) { lines.push(String(s)); try { send({ tag: 'LINE', txt: String(s).slice(0, 500) }); } catch (e) {} }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) {}
    }
    setInterval(flush, 500);
    log('READY pid=' + Process.id);

    function getFieldDeep(obj, name) {
        if (obj === null) return null;
        var c = obj.getClass();
        while (c !== null) {
            try {
                var f = c.getDeclaredField(name);
                f.setAccessible(true);
                return f.get(obj);
            } catch (e) {}
            c = c.getSuperclass();
        }
        return null;
    }
    function dumpAll(obj, prefix, skip) {
        if (obj === null) { log(prefix + '=null'); return; }
        var c = obj.getClass();
        var depth = 0;
        while (c !== null && depth < 6) {
            var fs = c.getDeclaredFields();
            var clsName = c.getName();
            log(prefix + ' CLASS[' + depth + ']=' + clsName + ' fields=' + fs.length);
            for (var i = 0; i < fs.length; i++) {
                var fn = fs[i].getName();
                if (skip.indexOf(fn) >= 0) continue;
                try {
                    fs[i].setAccessible(true);
                    var v = fs[i].get(obj);
                    var vs = v === null ? 'null' : String(v).slice(0, 180);
                    // 只输出有意义的标量/短结构，跳过超长 extra/urlList
                    if (vs.length > 160 && fn !== 'title' && fn !== 'nickname') vs = vs.slice(0, 160) + '...';
                    log(prefix + '  [' + depth + '].' + fn + '=' + vs);
                } catch (e) {}
            }
            c = c.getSuperclass();
            depth++;
        }
    }

    var Aweme = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme');
    var seen = {};
    Aweme.getAwemeType.implementation = function () {
        var t = this.getAwemeType.call(this);
        try {
            var aid = String(getFieldDeep(this, 'aid'));
            if (!seen[aid]) {
                seen[aid] = 1;
                log('=== AWEME aid=' + aid + ' awemeType=' + t);
                var m = getFieldDeep(this, 'music');
                if (m !== null) {
                    dumpAll(m, '  MUSIC', ['extra', 'playUrl', 'coverLarge', 'coverMedium', 'coverThumb', 'cover', 'videoCover']);
                    // title/nickname/author 单独精确读
                    ['id', 'mid', 'title', 'author', 'album', 'singer', 'source', 'sourcePlatform',
                     'isOriginalSound', 'ownerId', 'ownerNickname', 'duration', 'musicName'].forEach(function (k) {
                        log('  MUSIC.GET ' + k + '=' + String(getFieldDeep(m, k)).slice(0, 200));
                    });
                    var ow = getFieldDeep(m, 'owner') || getFieldDeep(m, 'user');
                    if (ow !== null) {
                        log('  MUSIC.OWNER:');
                        ['uid', 'nickname', 'name', 'secUid', 'uniqueId', 'shortId'].forEach(function (k) {
                            log('    owner.' + k + '=' + String(getFieldDeep(ow, k)).slice(0, 120));
                        });
                    }
                } else { log('  MUSIC=null'); }
                flush();
            }
        } catch (e) { log('ERR ' + String(e).slice(0, 250)); flush(); }
        return t;
    };
    send({ tag: 'MUSIC_FULL_READY' });
});
