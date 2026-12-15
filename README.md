# My-Hook · 安卓逆向与 Xposed 工程集

一个项目一个目录。每个目录自带源码、脚本、文档与可复现的构建方式。

## 项目列表

| 目录 | 内容 | 状态 |
|---|---|---|
| [Douyin_Repost](Douyin_Repost/README.md) | 抖音 `aweme_type=12` 转发标志逆向研究（Frida 注入 / 参数矩阵 / 风控结论）+ 自研 LSPosed 模块 Appium Settings 源码 | 已归档 |
| [Hongguo_AdBlock](Hongguo_AdBlock/README.md) | 红果免费短剧（com.phoenix.read）LSPosed 模块：去广告 + 默认清晰度提升到 1080P | 维护中 |

## 目录约定

```
My-Hook/
├── README.md              本文件：项目索引
├── GITHUB推送说明.md      仓库推送说明
├── Douyin_Repost/         项目一：抖音转发标志研究
│   ├── README.md          项目总说明（原仓库根 README）
│   ├── app_source/        自研 LSPosed 模块源码
│   ├── docs/ scripts/ tools/ data/ evidence/ apk/
│   └── ...
└── Hongguo_AdBlock/       项目二：红果去广告 + 1080P
    ├── README.md
    ├── src/               模块源码
    ├── res/ assets/       LSPosed 模块资源
    ├── libs/api-82.jar    Xposed API 编译依赖
    ├── build.ps1          一键构建（javac → d8 → aapt2 → 签名）
    └── Hongguo_AdBlock.apk
```

## 新增项目约定

1. 在根目录新建 `项目名/`，不要直接往根目录堆文件。
2. 项目内自带 `README.md`：功能、原理、目录、构建、验证证据。
3. 构建脚本使用相对路径（`$PSScriptRoot`），不写死本机绝对路径。
4. 大型反编译产物（dex/so/jadx 输出）不入库，见 `.gitignore`。
