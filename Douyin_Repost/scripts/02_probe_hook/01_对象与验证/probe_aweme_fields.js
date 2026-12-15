// probe_aweme_fields.js ——  dump 刚发布作品的完整分享相关字段，判断注入是否生效
// 读单条 Aweme 对象的: awemeType, isSharePost, shootWay, storySourceType, shareFrom, interactStickers 等
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'aweme_fields.log';
    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 350);

    function gv(obj, m) { try { return String(obj[m]()); } catch (e) { return '-'; } }

    try {
        var Aweme = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme');
        // hook getAwemeType, 对 type!=0 或 aid 匹配的作品 dump 全字段
        Aweme.getAwemeType.implementation = function () {
            var t = this.getAwemeType.call(this);
            try {
                var aid = gv(this, 'getAid');
                //  Focus: 只 dump 我发布的作品(aid 前缀 7717/7718/7719 且非缓存重复) 前几条
                var key = aid + '|' + t;
                if (!global.__seen) global.__seen = {};
                if (!global.__seen[key]) {
                    global.__seen[key] = 1;
                    var sb = 'AID=' + aid
                        + ' awemeType=' + t
                        + ' isSharePost=' + gv(this, 'getIsSharePost')
                        + ' shootWay=' + gv(this, 'getShootWay')
                        + ' storySourceType=' + gv(this, 'getStorySourceType')
                        + ' shareFrom=' + gv(this, 'getShareFrom')
                        + ' createTime=' + gv(this, 'getCreateTime');
                    log(sb); flush();
                }
            } catch (e) { }
            return t;
        };
        log('HOOK OK'); flush();
    } catch (e) { log('ERR ' + e); flush(); }

    send({ tag: 'AWM_FIELDS_READY' });
});
