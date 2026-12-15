# APK 样本

## 自研模块（Appium Settings）
- `AppiumSettings_v3.4_sharefrom.apk`：**当前最佳版本**（versionCode=7，debug.keystore 签名）。LSPosed 模块，scope `com.ss.android.ugc.aweme`。
  - 能力：转发标 `aweme_type=12` + 右上角转发图标 `share_from` + FH/FW 画幅 `create_scale_type` + 全景 GSpherical XMP + 特效 `stickers=101353263` + 自有原声。
  - 真发已验证：转发图标与全景蓝标共存，无"@源作者"贴纸、无声音截断、无黑屏。
  - 构建/签名见 `docs/02_主线突破/v3.x 系列报告`。

## 搬运工具样本（逆向研究）
各版本演进样本：V60 / V90 / V100 / V200 / V300 / 转发通道版。
仅用于逆向工程版本对比研究，请勿用于任何实际账号或违反平台条款的行为。
- `系统设置-转发通道版.apk`：**复制参数机制**的基线版本（V90 基础），取参字段与 V300 字节级一致。
