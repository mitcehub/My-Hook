// ============================================================
// 自研发布参数注入模块 v1（基于 CreationDataOld 深挖实测锚点）
// 注入点：PublishModel.$init -> 反射取 LJIIIIZZ(CreationDataOld) -> 改子孙字段
// 安全：默认 INJECT=false（只读验证）；验证通过后改 true 才写入
// 覆盖：禁言账号(草稿箱)与正常账号(网络发布)两条路径，均经过 PublishModel.$init
// 全程不登录真号、不真实投递，直到真号测试阶段才开 INJECT=true
// ============================================================
Java.perform(function () {

    // ==================== 开关与配置 ====================
    var INJECT = false;          // 默认只读，验证通过；真号测试时显式改 true
    var MAX_APPLY = 2;           // 最多注入次数，避免多次构造重复改
    // ====================================================

    function short(s, n) {
        if (s === null || s === undefined) return "null";
        var str;
        try { str = String(s); } catch (e) { return "<unprintable>"; }
        str = str.replace(/[\r\n\t]/g, " ");
        return str.length > n ? str.slice(0, n) + "…(" + str.length + ")" : str;
    }

    // 反射取字段（按名字遍历 declared fields，兼容混淆短名）
    function getF(obj, name) {
        if (obj === null || obj === undefined) return undefined;
        try {
            var fs = obj.getClass().getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                if (fs[i].getName() === name) {
                    fs[i].setAccessible(true);
                    return { field: fs[i], value: fs[i].get(obj), type: fs[i].getType().getName() };
                }
            }
        } catch (e) { console.log("  [getF-ERR] " + name + " " + short(e, 80)); }
        return undefined;
    }

    function val(obj, name) {
        var s = getF(obj, name);
        return s ? s.value : undefined;
    }

    // 反射写字段并回读验证
    function setF(obj, name, boxedVal) {
        var slot = getF(obj, name);
        if (!slot) { console.log("  [SKIP] field not found: " + name); return false; }
        try {
            slot.field.set(obj, boxedVal);
            var after = slot.field.get(obj);
            console.log("  [SET] " + name + " : " + short(slot.type, 36) +
                "  " + short(slot.value, 50) + " -> " + short(after, 50));
            return true;
        } catch (e) {
            console.log("  [SET-ERR] " + name + " " + short(e, 120));
            return false;
        }
    }

    var Integer = Java.use("java.lang.Integer");
    var Boolean = Java.use("java.lang.Boolean");
    var StringCls = Java.use("java.lang.String");
    function boxInt(v)  { return Integer.valueOf(v); }
    function boxBool(v) { return Boolean.valueOf(v); }
    function boxStr(v)  { return StringCls.valueOf(v); }

    // 取 CameraShootMode 枚举常量
    function cameraModeConst(modeName) {
        try {
            var C = Java.use("com.ss.android.ugc.aweme.shootmode.CameraShootMode");
            var fs = C.class.getDeclaredFields();
            for (var i = 0; i < fs.length; i++) {
                if (fs[i].getName() === modeName) {
                    fs[i].setAccessible(true);
                    return fs[i].get(null);
                }
            }
        } catch (e) { console.log("  [mode-ERR] " + short(e, 100)); }
        return null;
    }

    // ---------- 篡改动作集合（对应 V300 硬编码族）----------
    function applyInjections(cd, tag) {
        console.log("##### APPLY " + tag + " INJECT=" + INJECT + " #####");

        // 1) story: quickStoryModel.a(int)=0, b(boolean)=false
        var q = val(cd, "quickStoryModel");
        if (q) {
            console.log("  [quickStoryModel] before a=" + val(q, "a") + " b=" + val(q, "b") + " q=" + val(q, "q"));
            if (INJECT) {
                setF(q, "a", boxInt(0));         // story_ttl=0
                setF(q, "b", boxBool(false));    // is_story=0
                setF(q, "q", boxBool(false));
            }
        } else console.log("  [quickStoryModel] null");

        // 2) scene: shootModel.cameraShootMode / shootMode
        var sm = val(cd, "shootModel");
        if (sm) {
            console.log("  [shootModel] before cameraShootMode=" + val(sm, "cameraShootMode") +
                " shootMode=" + val(sm, "shootMode"));
            if (INJECT) {
                var quick = cameraModeConst("SHOOT_MODE_QUICK");
                if (quick !== null) setF(sm, "cameraShootMode", quick);
                setF(sm, "shootMode", boxInt(15));
            }
        } else console.log("  [shootModel] null");

        // 3) aigc: recordPropModel.aigcSyncPropPhotoPath / isAigcSyncPropMode
        var rp = val(cd, "recordPropModel");
        if (rp) {
            console.log("  [recordPropModel] before aigcPath=" + val(rp, "aigcSyncPropPhotoPath") +
                " isAigcMode=" + val(rp, "isAigcSyncPropMode") +
                " aiCaptionList=" + val(rp, "aiEffectCaptionModelList"));
            if (INJECT) {
                setF(rp, "aigcSyncPropPhotoPath", null);          // aigc={} 抹除
                setF(rp, "isAigcSyncPropMode", boxStr("0"));
            }
        } else console.log("  [recordPropModel] null");

        // 4) text: editorData.projectStickerData.autoAddText
        var ed = val(cd, "editorData");
        if (ed) {
            var psd = val(ed, "projectStickerData");
            if (psd) {
                console.log("  [projectStickerData] before autoAddText=" + val(psd, "autoAddText"));
                if (INJECT) setF(psd, "autoAddText", boxStr(""));
            }
            console.log("  [editorData] enterFrom=" + val(ed, "enterFrom") + " editorPrePage=" + val(ed, "editorPrePage"));
        }

        // 5) declare: originTextModel=null
        console.log("  [originTextModel] before=" + val(cd, "originTextModel"));
        if (INJECT) setF(cd, "originTextModel", null);

        // 6) charge: passThroughData.unModifyPublishParams
        var pd = val(cd, "passThroughData");
        if (pd) {
            console.log("  [passThroughData] before unModifyPublishParams=" + val(pd, "unModifyPublishParams") +
                " plusIconType=" + val(pd, "plusIconType") +
                " mCreationParamsConfig=" + val(pd, "mCreationParamsConfig"));
            if (INJECT) {
                setF(pd, "unModifyPublishParams", null);          // charge_info 清空
                setF(pd, "mCreationParamsConfig", null);
            }
        }

        // 7) extra: safeData.extraUploadText / imagesExtraUploadText
        var sd = val(cd, "safeData");
        if (sd) {
            console.log("  [safeData] before extraUploadText=" + val(sd, "extraUploadText") +
                " imagesExtraUploadText=" + val(sd, "imagesExtraUploadText"));
            if (INJECT) {
                setF(sd, "extraUploadText", null);
                setF(sd, "imagesExtraUploadText", null);
            }
        }

        // 8) todo: isSyncToDaily
        var td = val(cd, "todoData");
        if (td) {
            console.log("  [todoData] before b=" + val(td, "b") + " d=" + val(td, "d") + " f=" + val(td, "f"));
        }
        console.log("##### APPLY END #####");
    }

    // ---------- hook PublishModel.$init ----------
    var applied = 0;
    try {
        var P = Java.use("com.ss.android.ugc.aweme.shortvideo.publish.PublishModel");
        P.$init.overloads.forEach(function (ov, idx) {
            ov.implementation = function () {
                var r = ov.apply(this, arguments);
                try {
                    var cdSlot = getF(this, "LJIIIIZZ");
                    if (cdSlot && cdSlot.value && applied < MAX_APPLY) {
                        applied++;
                        console.log("========== PublishModel.$init#" + idx + " CD captured (applied=" + applied + ") ==========");
                        applyInjections(cdSlot.value, "PM#" + idx);
                    }
                } catch (e) { console.log("  [hook-ERR] " + short(e, 150)); }
                return r;
            };
        });
        console.log("[INJ] PublishModel.$init hooked overloads=" + P.$init.overloads.length);
    } catch (e) { console.log("[INJ] hook PublishModel err " + short(e, 200)); }

    console.log("[INJ] self_inject_module installed INJECT=" + INJECT);
});
