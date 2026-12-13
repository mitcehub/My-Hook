// 通过 Aweme 构造器捕获对象，直接读 aid 字段（绕过 getter 未被调用的问题）
'use strict';
Java.perform(function () {
    var seen = {};
    var C;
    try { C = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme'); }
    catch (e) { send({ tag: 'ERR', e: String(e).slice(0, 120) }); return; }

    function report(obj) {
        try {
            var aid = obj.aid.value;
            if (!aid) return;
            aid = String(aid);
            if (seen[aid]) return;
            seen[aid] = 1;
            var nick = '';
            try { var au = obj.author.value; if (au) nick = String(au.nickname.value); } catch (e) { }
            var at = -1, sst = -1;
            try { at = obj.awemeType.value; } catch (e) { }
            try { sst = obj.storySourceType.value; } catch (e) { }
            send({ tag: 'AID', id: aid, nick: nick, aweme_type: at, story_source_type: sst });
        } catch (e) { }
    }

    var ctors = C.$init.overloads;
    ctors.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try { report(this); } catch (e) { }
            return r;
        };
    });
    send({ tag: 'OK', what: 'Aweme.$init', n: ctors.length });
    send({ tag: 'READY' });
});
