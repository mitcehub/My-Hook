# Hongguo_AdBlock

红果免费短剧（`com.phoenix.read` 7.2.7.32）LSPosed 模块：**去广告 + 默认清晰度提升到 1080P**。

## 功能

### 1. 去广告
红果的广告分两条链路，7.2.7.32 上真正起作用的是短剧"中插广告"：

**1) 短剧中插广告（当前版本的实际入口）**
短剧播放页里的整屏广告由一站式广告（OneStopAd）数据 Provider 请求后插入：

| 类 | 场景 | 判断方法 | 请求方法 |
|---|---|---|---|
| `vc2.k`（`SingleInsertAdOneStopDataProviderImpl`） | 竖版短剧 | `o()` | `p(int)` |
| `dc2.k`（`SingleInsertLandscapeAdDataProviderImpl`） | 横版/横屏短剧 | `s()` | `t(int)` |

模块把判断方法恒定为 false，并直接跳过请求方法，广告数据不请求，自然不会插入播放流。

**2) NsAdApi 广告开关（兼容老版本兜底）**
`com.dragon.read.component.biz.api.NsAdApi`（实现 `com.dragon.read.component.biz.impl.NsAdImpl`）里的一组
`enableXxx()` 开关：`enableRecommendFlowAd`、`enableSeriesFeedTopViewAd`、`enableProgressAd`、
`enableFrontAdInspire`、`enableShowInspireVideoInChapterEndAdLine`、`isSplashConfigEmpty`、
`onTopViewSplashAd` 等，仍统一改成关闭 / 置空。

> 注意：7.2.7.32 上这组 `enableXxx()` 在 APK 内没有调用点（反编译确认），
> 单纯 hook 它们对广告无效，所以保留为老版本兜底，真正生效的是上面的中插广告链路。


### 2. 默认清晰度 1080P
播放前清晰度由 `ds3.o$a.a` / `ds3.o$a.d` 决定（默认 720P）。
模块在返回后，若视频支持 1080P（`ExtremelyHigh`，其次 `ExtremelyHighPlus`）就替换；
不支持时保持原结果。播放器内手动切换清晰度不受影响。

## 目录

```
Hongguo_AdBlock/
├── AndroidManifest.xml      LSPosed 模块声明（包名 com.ming.hongguo.quality）
├── src/com/ming/hongguo/quality/
│   ├── MainHook.java        入口：装清晰度 hook + 去广告
│   ├── SelectorHook.java    清晰度替换逻辑
│   └── AdBlock.java         去广告（短剧中插广告 + NsAdApi 开关兜底）
├── res/ assets/             模块资源与 xposed_init
├── libs/api-82.jar          Xposed API（编译期依赖）
├── build.ps1                一键构建
├── hongguo.jks              自用签名（保证升级覆盖安装）
└── Hongguo_AdBlock.apk      构建产物
```

## 构建

环境：JDK 11+、Android SDK（build-tools 34 / platform android-34）、Python 3。

```powershell
# 可选：指定 SDK 路径，未指定时用 ANDROID_HOME / ANDROID_SDK_ROOT / C:\tools\android-sdk
$env:ANDROID_HOME = "C:\tools\android-sdk"
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

流程：`javac --release 11` → `d8` → `aapt2 compile/link` → 写入 classes.dex → `zipalign` → `apksigner`。

> 注意：javac 必须 `--release 11`；`--release 8` 配合匿名内部类会让 d8 NPE。

## 安装

1. 安装 `Hongguo_AdBlock.apk`。
2. LSPosed 中启用模块，作用域勾选「红果免费短剧」。
3. 强制停止红果后重新打开。

## 验证（LSPosed 日志）

```
[HongguoQuality] adblock: vc2.k#p skipped          # 竖版短剧中插：已拦截广告请求
[HongguoQuality] adblock: dc2.k#t skipped          # 横版短剧中插：已拦截广告请求
[HongguoQuality] adblock: impl = com.dragon.read.component.biz.impl.NsAdImpl
[HongguoQuality] adblock: enableRecommendFlowAd -> false
[HongguoQuality] a: H_High -> ExtremelyHigh
```

日志位置：`/data/adb/lspd/log/modules_*.log`。

## 说明

- 类名（`vc2.k` / `dc2.k`）随 App 版本变化，升级后如果日志出现 `hook ... failed`，需要按新版本重新定位。
- 开屏广告是否出现还受服务端投放控制；服务端不下发时，`isSplashConfigEmpty` 等 hook 不会打印日志属正常。
