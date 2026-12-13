/*
 * 只读侦察：在抖音进程里枚举所有 panorama/spherical 相关类，确认全景识别机制
 * 零风险：只列举类名/方法名，不 hook、不修改、不发布
 */
'use strict';

function S(s, n) {
    if (s === null || s === undefined) return 'null';
    try { s = String(s); } catch (e) { return '<obj>'; }
    return s.length > n ? s.slice(0, n) : s;
}
function out(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 3000) }); } catch (e) {} }

Java.perform(function () {
    out('INIT', 'pano recon start');

    // 1) 尝试直接 use 已知的全景相关类
    var candidates = [
        'com.ss.android.ugc.aweme.panorama.PanoramaUtils',
        'com.ss.android.ugc.aweme.panorama.PanoramaManager',
        'com.ss.android.ugc.aweme.pano.PanoHelper',
        'com.ss.android.ugc.aweme.shortvideo.pano.PanoUtils',
        'com.google.vr.sdk.base.GvrView',
        'com.google.android.exoplayer2.ext.vr.VrXMPProcessor',
        'com.ss.android.ugc.aweme.edit口水'
    ];
    candidates.forEach(function (cn) {
        try {
            var C = Java.use(cn);
            var ms = C.class.getDeclaredMethods();
            out('USE-OK', cn + ' methods=' + ms.length);
            for (var i = 0; i < Math.min(ms.length, 40); i++) {
                out('M', cn.split('.').pop() + '.' + ms[i].getName());
            }
        } catch (e) {
            // out('USE-NO', cn);
        }
    });

    // 2) 枚举已加载类里名字含 pano/spherical 的
    try {
        var cls = Java.enumerateLoadedClassesSync();
        var hits = 0;
        for (var i = 0; i < cls.length; i++) {
            var n = cls[i];
            if (/pano|spher|vr360|equirect|panorama/i.test(n)) {
                out('LOADED', n);
                hits++;
                if (hits > 120) break;
            }
        }
        out('LOADED-SUM', 'total loaded=' + cls.length + ' pano-hits=' + hits);
    } catch (e) { out('LOADED-ERR', S(e, 200)); }

    out('DONE', 'pano recon done');
});
