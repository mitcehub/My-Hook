// probe_my_new_posts.js —— 对象 hook 直读服务端结算的作品字段（getAwemeType 已被验证有效）
// 抓自身主页新发作品：确认 createScaleType / shootWay / awemeType / 转发字段
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'my_new_posts_' + Process.id + '.log';
    var lines = [];
    function log(s) { lines.push(String(s)); try { send({ tag: 'LINE', txt: String(s).slice(0, 400) }); } catch (e) {} }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) {}
    }
    setInterval(flush, 500);
    log('READY pid=' + Process.id);

    var Aweme = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme');
    var seen = {};
    var want = ['aid', 'awemeType', 'createScaleType', 'shootWay', 'shootEnterMethod', 'contentSource',
        'followMaterialInfo', 'followShootProperty', 'followShootClipInfo', 'isSharePost',
        'shareFrom', 'itemShare', 'itemDuet', 'duetType', 'dontShare', 'sharePostOriginItem',
        'music', 'musicInfo', 'originVolume', 'isStory', 'createTime', 'desc', 'duration',
        'video', 'packedClips', 'aiFollowImages', 'interactionStickers', 'miscInfo', 'publishPlusAlienation',
        'textExtra', 'stickers', 'itemAigcFollowShot', 'awemeTypeTags'];

    Aweme.getAwemeType.implementation = function () {
        var t = this.getAwemeType.call(this);
        try {
            var aid = String(this.getAid());
            if (!seen[aid]) {
                seen[aid] = 1;
                var cls = this.getClass();
                var fs = cls.getDeclaredFields();
                var out = [];
                for (var i = 0; i < fs.length; i++) {
                    var fn = fs[i].getName();
                    if (want.indexOf(fn) < 0) continue;
                    try {
                        fs[i].setAccessible(true);
                        var v = fs[i].get(this);
                        out.push('  F ' + fn + '=' + (v === null ? 'null' : String(v).slice(0, 300)));
                    } catch (e) { }
                }
                log('=== AWEME aid=' + aid + ' awemeType=' + t);
                log(out.join('\n'));
                flush();
            }
        } catch (e) { }
        return t;
    };

    // 额外：hook setAwemeType 覆盖服务端回填路径
    try {
        Aweme.setAwemeType.implementation = function (v) {
            try {
                var aid = String(this.getAid());
                if (!seen['set_' + aid]) {
                    seen['set_' + aid] = 1;
                    log('=== setAwemeType aid=' + aid + ' v=' + v);
                    flush();
                }
            } catch (e) {}
            return this.setAwemeType.call(this, v);
        };
        log('setAwemeType hooked');
    } catch (e) { log('setAwemeType hook fail ' + String(e).slice(0, 100)); }

    send({ tag: 'PROBE_MY_POSTS_READY' });
});
