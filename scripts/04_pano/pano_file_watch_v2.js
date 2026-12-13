/*
 * 增强只读监控 v2：观察抖音把 test_pano.mp4 送进编辑页时
 *  - 走哪条读取路径（File / ContentResolver URI / MediaExtractor / ExifInterface）
 *  - 是否改写源文件（FOS / renameTo / Files.move）
 * 全程不发布、不修改，只记录。
 */
'use strict';
function S(s,n){if(s==null)return 'null';try{s=String(s)}catch(e){return '?'};return s.length>n?s.slice(0,n):s;}
function out(tag,msg){try{send({type:'LOG',tag:tag,msg:S(msg,400)})}catch(e){}}
var KEEP=['test_pano','1000000971'];
function hit(p){p=S(p,400);for(var i=0;i<KEEP.length;i++){if(p.indexOf(KEEP[i])>=0)return true;}return false;}

Java.perform(function(){
    out('INIT','pano watch v2 installed');

    // ---- 1. 文件流路径层 ----
    try{
        var FIS=Java.use('java.io.FileInputStream');
        FIS.$init.overloads.forEach(function(ov){
            ov.implementation=function(a){
                var p='';try{if(typeof a==='string')p=a;else if(a.getPath)p=a.getPath();else if(a.getAbsolutePath)p=a.getAbsolutePath();}catch(e){}
                if(p&&hit(p))out('FIS.open',p);
                return ov.apply(this,arguments);
            };
        });
        out('HOOK','FileInputStream ok');
    }catch(e){out('HOOK-ERR','FIS '+S(e,100));}

    try{
        var RAF=Java.use('java.io.RandomAccessFile');
        RAF.$init.overloads.forEach(function(ov){
            ov.implementation=function(a,b){
                var p='';try{if(typeof a==='string')p=a;else if(a.getPath)p=a.getPath();}catch(e){}
                if(p&&hit(p))out('RAF.open',p+' mode='+b);
                return ov.apply(this,arguments);
            };
        });
        out('HOOK','RandomAccessFile ok');
    }catch(e){out('HOOK-ERR','RAF '+S(e,100));}

    try{
        var FOS=Java.use('java.io.FileOutputStream');
        FOS.$init.overloads.forEach(function(ov){
            ov.implementation=function(a,b){
                var p='';try{if(typeof a==='string')p=a;else if(a.getPath)p=a.getPath();}catch(e){}
                if(p&&hit(p))out('FOS.WRITE','<<< REWRITE '+p);
                return ov.apply(this,arguments);
            };
        });
        out('HOOK','FileOutputStream ok');
    }catch(e){out('HOOK-ERR','FOS '+S(e,100));}

    try{
        var F=Java.use('java.io.File');
        F.renameTo.implementation=function(dst){
            var s=this.getPath(),d=dst?dst.getPath():'';
            if(hit(s)||hit(d))out('File.renameTo',s+' -> '+d);
            return this.renameTo(dst);
        };
        out('HOOK','renameTo ok');
    }catch(e){out('HOOK-ERR','renameTo '+S(e,100));}

    // ---- 2. URI 层：ContentResolver ----
    try{
        var CR=Java.use('android.content.ContentResolver');
        ['openInputStream','openOutputStream','openAssetFileDescriptor','openFileDescriptor'].forEach(function(m){
            var ov=CR[m];
            if(ov&&ov.overloads){ov.overloads.forEach(function(o){
                o.implementation=function(){
                    var u=arguments[0];var us='';try{us=u?u.toString():'';}catch(e){}
                    if(hit(us))out('CR.'+m,us);
                    return o.apply(this,arguments);
                };
            });}
        });
        out('HOOK','ContentResolver ok');
    }catch(e){out('HOOK-ERR','CR '+S(e,100));}

    // ---- 3. 解码层：MediaExtractor ----
    try{
        var ME=Java.use('android.media.MediaExtractor');
        if(ME.setDataSource){
            ME.setDataSource.overloads.forEach(function(o){
                o.implementation=function(){
                    var a=arguments[0];var v='';try{if(typeof a==='string')v=a;else v=S(a,120);}catch(e){}
                    if(hit(v)||v.indexOf('/')>=0)out('ME.setDataSource',v);
                    return o.apply(this,arguments);
                };
            });
        }
        out('HOOK','MediaExtractor ok');
    }catch(e){out('HOOK-ERR','ME '+S(e,100));}

    // ---- 4. 元数据层：ExifInterface (XMP 解析锚点) ----
    try{
        var EI=Java.use('androidx.exifinterface.media.ExifInterface');
        EI.$init.overloads.forEach(function(o){
            o.implementation=function(){
                var a=arguments[0];var v='';try{if(typeof a==='string')v=a;else v=S(a,120);}catch(e){}
                out('Exif.ctor',v);
                return o.apply(this,arguments);
            };
        });
        out('HOOK','ExifInterface ok');
    }catch(e){out('HOOK-ERR','Exif '+S(e,100));}

    out('READY','pano watch v2 READY');
});
