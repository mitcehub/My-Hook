/*
 * 只读监控：观察抖音处理 test_pano.mp4 时是否重写文件/抹掉 XMP
 * 不发布、不修改，只记录 FileInputStream / RandomAccessFile / Files.move / renameTo
 */
'use strict';
function S(s,n){if(s==null)return 'null';try{s=String(s)}catch(e){return '?'};return s.length>n?s.slice(0,n):s;}
function out(tag,msg){try{send({type:'LOG',tag:tag,msg:S(msg,500)})}catch(e){}}
var TARGET='test_pano';

Java.perform(function(){
    out('INIT','pano file watch installed');

    // FileInputStream 打开路径
    try{
        var FIS=Java.use('java.io.FileInputStream');
        FIS.$init.overloads.forEach(function(ov,idx){
            ov.implementation=function(a){
                var p='';
                try{ if(typeof a==='string')p=a; else if(a.getPath)p=a.getPath(); else if(a.getAbsolutePath)p=a.getAbsolutePath(); }catch(e){}
                if(p && p.indexOf(TARGET)>=0) out('FIS.open','path='+p);
                return ov.apply(this,arguments);
            };
        });
        out('HOOK','FileInputStream ok');
    }catch(e){out('HOOK-ERR','FIS '+S(e,120));}

    // RandomAccessFile 打开（V300 注入用的就是它）
    try{
        var RAF=Java.use('java.io.RandomAccessFile');
        RAF.$init.overloads.forEach(function(ov,idx){
            ov.implementation=function(a,b){
                var p='';
                try{ if(typeof a==='string')p=a; else if(a.getPath)p=a.getPath(); }catch(e){}
                if(p && p.indexOf(TARGET)>=0) out('RAF.open','path='+p+' mode='+b);
                return ov.apply(this,arguments);
            };
        });
        out('HOOK','RandomAccessFile ok');
    }catch(e){out('HOOK-ERR','RAF '+S(e,120));}

    // FileOutputStream 写入（抹掉XMP会发生）
    try{
        var FOS=Java.use('java.io.FileOutputStream');
        FOS.$init.overloads.forEach(function(ov,idx){
            ov.implementation=function(a,b){
                var p='';
                try{ if(typeof a==='string')p=a; else if(a.getPath)p=a.getPath(); }catch(e){}
                if(p && p.indexOf(TARGET)>=0) out('FOS.WRITE','path='+p+' <<< REWRITE!');
                return ov.apply(this,arguments);
            };
        });
        out('HOOK','FileOutputStream ok');
    }catch(e){out('HOOK-ERR','FOS '+S(e,120));}

    // java.io.File.renameTo
    try{
        var F=Java.use('java.io.File');
        F.renameTo.implementation=function(dst){
            var s=this.getPath(), d=dst?dst.getPath():'';
            if((s.indexOf(TARGET)>=0)||(d.indexOf(TARGET)>=0)) out('File.renameTo',s+' -> '+d);
            return this.renameTo(dst);
        };
        out('HOOK','File.renameTo ok');
    }catch(e){out('HOOK-ERR','renameTo '+S(e,120));}

    out('READY','pano file watch READY');
});
