/*
 * URL <-> 签名头映射（正确版）
 * 注入点：CronetUrlRequest.addHeader(key, value)
 * URL 字段：mInitialUrl / mFinalUrl（反射确认）
 */
function L(s) { console.log('[SIGMAP] ' + s); }
var SIGN_KEYS = /^(x-gorgon|x-ladon|x-argus|x-khronos|x-ss-stub|msToken|x-tt-dt|x-bd-client-key|x-bd-kmsv|x-bd-content-encoding|x-security-argus|X-SS-REQ-TICKET|X-Tt-Token|bd-ticket-guard|x-tt-token|x-tt-passport|x-metasec|x-tt-request-tag|session-tlb-tag|token-tlb-tag|x-vc-bdturing|x-is-hit-mate|x-uc-bypass|x-ttnet|x-tt-bypass|sdk-version|content-type|content-length|x-ttnet-ctl)/i;
var seenPair = {};
function getUrl(obj) {
    try {
        var u = obj.mInitialUrl.value;
        if (u && String(u).indexOf('http') === 0) return String(u).slice(0, 200);
    } catch (e) {}
    try {
        var u2 = obj.mFinalUrl.value;
        if (u2 && String(u2).indexOf('http') === 0) return String(u2).slice(0, 200);
    } catch (e) {}
    return '';
}
Java.perform(function () {
    try {
        var CRU = Java.use('com.ttnet.org.chromium.net.impl.CronetUrlRequest');
        CRU.addHeader.overloads.forEach(function (ol) {
            ol.implementation = function (a, b) {
                try {
                    var k = String(a), v = String(b);
                    if (SIGN_KEYS.test(k)) {
                        var url = getUrl(this);
                        var pair = (url || 'NOURL') + ' || ' + k;
                        if (!seenPair[pair]) {
                            seenPair[pair] = 1;
                            L('HDR ' + k + ': ' + v.slice(0, 400) + '   <<< ' + (url || 'NOURL'));
                        }
                    }
                } catch (e) {}
                return ol.apply(this, arguments);
            };
        });
        L('HOOK_OK addHeader');
    } catch (e) { L('HOOK_ERR ' + String(e).slice(0, 150)); }
    L('=== READY ===');
});
