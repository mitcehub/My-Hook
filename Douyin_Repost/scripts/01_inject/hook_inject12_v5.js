// 【已作废 2026-12-13 19:15】方向错误：aweme_type 是服务端结算结果，不是发布体输入。
// 视频发布体无 aweme_type 字段（见进度文档 §14 第507-510行）；body_1579 的 109 是转发动作标记，
// 与作品类型 12 不同维度。把 109 改成 12 无效。真正的输入待通过「拍同款」入口抓 body 确定。
// 保留此文件仅作错误存档，禁止再用于注入。
//
// hook_inject12_v5.js —— 收紧版：仅命中官方「转发到日常」请求，最小修改，DRY_RUN 默认只读
// 相对 v4(hook_inject12d.js) 的修正：
//   1. 触发条件收紧：必须同时具备 aweme_type=109 / is_share_post=1 / shoot_way=others_share /
//      share_from 非空 / (interaction_stickers 或 share_to_story_type) 才处理，普通发布一律 SKIP。
//   2. share_from 不再写死，保留官方 body 里的真实值。
//   3. 移除所有无证据字段（is_new_share / share_story_ui_info 等一律不动），
//      只做最小修改：aweme_type 109 -> 12 + 删除日常标记，其余字段原样保留（含 URL 编码）。
//   4. 不做任何重新编码/重构，value 原样透传，避免破坏 %7B%22 之类表单编码。
//   5. DRY_RUN=true 时只记录命中与 will-patch 差异，绝不改写 content（只读日志验证用）。
//      确认无误后再把 DRY_RUN 改 false 做真实注入。
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'inject5_' + Process.id + '.log';

    // ====== 开关：只读验证阶段保持 true ======
    var DRY_RUN = true;

    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try {
            var f = FOS.$new(OUT, true);
            f.write(JStr.$new(t).getBytes('UTF-8'));
            f.close();
        } catch (e) { }
    }
    setInterval(flush, 1000);

    // 日常标记：仅删除这些 key，其余一律保留
    var REMOVE = [
        'is_story', 'is_25_story', 'story_group_info',
        'user_story_ttl', 'user_story_interactive', 'story_comment_permission'
    ];

    // 解析 k=v&... 为 map；value 保持原始编码，不做 URL 解码
    function parseBody(body) {
        var d = {};
        var parts = body.split('&');
        for (var i = 0; i < parts.length; i++) {
            if (!parts[i]) continue;
            var idx = parts[i].indexOf('=');
            var k = idx >= 0 ? parts[i].substring(0, idx) : parts[i];
            var v = idx >= 0 ? parts[i].substring(idx + 1) : '';
            d[k] = v;
        }
        return d;
    }

    // 严格的官方「转发到日常」判定：5 个特征同时满足
    function isOfficialForward(d) {
        return d['aweme_type'] === '109'
            && d['is_share_post'] === '1'
            && d['shoot_way'] === 'others_share'
            && d['share_from'] !== undefined && d['share_from'].length > 0
            && (d['interaction_stickers'] !== undefined || d['share_to_story_type'] !== undefined);
    }

    // 最小修改：只把 aweme_type 109 -> 12，删除日常标记，其它原样透传
    function rewrite(orig) {
        var parts = orig.split('&'), out = [], removed = [], changed = [];
        for (var i = 0; i < parts.length; i++) {
            if (!parts[i]) continue;
            var idx = parts[i].indexOf('=');
            var k = idx >= 0 ? parts[i].substring(0, idx) : parts[i];
            var v = idx >= 0 ? parts[i].substring(idx + 1) : '';
            if (REMOVE.indexOf(k) >= 0) { removed.push(k); continue; }
            if (k === 'aweme_type' && v === '109') {
                out.push('aweme_type=12'); changed.push('aweme_type:109->12'); continue;
            }
            out.push(parts[i]); // 原样保留，含 URL 编码
        }
        return { body: out.join('&'), removed: removed, changed: changed };
    }

    function readBody(o) {
        var bos = BAOS.$new();
        o.writeTo(bos);
        var arr = bos.toByteArray(), s = '';
        for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i] & 0xff);
        return s;
    }

    var createSeen = 0, forwardMatch = 0, skipCount = 0, patched = 0;

    function handleBody(o, tag) {
        var before;
        try { before = readBody(o); } catch (e) {
            log(tag + ' READ_ERR=' + e); flush(); return;
        }
        if (!before || before.length < 50) {
            log(tag + ' TOO_SHORT len=' + (before ? before.length : 0)); flush(); return;
        }
        createSeen++;
        var d = parseBody(before);
        var feat = 'atype=' + d['aweme_type'] + ' is_share_post=' + d['is_share_post']
            + ' shoot_way=' + d['shoot_way'] + ' share_from=' + d['share_from']
            + ' share_to_story_type=' + d['share_to_story_type']
            + ' interaction_stickers=' + (d['interaction_stickers'] !== undefined ? 'Y' : 'N');

        if (!isOfficialForward(d)) {
            skipCount++;
            log('=== SKIP #' + createSeen + ' ' + tag + ' (not official forward) ' + feat);
            flush();
            return;
        }

        forwardMatch++;
        var r = rewrite(before);
        log('=== MATCH #' + forwardMatch + ' ' + tag + ' ' + feat);
        log('share_from_kept=' + d['share_from'] + ' (NOT hardcoded)');
        log('changed=' + JSON.stringify(r.changed) + ' removed=' + JSON.stringify(r.removed));
        log('beforeLen=' + before.length + ' afterLen=' + r.body.length);
        // 记录关键字段改写前后 value，验证 URL 编码原样保留
        var d2 = parseBody(r.body);
        log('VERIFY after: aweme_type=' + d2['aweme_type']
            + ' share_from=' + d2['share_from']
            + ' share_story_ui_info=' + (d2['share_story_ui_info'] ? String(d2['share_story_ui_info']).substring(0, 80) : 'MISSING')
            + ' is_new_share=' + d2['is_new_share']);
        log('VERIFY daily_remaining=' + JSON.stringify(REMOVE.filter(function (k) { return d2[k] !== undefined; })));

        if (DRY_RUN) {
            log('DRY_RUN=1 -> NO WRITE (read-only validation)');
            flush();
            return;
        }

        // 真实注入：只在确认 DRY_RUN 关闭后执行；value 原样透传，不重新编码
        var okW = false;
        try {
            var content = o.content.value;
            content.reset();
            var bytes = JStr.$new(r.body).getBytes('UTF-8');
            content.write(bytes, 0, bytes.length);
            okW = true;
        } catch (e) { log('WRITE_ERR=' + e); }
        patched++;
        log('PATCH #' + patched + ' writeOk=' + okW + ' length()=' + (function () {
            try { return o.length(); } catch (e) { return 'n/a'; }
        })());
        flush();
    }

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var n = 0;
    R.$init.overloads.forEach(function (ov) {
        n++;
        ov.implementation = function () {
            var ret = ov.apply(this, arguments);
            try {
                var url = '';
                try { url = String(this.getUrl()); } catch (e) { }
                if (url && url.indexOf('create/aweme') >= 0) {
                    var b = null;
                    try { b = this.getBody(); } catch (e) { }
                    if (b !== null) {
                        var cn = '';
                        try { cn = String(b.$className); } catch (e) { cn = '?'; }
                        log('HIT ov=' + ov.argumentTypes.length + ' body=' + cn + ' url=' + url.substring(0, 120));
                        if (cn.indexOf('FormUrlEncodedTypedOutput') >= 0) handleBody(b, 'ov' + ov.argumentTypes.length);
                        else flush();
                    }
                }
            } catch (e) { log('ERR ' + e); flush(); }
            return ret;
        };
    });

    log('INJECT5_HOOK installed pid=' + Process.id + ' overloads=' + n + ' DRY_RUN=' + DRY_RUN);
    flush();
    send({ tag: 'INJ5_OK', dry_run: DRY_RUN, overloads: n });
});
