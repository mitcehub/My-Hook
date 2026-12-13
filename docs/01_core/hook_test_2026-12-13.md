# Hook 测试记录（2026-12-13）

## 本次目标

验证受限制发布账号是否仍会构造 `create/aweme` 请求，以及已知可用的 Retrofit 只读 hook 是否能命中。

## 已执行

尝试使用：

```text
analysis/frida_live.py analysis/hook_body_retrofit.js 60 all
```

以及显式 Python/ADB 路径重试。

## 当前结果

本次没有进入 Frida hook，失败发生在本机 ADB server 层，而不是 USB 枚举层：

```text
adb daemon: cannot connect to 127.0.0.1:5037 (10060)
```

第一次调用还误用了 `py` 启动器，提示 `No installed Python found`；实际 Python 位于：

```text
C:\Users\Ming\AppData\Local\Programs\Python\Python312\python.exe
```

已确认存在两个 ADB 可执行文件，版本分别为 37.0.3 和 37.0.4：

```text
C:\Users\Ming\AndroidDev\sdk\platform-tools\adb.exe
```

两个版本都无法启动/连接本机 `127.0.0.1:5037` 的 ADB server。因此这次仍然**没有走到 USB 设备枚举、没有产生账号发布行为，也没有产生 hook 命中或未命中的证据**。这不等同于 USB 设备异常；更可能是当前 Codex 进程无法接管已有 ADB server，或本机 5037 被其他 ADB/安全软件阻断。

## 已确认的历史证据

`analysis/hook_body_retrofit_out.txt` 曾经成功记录：

```text
[抖音] HIT https://aweme.snssdk.com/aweme/v1/create/aweme/
[抖音] BODY_RETROFIT len=6025
```

这证明 `com.bytedance.retrofit2.client.Request.$init` 在主进程可命中；当前 `hook_inject12d.js` 的问题不能归因于类不存在。它更可能是从构造器参数取 URL/body 改成 `this.getUrl()` / `this.getBody()` 后造成的命中链断裂。

## 下一步

1. 先恢复 ADB server/设备连接。
2. 用 `hook_body_retrofit.js` 做只读命中测试。
3. 只有重新看到 `HIT + BODY_RETROFIT` 后，才在同一入口增加改写逻辑。

## 设备恢复后的实际重试

通过主机设备权限重新执行后，USB 设备确认正常：

```text
pvz9garsvkcqbes8  device  M2104K10AC
```

只读 hook 已成功加载到主进程和 sandbox 进程：

```text
OK retrofit2.Request
OK HttpRequestInfo
READY
```

60 秒监听期间没有出现 `HIT create/aweme`。这只能说明监听窗口内没有产生该发布请求；由于没有主动进入提交发布流程，不能据此判断受限账号是否会在提交时构造请求。

随后确认手机当时停在系统桌面，已通过 ADB 启动抖音，前台进入 `SplashActivity`，并再次加载同一只读 hook 监听 60 秒。第二次仍只有两个进程的 `READY`，没有 `HIT create/aweme`。

因此当前结论仍是：**hook 注入成功，发布请求尚未被触发**。这不是“受限账号已经被服务端拒绝”的证据，因为还没有进入发布提交动作。

## ADB 传输核验补充

已用同一台主机直接核验：

```text
serial: pvz9garsvkcqbes8
model: M2104K10AC
transport_id: 2
sys.usb.config: adb
sys.usb.state: adb
USB_STATE: CONNECTED -> CONFIGURED
```

因此当前确实是 USB ADB，不是无线 ADB，也不是模拟器或另一台设备。之前的 UI 状态矛盾需要继续从设备显示/锁屏状态解释，不能归因于连错设备。

## 新账号实际发布测试（2026-12-13）

- 通过 USB ADB 操作抖音，真实截图确认进入视频选择、编辑和最终发布页。
- 使用新账号发布了测试视频；发布后界面回到“消息”页，说明普通上传链路成功。
- 选择了“内容由AI生成”声明，未填写标题和描述。
- `hook_inject12e.js` 在主进程和 sandbox 均显示 `INJECT12E_READY`，但本次没有 `HIT`、`SKIP` 或 `PATCH_OK`，所以不能证明 `aweme_type=109 -> 12` 已改写。
- 随后用已验证的只读 `hook_body_retrofit.js` 做对照，并再次发布测试视频，确实捕获到：

```text
HIT https://aweme.snssdk.com/aweme/v1/create/aweme/?create_aweme_server_optimize_version=1
BODY_ERR TypeError: not a function
```

这说明新账号、USB ADB、普通发布请求都正常；当前问题已缩小到请求体对象在本次版本上的读取/改写方法绑定，而不是账号不能发布或 ADB 不通。对照 hook 已命中 `create/aweme`，下一步应针对该请求体类修正 Frida 方法调用，再做 `109 -> 12` 的验证。

## 对目标字段的修正

重新对照本地相册上传样本后，不能把本地上传直接等同于 `aweme_type=109 -> 12`。本地上传表单的稳定特征是 `creation_source_from=album`、`content_source=upload`、`is_share_post=0`，并且样本中没有转发链路必需的 `share_from` / `others_share` 组合。`109 -> 12` 只来自作品数据/转发日常样本的推断，不足以作为本地表单改写方案。后续应先捕获“本地视频发布为目标类型”的完整表单，再按字段差异修改，暂不继续盲改 `aweme_type`。

## 研究目标再次校正

本项目的目标是 hook 抖音发布表单的构造和发送过程：记录表单键值、确认界面选项与字段之间的映射，并在确认目标字段后测试表单注入/修改。目标不是研究或修改作品类型字段，也不是先做 `aweme_type` 转换。当前已有证据是 `create/aweme` 请求可以命中；下一步应修复表单 body 的读取 hook，完整导出本地相册发布表单，再围绕表单字段继续。

## 本地视频与本地限时日常表单对照

已有样本 `capture/uniques/body_2278_video.txt`（本地普通视频）和 `capture/uniques/body_3605_video+story.txt`（本地视频限时日常）显示：两者都是 `creation_source_from=album`、`content_source=upload`，差异集中在 story 发布状态，而不是 `aweme_type`。

关键变化：

```text
is_story:              0 -> 1
download_type:         0 -> 3
item_duet:             0 -> 1
item_share:            0 -> 1
user_story_ttl:        缺失 -> 7
user_story_interactive:缺失 -> 4
story_group_info:      缺失 -> {...}
publish_insert_tab:    1 -> 2
```

限时日常样本还新增了 `creation_duration_info`、`frame_check`、`sticker_provider`、`stickers`、`anchor_business_type=1002` 等随界面/道具状态产生的字段；普通本地视频表单中没有 `aweme_type=109`，限时日常本地表单也不应以改 `aweme_type` 为入口。

