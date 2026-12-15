// 从 Aweme 对象直接拿自己作品的 aweme_id（40.6 真实取值方法：getAid）
'use strict';
Java.perform(function () {
    var seen = {};
    function emit(o, id) {
        if (!id || seen[id]) return;
        try {
            var au = o.getAuthor();
            var nick = au ? String(au.getNickname()) : '';
            if (nick.indexOf('麦麦') < 0) return;
            seen[id] = 1;
            var desc = '';
            try { desc = String(o.getDesc()).slice(0, 40); } catch (e) { }
            var at = -1, mt = -1, sst = -1, aid2 = '';
            try { at = o.getAwemeType(); } catch (e) { }
            try { mt = o.getMediaType(); } catch (e) { }
            try { sst = o.getStorySourceType(); } catch (e) { }
            try { aid2 = String(o.getAid()); } catch (e) { }
            send({ tag: 'AID', id: String(id), nick: nick, aweme_type: at, media_type: mt, story_source_type: sst, desc: desc });
        } catch (e) { }
    }
    try {
        var A = Java.use('com.ss.android.ugc.aweme.feed.model.Aweme');
        A.getAid.overloads.forEach(function (ov) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try { emit(this, r); } catch (e) { }
                return r;
            };
        });
        send({ tag: 'OK', what: 'Aweme.getAid', n: A.getAid.overloads.length });
    } catch (e) { send({ tag: 'ERR', e: String(e).slice(0, 120) }); }
    send({ tag: 'READY' });
});
