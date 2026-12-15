/*
 * 抓取用户主页作品列表 JSON（40.6）
 * hook JSON 解析层：org.json.JSONObject(String) + Gson.fromJson(String,Class)
 * 只落盘含 aweme_list / music_info 的大 JSON，写到设备文件，Python 端再 pull 解析
 */
'use strict';
var OUT = '/sdcard/Download/aweme_list_dump.jsonl';
var got = 0, maxDump = 60;

function appendFile(s) {
    try {
        var FOS = Java.use('java.io.FileOutputStream');
        var fos = FOS.$new(OUT, true); // append
        var Str = Java.use('java.lang.String');
        var bytes = Str.$new(s + '\n').getBytes('UTF-8');
        fos.write(bytes);
        fos.close();
    } catch (e) { console.log('[AW] write err: ' + e); }
}

function isTarget(s) {
    if (!s || s.length < 200) return false;
    return s.indexOf('aweme_list') >= 0 ||
           (s.indexOf('music_info') >= 0 && s.indexOf('aweme_id') >= 0);
}

Java.perform(function () {
    // 追加模式：不清空，累积多次挂载的结果
    console.log('[AW] append mode, keep existing file');

    // 1) org.json.JSONObject(String)
    try {
        var JO = Java.use('org.json.JSONObject');
        var ctor = JO.$init.overload('java.lang.String');
        ctor.implementation = function (s) {
            if (isTarget(s)) {
                got++;
                console.log('[AW] JSONObject hit #' + got + ' len=' + s.length);
                if (got <= maxDump) appendFile('### CJ' + got + '\n' + s);
            }
            return ctor.call(this, s);
        };
        console.log('[AW] hooked JSONObject(String)');
    } catch (e) { console.log('[AW] JSONObject skip: ' + e); }

    // 2) Gson.fromJson(String, Class)
    try {
        var Gson = Java.use('com.google.gson.Gson');
        var fromJson = Gson.fromJson.overload('java.lang.String', 'java.lang.Class');
        fromJson.implementation = function (s, c) {
            if (isTarget(s)) {
                got++;
                var cn = '';
                try { cn = c.getName(); } catch (e) {}
                console.log('[AW] Gson hit #' + got + ' len=' + s.length + ' cls=' + cn);
                if (got <= maxDump) appendFile('### GJ' + got + ' ' + cn + '\n' + s);
            }
            return fromJson.call(this, s, c);
        };
        console.log('[AW] hooked Gson.fromJson(String,Class)');
    } catch (e) { console.log('[AW] Gson skip: ' + e); }

    console.log('[AW] === installed ===');
});
