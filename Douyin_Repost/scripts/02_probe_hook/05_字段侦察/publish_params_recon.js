/*
 * 只读发布参数侦察：在"点下一步后、点发布前"提取发布参数 Map 与创作数据，
 * 聚焦转发(shareInfo/aid/mid)与音频(music/owner)标记。全程不修改、不发布、不 BLOCK。
 */
'use strict';
function S(o,n){if(o==null)return 'null';try{o=String(o)}catch(e){return '?'};return o.length>n?o.slice(0,n):o;}
function L(tag,msg){try{send({type:'LOG',tag:tag,msg:S(msg,2000)})}catch(e){}}

var KEY=/shareInfo|aweme_id|aid|mid|music|share_from|is_share|alienat|aweme_type|owner|sec_uid|nickname|create_time|original|avatar|author|extra|anchor|text_info|aigc|story/i;

Java.perform(function(){
    L('INIT','publish params recon installed');

    // ---- 发布参数 Map 入口 X.0HTf ----
    var hitHTF=0;
    try{
        var T=Java.use('X.0HTf');
        ['LIZ','LIZIZ','LIZJ','LIZLLL'].forEach(function(mn){
            if(!T[mn])return;
            T[mn].overloads.forEach(function(ov){
                ov.implementation=function(){
                    // 找 LinkedHashMap 参数
                    for(var i=0;i<arguments.length;i++){
                        var a=arguments[i];
                        try{
                            if(a && a.getClass && a.getClass().getName().indexOf('Map')>=0){
                                var it=a.entrySet().iterator();var cnt=0;var keys=[];
                                while(it.hasNext() && cnt<200){
                                    var e=it.next();var k=S(e.getKey(),80);keys.push(k);
                                    var ks=k.toLowerCase();
                                    if(KEY.test(ks)){
                                        L('HTF.'+mn+'.KEY',k+' = '+S(e.getValue(),500));
                                    }
                                    cnt++;
                                }
                                if(hitHTF<6)L('HTF.'+mn+'.MAP','size='+cnt+' keys=['+keys.slice(0,80).join('|')+']');
                            }
                        }catch(err){}
                    }
                    hitHTF++;
                    return ov.apply(this,arguments);
                };
            });
        });
        L('HOOK','X.0HTf ok');
    }catch(e){L('HOOK-ERR','X.0HTf '+S(e,120));}

    // ---- PublishModel.$init -> CreationDataOld 关键字段 ----
    try{
        var P=Java.use('com.ss.android.ugc.aweme.shortvideo.publish.PublishModel');
        P.$init.overloads.forEach(function(ov,idx){
            ov.implementation=function(){
                var r=ov.apply(this,arguments);
                try{
                    var cls=this.getClass();var fs=cls.getDeclaredFields();
                    for(var i=0;i<fs.length;i++){
                        var f=fs[i],fn=f.getName();
                        if(!/LJIIIIZZ|CreationData|share|music|aigc|story/i.test(fn))continue;
                        try{
                            f.setAccessible(true);var v=f.get(this);
                            if(v==null)continue;
                            // 若是 CreationDataOld，递归 dump 命中 KEY 的字段
                            var vc=v.getClass();var vf=vc.getDeclaredFields();
                            L('PM.child',fn+' : '+vc.getName()+' fields='+vf.length);
                            for(var j=0;j<vf.length;j++){
                                var sf=vf[j],sn=sf.getName();
                                if(!KEY.test(sn))continue;
                                try{sf.setAccessible(true);var sv=sf.get(v);
                                    L('PM.CD.'+sn,sn+' : '+S(sv,400));
                                }catch(e2){}
                            }
                        }catch(e3){}
                    }
                }catch(e4){L('PM.err',S(e4,100));}
                return r;
            };
        });
        L('HOOK','PublishModel ok');
    }catch(e){L('HOOK-ERR','PublishModel '+S(e,120));}

    // ---- 发布请求体 Cronet UploadDataProvider (只读观察 body) ----
    try{
        var C=Java.use('org.chromium.net.CronetUrlRequest');
        if(C.start){
            C.start.overloads.forEach(function(ov){
                ov.implementation=function(){
                    try{
                        var u=this.getUrl();
                        if(u && S(u,300).indexOf('create/aweme')>=0){
                            L('CRONET.PUBLISH',S(u,300));
                            // 尝试读 upload provider 的 body
                            try{
                                var f=this.getClass().getDeclaredField('a');
                            }catch(e){}
                        }
                    }catch(e){}
                    return ov.apply(this,arguments);
                };
            });
        }
        L('HOOK','Cronet ok');
    }catch(e){L('HOOK-ERR','Cronet '+S(e,120));}

    L('READY','publish params recon READY');
});
