/*
 * 全景客户端探针（只读）
 * 目的：把带 sv3d+svhd+proj/equi+XMP 的 2:1 视频送进抖音编辑页时，确认
 *  1) Java 层是否读取全景元数据（MediaMetadataRetriever / MediaExtractor）
 *  2) native 层是否用 libttffmpeg 打开该文件（avformat_open_input）
 *  3) 编辑页构造的 CreationDataOld 里是否存在 pano/vr/360 相关字段
 * 不改任何字段、不发布。
 */
'use strict';
function S(s, n) { if (s == null) return 'null'; try { s = String(s); } catch (e) { return '?'; } return s.length > n ? s.slice(0, n) : s; }
function out(tag, msg) { try { send({ type: 'LOG', tag: tag, msg: S(msg, 600) }); } catch (e) {} }
var FILE_HINT = ['test_pano', '2x1_full'];
function hit(p) { p = S(p, 600); for (var i = 0; i < FILE_HINT.length; i++) { if (p.indexOf(FILE_HINT[i]) >= 0) return true; } return false; }

Java.perform(function () {
    out('INIT', 'pano client probe installed');

    // ---- 1. MediaMetadataRetriever ----
    try {
        var MMR = Java.use('android.media.MediaMetadataRetriever');
        MMR.extractMetadata.overloads.forEach(function (o) {
            o.implementation = function () {
                var v = o.apply(this, arguments);
                try {
                    var sv = String(v);
                    if (sv && /spherical|equirect|v3d|vr|pano|projection/i.test(sv)) out('MMR.meta', arguments[0] + ' => ' + sv);
                } catch (e) {}
                return v;
            };
        });
        if (MMR.getMetadata) {
            MMR.getMetadata.overloads.forEach(function (o) {
                o.implementation = function () {
                    var v = o.apply(this, arguments);
                    try {
                        if (v && v.length) {
                            var n = v.length, s = '', lim = n > 60000 ? 60000 : n;
                            for (var i = 0; i < lim; i++) s += String.fromCharCode(v[i] & 0xff);
                            if (/GSpherical|sv3d|equirectangular/i.test(s)) out('MMR.raw', 'HIT len=' + n + ' snippet=' + s.replace(/[^\x20-\x7e]/g, '.'));
                            else out('MMR.raw', 'len=' + n);
                        }
                    } catch (e) {}
                    return v;
                };
            });
        }
        out('HOOK', 'MMR ok');
    } catch (e) { out('HOOK-ERR', 'MMR ' + S(e, 120)); }

    // ---- 2. MediaExtractor ----
    try {
        var ME = Java.use('android.media.MediaExtractor');
        ME.setDataSource.overloads.forEach(function (o) {
            o.implementation = function () {
                var a = arguments[0], v = '';
                try { v = (typeof a === 'string') ? a : S(a, 300); } catch (e) {}
                if (hit(v)) out('ME.dataSource', v);
                return o.apply(this, arguments);
            };
        });
        out('HOOK', 'MediaExtractor ok');
    } catch (e) { out('HOOK-ERR', 'ME ' + S(e, 120)); }

    // ---- 3. 类加载：观察是否加载 pano/vr 相关类 ----
    try {
        var CL = Java.use('java.lang.ClassLoader');
        CL.loadClass.overloads.forEach(function (o) {
            o.implementation = function (name) {
                var r = o.apply(this, arguments);
                try { if (/spherical|panorama|pano|vrplayer|360video|vrview/i.test(name)) out('LOAD', name); } catch (e) {}
                return r;
            };
        });
        out('HOOK', 'ClassLoader ok');
    } catch (e) { out('HOOK-ERR', 'CL ' + S(e, 120)); }

    // ---- 4. PublishModel -> CreationDataOld 只读字段普查 ----
    try {
        var P = Java.use('com.ss.android.ugc.aweme.shortvideo.publish.PublishModel');
        P.$init.overloads.forEach(function (o) {
            o.implementation = function () {
                var r = o.apply(this, arguments);
                try {
                    var cd = this.LJIIIIZZ.value;
                    if (cd) {
                        var fs = cd.getClass().getDeclaredFields(), found = 0;
                        for (var i = 0; i < fs.length; i++) {
                            var f = fs[i], fn = f.getName();
                            if (!/vr|pano|sphere|360|projection|equi/i.test(fn)) continue;
                            try { f.setAccessible(true); out('CD.panoField', fn + ' [' + S(f.getType().getName(), 50) + '] = ' + S(f.get(cd), 60)); found++; } catch (e) {}
                        }
                        out('CD.scan', 'pano-like fields=' + found + ' totalFields=' + fs.length);
                    }
                } catch (e) { out('CD.err', S(e, 150)); }
                return r;
            };
        });
        out('HOOK', 'PublishModel ok');
    } catch (e) { out('HOOK-ERR', 'PM ' + S(e, 150)); }

    // ---- 5. native: libttffmpeg 是否打开该文件 ----
    try {
        var m = Process.findModuleByName('libttffmpeg.so');
        out('NATIVE', 'libttffmpeg ' + (m ? ('base=' + m.base) : 'not loaded'));
        if (m) {
            var f = Module.findExportByName('libttffmpeg.so', 'avformat_open_input');
            out('NATIVE', 'avformat_open_input=' + f);
            if (f) {
                Interceptor.attach(f, {
                    onEnter: function (args) {
                        try {
                            var url = args[1].readUtf8String();
                            if (url && (hit(url) || /\.mp4/i.test(url))) out('FF.open', S(url, 300));
                        } catch (e) {}
                    }
                });
                out('HOOK', 'ffmpeg open hooked');
            }
        }
    } catch (e) { out('NATIVE-ERR', S(e, 150)); }

    out('READY', 'pano client probe READY');
});
