// 只读：确认当前登录账号 uid / 昵称 / 抖音号 / 是否受限
'use strict';
Java.perform(function () {
    function dumpViaAccountManager() {
        try {
            var AM = Java.use('com.ss.android.ugc.aweme.account.AccountProxyService');
            var m = AM.class.getDeclaredMethods();
            for (var i = 0; i < m.length; i++) {
                var nm = m[i].getName();
                if (nm.indexOf('curUser') >= 0 || nm.indexOf('CurrentUser') >= 0 || nm.indexOf('getCur') >= 0) {
                    try { send({ tag: 'AM_METHOD', m: nm + '/' + m[i].getParameterTypes().length }); } catch (e) { }
                }
            }
            try {
                var u = AM.getCurUser();
                if (u) {
                    var o = { tag: 'CUR_USER' };
                    try { o.uid = String(u.getUid ? u.getUid() : u.uid.value); } catch (e) { }
                    try { o.nick = String(u.getNickname ? u.getNickname() : u.nickname.value); } catch (e) { }
                    try { o.shortId = String(u.getShortId ? u.getShortId() : u.shortId.value); } catch (e) { }
                    send(o);
                }
            } catch (e) { send({ tag: 'AM_GETERR', e: String(e).slice(0, 160) }); }
        } catch (e) { send({ tag: 'AM_NOCLS', e: String(e).slice(0, 160) }); }
    }
    dumpViaAccountManager();

    // 从内存中任意 Aweme 的 author 取当前账号（含自己作品的作者信息）
    try {
        Java.choose('com.ss.android.ugc.aweme.feed.model.Aweme', {
            onMatch: function (o) {
                try {
                    var au = o.author.value;
                    if (!au) return;
                    var uid = String(au.uid.value);
                    if (window.__seenUid === uid) return;
                    window.__seenUid = uid;
                    send({
                        tag: 'AW_AUTHOR',
                        uid: uid,
                        nick: String(au.nickname.value),
                        shortId: (function () { try { return String(au.shortId.value); } catch (e) { return ''; } })()
                    });
                } catch (e) { }
            },
            onComplete: function () { send({ tag: 'DONE' }); }
        });
    } catch (e) { send({ tag: 'CHOOSE_ERR', e: String(e).slice(0, 160) }); }
});
