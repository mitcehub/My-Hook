// dump 自己作品的详细字段（uid / aweme_type / story 相关 / video_labels）
'use strict';
Java.perform(function () {
    var seen = {};
    Java.choose('com.ss.android.ugc.aweme.feed.model.Aweme', {
        onMatch: function (o) {
            try {
                var aid = o.aid.value;
                if (!aid) return;
                aid = String(aid);
                if (seen[aid]) return;
                var au = o.author.value;
                if (!au) return;
                var nick = String(au.nickname.value);
                if (nick.indexOf('麦麦') < 0) return;
                seen[aid] = 1;
                var info = { tag: 'AW', id: aid, nick: nick };
                try { info.uid = String(au.uid.value); } catch (e) { }
                try { info.sec_uid = String(au.secUid.value); } catch (e) { }
                try { info.aweme_type = o.awemeType.value; } catch (e) { }
                try { info.media_type = o.mediaType.value; } catch (e) { }
                try { info.story_source_type = o.storySourceType.value ? o.storySourceType.value.intValue() : null; } catch (e) { }
                try { info.is_story = o.isStory.value; } catch (e) { }
                try { info.story_ttl = o.storyTtl.value; } catch (e) { }
                try { info.desc = String(o.desc.value).slice(0, 30); } catch (e) { }
                try {
                    var vl = o.videoLabels.value;
                    info.vl_n = vl ? vl.size() : -1;
                    if (vl && vl.size() > 0) {
                        var arr = [];
                        for (var i = 0; i < vl.size(); i++) {
                            var x = vl.get(i);
                            var t = -1; try { t = x.labelType.value; } catch (e) { }
                            arr.push(t);
                        }
                        info.vl_types = arr;
                    }
                } catch (e) { }
                try { info.share_from = String(o.shareFrom.value); } catch (e) { }
                send(info);
            } catch (e) { }
        },
        onComplete: function () { send({ tag: 'DONE' }); }
    });
});
