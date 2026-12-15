# Appium Settings（LSPosed 模块）代码说明

> 供后续 AI / 开发者代码审查使用。最后更新 2026-12-14 17:40。
> 模块包名 `com.wb.douyin.module`，LSPosed 作用域 `com.ss.android.ugc.aweme`（抖音 40.6）。
> 用途：抖音「转发(aweme_type=12)」发布链路的参数注入 + 源作品信息取参 + 全景文件注入 + 悬浮配置面板。

---

## 1. 目录与文件职责

```
app/src/main/java/com/wb/douyin/
├── HookEntry.java              Xposed 入口，安装各 hook、管理悬浮 UI 生命周期
├── Config.java                 配置/取参缓存（SharedPreferences: wb_douyin_module）
├── core/
│   ├── AwemeResolver.java      反射扫描当前 Aweme 对象 → 源作品字段
│   └── DigestGenerator.java    取参编排：调 Resolver → 写缓存 → 复制剪贴板
├── inject/
│   ├── PublishInjector.java    核心：hook Request.$init，改写 create/aweme body（含 preflight 阻断）
│   ├── FwdBuilder.java         构造 12 号转发注入字段（固定模板 + 动态源字段）
│   ├── FwdTemplate.java        硬编码固定字段表 FIXED[][]（官方 body_1579 抓包模板）
│   └── ReplacementTO.java      动态代理替换 TypedOutput / OkHttp RequestBody.writeTo()
├── pano/
│   ├── PanoInjector.java       MP4 注入 GSpherical XMP/meta box + 修正 stco/co64
│   └── PanoFileHook.java       轻量 hook MediaMetadataRetriever/MediaExtractor.setDataSource 触发全景注入
└── ui/
    ├── FloatButton.java        透明底黄色大字悬浮按钮：单击取参、长按开面板、固定居中不可拖
    ├── ChannelPanel.java       配置面板（功能选择/音频来源两个下拉 + 确定）
    └── DebugLog.java           文件日志 ui_debug.txt
assets/xposed_init              入口类声明：com.wb.douyin.HookEntry
AndroidManifest.xml             label=Appium Settings，xposedminversion=82，scope 抖音
```

## 2. 核心链路

### 2.1 取参（悬浮黄字单击）
`FloatButton`（ACTION_UP 且非长按）→ `DigestGenerator.generate()` → `AwemeResolver` 反射当前作品对象，
提取 `aid / mid / uid / secUid / nickname / createTime / duration / desc / music_id` →
写 `Config.KEY_SHARE_INFO`（JSON 缓存）+ 复制剪贴板。

### 2.2 发布注入（`PublishInjector.onRequest`）
hook `com.bytedance.retrofit2.client.Request.$init` 后置，识别 `getUrl().contains("create/aweme")`：
1. 读原 body → `FwdBuilder.build(shareInfo)` 得到待覆盖字段 map
2. `applyFields()` 逐字段 setField（存在则替换，不存在则追加）
3. **原声修复**：`audio_mode==1` 时 `dropFields({"music_id","music_edited_from"})` 真删别人音乐ID
4. 强制 `aweme_type=12`、`create_scale_type=Config.scaleValue()`
5. 清日常标记（is_story / is_25_story / user_story_ttl 等）
6. `ReplacementTO` 替换 body（`body` 字段 + `requestBody` 字段）
7. `dumpBody()` 落盘 `inject_body_N.txt`
8. **`preflight==true` 时抛 `RuntimeException("WB_PREFLIGHT_BLOCK")` 阻断**；false 则放行真发

### 2.3 通道与音频
- `channel=1→create_scale_type=["f_w"]`（FW），`channel=2→["f_h"]`（FH），两者与 `aweme_type=12` 正交
- `audio_mode=0` 引用源音源（注入 `music_id=源mid` + `music_selected_from=others_share`）→ 会播放别人声音
- `audio_mode=1` 自有原声（删 music_id + `music_selected_from=original` + `origin_volume=100` + `music_volume=空`）→ 从我们视频音轨抽原声

## 3. 当前版本状态（重要）

### 3.1 检验模式已停用（UI 隐藏，代码保留）
- `ChannelPanel`：检验模式下拉的 3 行 `addView` + 确认里的 `mi` 读取已注释，`spMode`/`MODE_LABELS` 保留作恢复用；
  点确定时**强制 `Config.setPreflight(false)`**，覆盖历史残留的 true。
- `Config.preflight()`：默认值由 `true` 改为 `false`（真发态）。
- **`PublishInjector` 第 141-144 行的 preflight 阻断逻辑完整保留，未删除**——需要恢复检验模式时：
  ① 把 `Config.preflight()` 默认改回 `true`（或调用 `setPreflight(true)`）；
  ② 取消 `ChannelPanel` 里 3 行 addView + `mi` 读取 + Toast 分支的注释即可。
- 手机端 `wb_douyin_module.xml` 已切为 `preflight=false`（真发态）。

### 3.2 配置默认值
| 键 | 默认 | 说明 |
|---|---|---|
| channel | 0（未选，不注入） | 1=FW / 2=FH |
| inject_on | false | 面板确定时置 true |
| pano_on | true | 全景文件注入 |
| effect_on | true | 特效 101353263 |
| audio_mode | 1（原声） | 0=源音，1=自有原声 |
| preflight | **false（真发）** | true=阻断检验 |

## 4. 验证证据路径

- 检验模式音频修复实测：`../analysis/原声修复检验模式实测_20261214.md`、`../analysis/capture/preflight_test3/inject_body_1.txt`
- 声音/黄字修复说明：`../analysis/声音与黄字问题修复_20261214.md`
- FW/FH 双通道检验报告：`../analysis/AppiumSettings检验模式测试报告_20261214.md`
- 音乐问题诊断：`../analysis/音乐空白页问题诊断_20261214.md`

## 5. 构建与签名（本机环境，坑已记录）

- 无 gradlew，用 `~/.gradle/wrapper/dists/gradle-8.11.1-bin/.../gradle-8.11.1/bin/gradle assembleRelease --offline --no-daemon`
- JDK17 在 `C:\Users\Ming\AndroidDev\jdk17`（gradle.properties 已配 `org.gradle.java.home`）
- SDK 在 `C:\Users\Ming\AndroidDev\sdk`（build-tools/35.0.0）
- **签名必须 zipalign + apksigner**（jarsigner 出的包 targetSDK35 安装报 resources.arsc 未对齐）：
  ```
  zipalign -f -p 4 app-release-unsigned.apk aligned.apk
  apksigner sign --ks ~/.android/debug.keystore --ks-pass pass:android --key-pass pass:android --out signed.apk aligned.apk
  ```
- 升级模块后必须 `am force-stop com.ss.android.ugc.aweme` 让 hook 重新加载

## 6. 审查关注点（供后续 AI 重点看）

1. `PublishInjector.applyFields/setField/dropFields` 的正则是否对 urlencoded 值安全（`setField` 已对 `$` 转义）
2. `ReplacementTO` 动态代理在宿主 classloader 下的可见性与 body 替换完整性
3. `FwdBuilder` 动态字段与官方 body_1579 模板的一致性
4. `PanoFileHook` 只 hook 媒体解码锚点，避免全量文件流 hook 导致抖音 ANR
5. preflight 代码保留但 UI 隐藏后，是否存在其它路径把 preflight 置回 true（面板确定已强制 false）
