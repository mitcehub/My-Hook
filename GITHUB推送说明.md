# GitHub 推送说明

## 仓库

- 目标仓库：`git@github.com:mitcehub/My-Hook.git`
- 分支：`main`
- 定位：安卓逆向 / Xposed 工程合集，**一个项目一个目录**

## 目录结构

```
My-Hook/
├── README.md              项目索引
├── Douyin_Repost/         项目一：抖音 aweme_type=12 转发标志研究（原 DouyinHook 内容）
└── Hongguo_AdBlock/       项目二：红果免费短剧 去广告 + 1080P LSPosed 模块
```

## 认证方式

使用 GitHub 专用 ed25519 SSH key（`~/.ssh/id_ed25519_github`），已通过 `~/.ssh/config` 中的 `Host github.com` 别名自动选用，不影响原有的内网路由器 key。

公钥指纹标注：`github-douyin-research`

## 本地同步命令

本地分支名为 `master`，远端为 `main`，推送时注意映射：

```bash
cd "C:/Users/Ming/Documents/Trae-CN/temp_20261215_02/My-Hook"
git fetch origin
git pull --rebase origin main
git push origin HEAD:main
```

## 说明

- 反编译源码、大型 APK/so、frida-server 未纳入；仅保留脚本、报告、核心证据与搬运工具样本。
- 所有注入脚本默认 `GO=false` 安全态，抖音项目已停止真号投放。
- 新项目请放在独立目录，并在根 README 的项目列表里登记。
