# CreationDataOld 深挖与注入锚点实测报告

日期：2026-12-13
环境：抖音 40.6 / Frida attach / 禁言账号（禁言365天，作品存草稿箱）
目标：定位 V300 篡改参数在抖音 40.6 本体中的真实字段落点，为自研注入模块提供实测锚点
边界：全程只读 dump + 禁言账号，不登录真号、不真实投递

---

## 1. 关键结论

**V300 篡改的参数落点全部在 `CreationDataOld`（X.0HJx，全名 `com.ss.android.ugc.aweme.shortvideo.infini.CreationDataOld`）对象树内**，而非此前推测的 `X.0HTf.LIZ(LinkedHashMap)` 发布 API 层。

- `X.0HTf.LIZ(map)` 是网络提交入口 —— 禁言账号走草稿箱，不触发。
- `PublishModel.$init` 是发布数据载体外壳 —— 已实测捕获 2 次，20 字段。
- `CreationDataOld`（`PublishModel.LJIIIIZZ` 字段）—— **才是编辑参数的真实根对象**，本次完整 dump 63 字段 + 多层子对象。

数据流：`拍摄/选素材 → 编辑页 → CreationDataOld(X.0HJx) 构造 → 填充 quickStoryModel/shootModel/recordPropModel/passThroughData/safeData → PublishModel.LJIIIIZZ 引用 → (正常账号) X.0HTf 提交网络`。

自研注入点应放在 **CreationDataOld 构造完成、PublishModel.$init 之前**，改其子孙字段，覆盖禁言与正常账号两条路径。

---

## 2. CreationDataOld 顶层 63 字段（真实 dump）

完整清单见 `analysis/self_creation_data_dump_v2.js` 输出与 `analysis/creation_key_dump.txt`。核心字段：

| 字段 | 类型 | 实测值 | 作用 |
|---|---|---|---|
| `advanceEditorModel` | AdvanceEditorModel | @xxx | 高级编辑（27 字段，含 a-x 布尔开关） |
| `creation` | Creation | @xxx | Composer DSL（album/camera/infiniEditor/publish） |
| `editorData` | InfiniProjectDataOld | @xxx | **编辑工程数据**（packData 含 NLE json，15611B） |
| `quickStoryModel` | X.0GyU | @xxx | **story/限时日常核心**（18 字段） |
| `recordPropModel` | X.0HLd | @xxx | **AIGC/道具参数**（19 字段） |
| `shootModel` | X.0HVx | @xxx | **拍摄/scene 参数**（27 字段） |
| `passThroughData` | X.0HKb | @xxx | **发布透传参数**（35 字段） |
| `safeData` | X.0HSk | @xxx | 安全/抽帧数据（11 字段） |
| `todoData` | X.0HN0 | @xxx | 同步日常标记（5 字段） |
| `publishMobData` | X.0HAD | @xxx | 埋点数据 |

---

## 3. V300 篡改族 → 40.6 真实字段映射（实测）

| V300 篡改族 | 40.6 真实落点 | 类 | 实测字段名/值 |
|---|---|---|---|
| `story_ttl=0` / `is_story=0` | `CD.quickStoryModel` | X.0GyU | `a:int=0`, `b:boolean=false`, `q:Boolean=null`, `f:List=[]` |
| scene=7/11 | `CD.shootModel.cameraShootMode` | CameraShootMode | `SHOOT_MODE_QUICK`（另有 SHOOT_MODE_STORY/STORY_TEXT 枚举） |
| scene 数值 | `CD.shootModel.shootMode` | int | `15` |
| aigc={} | `CD.recordPropModel.aigcSyncPropPhotoPath` | String | `null` |
| aigc 开关 | `CD.recordPropModel.isAigcSyncPropMode` | String | `"0"` |
| AIGC 字幕 | `CD.recordPropModel.aiEffectCaptionModelList` | List | `[]` |
| text_info 伪造 | `CD.editorData.projectStickerData.autoAddText` | String | `""` |
| text 模板 | `CD.editorData.projectStickerData.textTemplateKeywordSet` | Set | `[]` |
| 用户声明清空 | `CD.originTextModel` | EditOriginTextModel | `null` |
| charge_info | `CD.passThroughData.unModifyPublishParams` | UnModifyPublishParams | `null` |
| extra 上传文本 | `CD.safeData.extraUploadText` / `imagesExtraUploadText` | Map | `null` |
| creationParamsConfig | `CD.safeData.creationParamsConfig` | X.0Hot | `forceNotDisplayHashSticker=false`, `shouldDisplayHashSticker=false` |
| 同步日常 | `CD.todoData.isSyncToDaily` | boolean | `false`（字段 e/b/d/f，均 false） |
| 发布来源 | `CD.passThroughData.plusIconType` | String | `"fast_cross_trigger"` |

### 3.1 quickStoryModel（X.0GyU）完整字段（story 核心）

方法 24 个（LIZ/LIZIZ/LIZJ/…/LJJ + describeContents + writeToParcel），字段 18 个：

```
a:int=0          b:boolean=false   d:Boolean=null    e:Integer=null
f:List=[]        g:Integer=null    h:Integer=null    i:String=null
j:String=null    k:String=null     l:String=null     m:Integer=null
n:Integer=null   o:Integer=null    p:String=null     q:Boolean=null
CREATOR          r:int=8
```

对照 V300 `story_ttl=0` / `is_story=0`：`a=0`（int）、`b=false`（boolean）即为故事时长与标记位的最可能映射。

