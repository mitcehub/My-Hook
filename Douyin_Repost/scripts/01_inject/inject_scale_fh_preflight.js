// inject_scale_fh.js —— f_h 最小改动注入（安全态）
// 实测结论见 docs/02_主线突破/自身真发fh验证_20261214.md：只把 create_scale_type 从 ["f_w"] 改成 ["f_h"]，其余 body 全部保留
// 验证假设：create_scale_type 是独立注入参数，服务端原样结算，f_h 不依赖视频内容/入口
// 开关：GO=true 注入放行；BLOCK=true 抓到即阻断不真发
'use strict';
Java.perform(function () {
    var FOS = Java.use('java.io.FileOutputStream');
    var JStr = Java.use('java.lang.String');
    var BAOS = Java.use('java.io.ByteArrayOutputStream');
    var DIR = '/data/data/com.ss.android.ugc.aweme/cache/';
    var OUT = DIR + 'scale_fh_' + Process.id + '.log';
    var GO = true;      // 注入并验证（配合 BLOCK=true 阻断，零发布风险）
    var BLOCK = true;   // preflight：命中即阻断，不真发

    var lines = [];
    function log(s) { lines.push(String(s)); }
    function flush() {
        if (!lines.length) return;
        var t = lines.join('\n') + '\n'; lines = [];
        try { var f = FOS.$new(OUT, true); f.write(JStr.$new(t).getBytes('UTF-8')); f.close(); } catch (e) { }
    }
    setInterval(flush, 600);

    function setField(body, key, val) {
        var re = new RegExp('(^|&)' + key + '=[^&]*');
        if (re.test(body)) return body.replace(re, '$1' + key + '=' + val);
        return body + '&' + key + '=' + val;
    }

    var PAYLOAD = { body: '', len: 0, mime: 'application/x-www-form-urlencoded; charset=UTF-8' };
    var ReplacementTO = Java.registerClass({
        name: 'com.wb.inject.ReplacementTypedOutputFH',
        implements: [Java.use('com.bytedance.retrofit2.mime.TypedOutput')],
        methods: {
            fileName: function () { return null; },
            length: function () { return PAYLOAD.len; },
            md5Stub: function () { return null; },
            mimeType: function () { return PAYLOAD.mime; },
            writeTo: function (os) {
                try { os.write(JStr.$new(PAYLOAD.body).getBytes('UTF-8')); }
                catch (e) { log('WRITE_ERR ' + e); flush(); }
            }
        }
    });

    var R = Java.use('com.bytedance.retrofit2.client.Request');
    var bodyField = null;
    try { bodyField = R.class.getDeclaredField('body'); bodyField.setAccessible(true); } catch (e) { log('BODYFIELD_ERR ' + e); flush(); }

    var hit = 0;
    R.$init.overloads.forEach(function (ov) {
        ov.implementation = function () {
            var r = ov.apply(this, arguments);
            try {
                var url = '', method = '';
                try { url = String(this.getUrl()); } catch (e) { }
                try { method = String(this.getMethod()); } catch (e) { }
                if (url.indexOf('create/aweme') < 0) return r;
                hit++;
                log('=== SCALE_FH HIT#' + hit + ' method=' + method + ' url=' + url.slice(0, 110));
                var b = null;
                try { b = this.getBody(); } catch (e) { log('GETBODY_ERR ' + e); flush(); return r; }
                if (b === null) { log('NO_BODY'); flush(); return r; }
                var bodyStr = null, origMime = '';
                try {
                    var bos = BAOS.$new(); b.writeTo(bos);
                    bodyStr = JStr.$new(bos.toByteArray(), 'UTF-8').toString();
                    try { origMime = String(b.mimeType()); } catch (e) { }
                } catch (e) { log('READ_ERR ' + e); flush(); return r; }

                // 原值
                var origScale = ((bodyStr.match(/(?:^|&)create_scale_type=([^&]*)/) || [])[1] || 'NONE');
                log('ORIG create_scale_type=' + origScale);

                if (!GO) { log('GO=false PASS UNMODIFIED'); flush(); return r; }

                // 唯一改动：create_scale_type=["f_h"]（URL编码 %5B%22f_h%22%5D）
                var nb = setField(bodyStr, 'create_scale_type', '%5B%22f_h%22%5D');
                log('MOD len ' + bodyStr.length + ' -> ' + nb.length);

                PAYLOAD.body = nb;
                PAYLOAD.len = JStr.$new(nb).getBytes('UTF-8').length;
                PAYLOAD.mime = origMime || 'application/x-www-form-urlencoded; charset=UTF-8';

                try {
                    var newTO = ReplacementTO.$new();
                    bodyField.set(this, newTO);
                    log('REPL body field set');
                } catch (e) { log('REPL_BODY_ERR ' + e); flush(); }

                try {
                    var rbField = R.class.getDeclaredField('requestBody');
                    rbField.setAccessible(true);
                    var curRB = rbField.get(this);
                    if (curRB !== null) {
                        var MT = Java.use('okhttp3.MediaType');
                        var RB = Java.use('okhttp3.RequestBody');
                        var mt = MT.parse(PAYLOAD.mime);
                        var bytesArr = JStr.$new(nb).getBytes('UTF-8');
                        var newRB = RB.create.overload('okhttp3.MediaType', 'byte[]').call(RB, mt, bytesArr);
                        rbField.set(this, newRB);
                        log('REPL requestBody replaced len=' + newRB.contentLength());
                    }
                } catch (e) { log('RB_REPL_ERR ' + e); flush(); }

                // VERIFY
                try {
                    var vbo = BAOS.$new(); this.getBody().writeTo(vbo);
                    var verify = JStr.$new(vbo.toByteArray(), 'UTF-8').toString();
                    var vscale = ((verify.match(/(?:^|&)create_scale_type=([^&]*)/) || [])[1] || 'NONE');
                    log('VERIFY len=' + verify.length
                        + ' scale=' + vscale
                        + ' is_fh=' + (verify.indexOf('create_scale_type=%5B%22f_h%22%5D') >= 0)
                        + ' unchanged_awtype=' + ((verify.match(/(?:^|&)aweme_type=([^&]*)/) || [])[1] || 'ABSENT'));
                } catch (e) { log('VERIFY_ERR ' + e); flush(); }

                // 落盘改写后完整 body 供 diff
                try {
                    var f2 = FOS.$new(DIR + 'scale_fh_body_' + Process.id + '_' + hit + '.txt', false);
                    f2.write(JStr.$new(nb).getBytes('UTF-8')); f2.close();
                } catch (e) { log('DUMP_ERR ' + e); }

                if (BLOCK) {
                    log('ACTION=BLOCK (preflight, NO publish)'); flush();
                    throw new Error('WB_SCALE_FH_BLOCK');
                }
                log('ACTION=GO (scale f_h injected, passes)'); flush();
            } catch (e) {
                if (String(e).indexOf('WB_SCALE_FH') < 0) { log('HOOK_ERR ' + e); flush(); }
                else throw e;
            }
            return r;
        };
    });
    send({ tag: 'SCALE_FH_READY', go: GO, block: BLOCK });
});
