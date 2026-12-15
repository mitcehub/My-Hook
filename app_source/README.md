# Appium Settings —— LSPosed 模块源码

自研发布注入模块完整可编译工程，对应产物 `apk/AppiumSettings_v3.4_sharefrom.apk`（versionCode=7 / versionName 3.4）。
模块在 LSPosed 中显示名 **Appium Settings**，scope 为抖音 `com.ss.android.ugc.aweme`。源码与界面按约定不含"搬运"字眼。

## 功能

| 能力 | 实现 |
|---|---|
| 转发标 | 发布 body 写 `aweme_type=12`（官方转发为 109，此处改写触发异化结算） |
| 转发图标 | 注入 `share_from=<源aid>`，单独控制作品页右上角循环箭头（v3.4 真发验证） |
| FH/FW 画幅 | `create_scale_type=["f_h"]` / `["f_w"]`，与作品类型正交 |
| 全景 | MP4 文件层注入 GSpherical XMP（`PanoInjector`，已修 moov 在末尾时的 stco/co64 offset 错位） |
| 特效 | `stickers=101353263` 等 4 字段（实测回填到作品 `follow_material_info.edit_effect_list`） |
| 原声 | 真删 `music_id`/`music_edited_from` + `music_selected_from=original`，服务端从视频音轨抽取 |
| 悬浮 UI | 大字「点击复制视频信息」单击取参、长按 600ms 开面板；发布页隐藏 |

字段语义的完整字典见 `docs/01_核心原理/抖音发布参数标记定义字典_官方风格_20261214.md`。

## 目录

```
app/src/main/java/com/wb/douyin/
  Config.java              配置/取参缓存（SP）
  HookEntry.java           入口
  core/                    AwemeResolver、DigestGenerator
  inject/                  PublishInjector（body 改写核心）、FwdBuilder、FwdTemplate、ReplacementTO
  pano/                    PanoInjector、PanoFileHook（GSpherical XMP）
  ui/                      FloatButton、ChannelPanel
  util/                    DebugLog
app/src/main/assets/       xposed_init、fwd_fixed.properties、fwd_template.json
libs/                      Xposed API 82（compileOnly，编译必需）
docs/                      代码说明与审查批注
```

## 构建

工程无 `gradlew`，使用全局 Gradle 8.11.1 + JDK17 离线构建：

```bash
GRADLE=~/.gradle/wrapper/dists/gradle-8.11.1-bin/bpt9gzteqjrbo1mjrsomdt32c/gradle-8.11.1/bin/gradle
"$GRADLE" assembleRelease --offline
```

本机需设置 `local.properties` 的 `sdk.dir` 与 `gradle.properties` 的 `org.gradle.java.home`（均已从仓库剔除，按本机环境填写）。

签名铁律：targetSDK 35 必须先用 `zipalign -f -p 4` 对齐，再用 `apksigner` 签名；**不能用 jarsigner**（resources.arsc 未对齐会导致安装失败 -124）：

```bash
zipalign -f -p 4 unsigned.apk aligned.apk
apksigner sign --ks <keystore> --ks-pass pass:<pwd> --key-pass pass:<pwd> --out signed.apk aligned.apk
```

安装后需在 LSPosed 启用模块并勾选抖音作用域，随后 force-stop 抖音以重载 hook。

## 发布红线

分析脚本默认安全态；真发由模块面板配置控制，发布动作始终由用户本人点击。项目曾出现限流风控，技术闭环与平台风控定性是两件事。详见 `docs/00_结论先读/项目约定与红线.md`。