### 3.2 recordPropModel（X.0HLd）AIGC 字段

```
aigcSyncPropPhotoPath : String = null
isAigcSyncPropMode    : String = "0"
aiEffectCaptionModelList : List = []
fromPropEffectId      : String = "50600267"
propId                : String = "50600267"
recordShowPropIds     : List = [50600267, ...]
```

V300 `aigc={}` 对应清空这些字段；`text_info` 伪造对应 `aiEffectCaptionModelList`。

---

## 4. PublishModel 外壳（复核）

`PublishModel.$init` 20 字段，`LJIIIIZZ = CreationDataOld`（X.0HJx），`LJIILLIIL = LandingInfo`。构造入参 11 个，入参[7]=CreationDataOld，入参[10]=发布会话 ID。两次构造差异仅 `LIZJ`（发布状态 1→0）。详见 `analysis/publish_model_capture.txt`。

---

## 5. 注入模块设计（基于实测锚点）

**注入时机**：hook `PublishModel.$init`，在 `ov.apply()` 之后、`return r` 之前，通过反射取 `this.LJIIIIZZ`（CreationDataOld），再改其子孙字段。

**为什么选这里**：
1. 此方法禁言账号也调用（实测 2 次），正常账号同样调用 —— 两条路径通用。
2. 此时 CreationDataOld 已完全构造，字段可写。
3. 早于 X.0HTf 网络提交，参数改动会进入后续发布请求。

**注入字段清单**（对应 V300 篡改族，见第 3 节映射表）：
- story：`quickStoryModel.a=0`, `quickStoryModel.b=false`
- scene：`shootModel.cameraShootMode=SHOOT_MODE_QUICK`, `shootMode=15`
- aigc：`recordPropModel.aigcSyncPropPhotoPath=null`, `isAigcSyncPropMode="0"`
- text：`editorData.projectStickerData.autoAddText`
- declare：`originTextModel=null`
- charge：`passThroughData.unModifyPublishParams`
- extra：`safeData.extraUploadText`

**安全检查**：注入前先 dump 原值 → 改值 → dump 新值，验证写入生效（禁言账号可完整验证，无需真号）。

### 5.1 注入模块实测结果（self_inject_module.js）

| 验证项 | 结果 |
|---|---|
| hook 安装 | `PublishModel.$init hooked overloads=1`，主进程+沙箱进程均成功 |
| 只读模式（INJECT=false） | 8 组字段路径全部命中，值与深挖一致（见 `analysis/inject_verify.txt`） |
| 写入模式（INJECT=true） | 全部 `[SET]` 成功无 `[SET-ERR]`，回读验证生效（`q: null -> false`）；触发 2 次构造均稳定，无崩溃（见 `analysis/inject_write_verify.txt`） |
| 链路佐证 | `editorPrePage=infini_publish` / `publish_retry` / `camera_record_video` —— 确认处于发布链路 |

### 5.2 关键修正：默认值 = V300 目标值 + story 标记不在本层

两个必须记录的实测发现：

1. **抖音默认构造的参数已等于 V300 目标值**：普通拍摄时 `quickStoryModel.a=0`、`b=false`、aigc 空、declare 空 —— 这些字段本就是"正常永久作品"默认值。因此注入模块把它们"改成目标值"在普通作品上没有实际差异；其价值在于**对抗非默认场景的强制改写**（如被其他 hook/模板改成 story/AIGC 态时拉回）。

2. **story 标记不在 `PublishModel.$init` 构造时写入**：实测点击"限时日常"触发 story 发布，构造时字段仍为 `a=0 b=false`，仅 `plusIconType` 从 `fast_cross_trigger`→空。说明 story/ttl 的最终值在 `CreationDataOld → 发布请求参数`的转换层写入，**晚于 PublishModel 构造**。

**结论修正**：`PublishModel.$init` 是稳定的 hook 锚点（可读写、两条路径通用、验证充分），但若目标是"限时日常转永久作品"，需补充 hook 更下游的 `CreationDataOld → 发布参数转换`方法。当前模块作为**通用参数强制归位器**有效（保证字段处于 V300 目标态），作为"story 转作品"专用工具需下游锚点。

---


## 6. 设备环境（已记录的坑）

1. **崩溃根因**：抖音启动瞬间若 root frida 已在运行 → 触发反调试 SDL 主动 SIGSEGV（fault addr 低12位固定 c68）。正确时序：抖音先起 → frida 后起 → attach。杀 frida 后抖音可正常启动，已验证。
2. **frida 权限**：必须用 `su -c` 以 root 启动 `/data/local/tmp/frida-server16`（`adb root` 不可用，生产版）。
3. **进程关键字**：`frida_attach.py` 用 `main` 匹配不到（进程名是"抖音"），须用 `all`。
4. **UI 流程坐标**：首页"+"=[540,2300]；限制弹窗"我知道了"=[415,1639]；切视频 tab=[700,1790]；拍摄键=[540,1994]；下一步=[795,2280]；发作品=[834,2273]。

---

## 7. 证据文件

- `analysis/self_creation_data_dump_v2.js` — 全字段 dump 脚本（成功）
- `analysis/creation_key_dump.txt` — 关键词过滤 dump（492 命中）
- `analysis/self_story_aigc_probe.js` — 定点子对象 dump 脚本（Java.choose）
- `analysis/story_aigc_probe.txt` — 定点 dump 输出（968 行）
- `analysis/publish_model_capture.txt` — PublishModel 外壳捕获
