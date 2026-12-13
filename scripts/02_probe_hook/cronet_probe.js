Java.perform(function(){
  try{
    var C=Java.use('com.ttnet.org.chromium.net.impl.CronetUrlRequest');
    var ms=C.class.getDeclaredMethods();
    send({type:'LOG',tag:'CRONET',msg:'methods='+ms.length});
    var ctors=C.class.getDeclaredConstructors();
    for(var i=0;i<ctors.length;i++) send({type:'LOG',tag:'CRONET',msg:'CTOR#'+i+' '+ctors[i].toString()});
    for(var i=0;i<ms.length;i++) send({type:'LOG',tag:'CRONET',msg:'M#'+i+' '+ms[i].toString()});
  }catch(e){send({type:'LOG',tag:'CRONET',msg:'ERR '+e});}
});
