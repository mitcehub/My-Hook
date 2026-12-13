// 枚举网络上传/请求相关类，确定发布请求的真实 hook 点
Java.perform(function () {
    var RE = /UploadDataProvider|UploadDataSink|CronetUrlRequest|ByteArrayUpload|ChunkedUpload|NetworkClient|TTNet/i;
    var all = Java.enumerateLoadedClassesSync();
    var hits = all.filter(function (c) { return RE.test(c); });
    send({ tag: 'SUM', loaded: all.length, hits: hits.length });
    hits.forEach(function (c) { send({ tag: 'C', name: c }); });
});
