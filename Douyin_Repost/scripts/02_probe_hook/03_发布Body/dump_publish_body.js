/*
 * 只读+dump 发布请求体：hook 发布参数 Map 构造点 X.0HTf，
 * 把完整 key/value 打出来（重点看 video_labels / label_type 是否存在于请求体），
 * dump 后抛异常阻断，避免真的把作品发出去。
 */
'use strict';
function S(o, n) { if (o == null) return 'null'; try { o = String(o); } catch (e) { return '?'; } return o.length > n ? o.slice(0, n) : o; }

var BLOCK = true;
var dumped = 0;

Java.perform(function () {
    send({ tag: 'INIT', block: BLOCK });

    var T;
    try { T = Java.use('X.0HTf'); } catch (e) { send({ tag: 'NO_CLASS', err: S(e, 120) }); return; }

    var names = [];
    try {
        T.class.getDeclaredMethods().forEach(function (m) { names.push(m.getName()); });
    } catch (e) { }
    send({ tag: 'METHODS', list: names });

    names.forEach(function (mn) {
        if (typeof T[mn] === 'undefined' || !T[mn].overloads) return;
        T[mn].overloads.forEach(function (ov) {
            ov.implementation = function () {
                for (var i = 0; i < arguments.length; i++) {
                    var a = arguments[i];
                    var cn = '';
                    try { cn = a.getClass().getName(); } catch (e) { continue; }
                    if (cn.indexOf('Map') < 0) continue;
                    try {
                        var it = a.entrySet().iterator();
                        var kv = [];
                        while (it.hasNext() && kv.length < 400) {
                            var e = it.next();
                            kv.push(S(e.getKey(), 60) + ' = ' + S(e.getValue(), 400));
                        }
                        var hasLabel = kv.join('\n').toLowerCase().indexOf('label') >= 0;
                        send({ tag: 'BODY', method: mn, size: kv.length, hasLabel: hasLabel, kv: kv });
                        dumped++;
                    } catch (e2) { }
                }
                if (BLOCK && dumped === 1) {
                    send({ tag: 'BLOCKED', method: mn });
                    throw new Error('AUDIT_BLOCK_PUBLISH_BODY');
                }
                return ov.apply(this, arguments);
            };
        });
    });

    send({ tag: 'READY', hooked: names.length });
});
