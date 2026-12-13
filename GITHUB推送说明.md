# GitHub 推送说明（已完成）

## 推送结果

- 目标仓库：`git@github.com:mitcehub/DouyinHook.git`
- 分支：`main`（首次提交 `419f76c`）
- 文件数：231（脚本 / 工具 / 文档 / 数据 / 证据 / 6 个 APK 样本）
- 状态：已成功推送，`origin/main` 与本地一致

## 认证方式

使用 GitHub 专用 ed25519 SSH key（`~/.ssh/id_ed25519_github`），已通过 `~/.ssh/config` 中的 `Host github.com` 别名自动选用，不影响原有的内网路由器 key。

公钥指纹标注：`github-douyin-research`

## 本地同步命令

本地分支名为 `master`，远端为 `main`，推送时注意映射：

```bash
cd "C:/Users/Ming/Desktop/逆向抖音/抖音逆向研究_整理版"
git fetch origin
git pull --rebase origin main
git push origin HEAD:main
```

## 说明

- 之前判断 `mitcehub/DouyinHook` 为 404 是**认证前的误判**：未授权的 GitHub API 对私有仓库同样返回 404。用户提供 SSH key 后确认仓库存在且为空。
- 反编译源码、大型 APK/so、frida-server 未纳入；仅保留脚本、报告、核心证据与 6 个搬运工具 APK。
- 所有注入脚本默认 `GO=false` 安全态，项目已停止真号投放。
