# GitHub 推送说明（待完成认证）

整理已全部就绪：本目录已是 git 仓库，含 1 个初始 commit（230 文件）。

## 需要你做的一步：把公钥添加到 GitHub

本机新建了 GitHub 专用 SSH key（**不影响**原有的内网路由器 key）。请复制下面这一整行公钥：

```
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIIorWpGGnRSrFsQzOAzQIMw4oAozlwnzNZkb6IoQwiXX github-douyin-research
```

添加到 GitHub：
1. 打开 https://github.com/settings/keys
2. 点 **New SSH key**
3. Title 随便填（如 `douyin-research`），Key type 选 `Authentication Key`
4. 粘贴上面那行 → Add SSH key

> 如果想用已有 key，也可以直接把你 GitHub 上已登记的公钥对应私钥路径告诉我，我改 SSH config 指向它。

## 添加完成后告诉我，我会自动执行推送

推送目标需要你确认（仓库不存在我会帮你创建）：
- 建议仓库名：`douyin-aweme12-research`
- 可见性：**建议 Private**（上传了逆向脚本与 APK 研究样本，公开可能有风险）

## 备选：你自己推送

如果你想自己来，在添加公钥后，在本目录执行：

```bash
# 1. 验证认证
ssh -T git@github.com          # 应显示 "Hi <用户名>! You've successfully authenticated"

# 2. 在 GitHub 网页先创建一个空仓库（建议私有），假设叫 douyin-aweme12-research
# 3. 推送
git remote add origin git@github.com:<你的用户名>/douyin-aweme12-research.git
git branch -M main
git push -u origin main
```

## 说明

- 你给的参考仓库 `mitcehub/DouyinHook` 返回 404（私有或已删除），无法参考其结构；本整理按"hook实现/注入/探针/工具/文档/证据/APK"分类。
- 反编译源码、大型 APK/so、frida-server 未纳入；仅保留脚本、报告、核心证据与 6 个搬运工具 APK。
- 所有注入脚本默认 `GO=false` 安全态，项目已停止真号投放。
