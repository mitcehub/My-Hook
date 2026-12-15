# 逆向抖音项目长期约定

## 视频素材源（硬约定）
- **唯一视频源**：`E:\软件源码\漠爸育儿社爬虫\changes\2026-12-12\files\英语启蒙线\...`
  - 真实英语启蒙视频，文件名形如 `pc_1.mp4` / `asset_1612970_<id>_pc_video_<id>_<n>.mp4`
  - 按课程目录组织，如 `03，Washing Up 洗漱_85803523`、`100、Baking Together 一起烘焙_86327152`
- **禁止**：不要用桌面上的视频（`C:\Users\Ming\Desktop\*.mp4`，如苹果小米粥/萝卜丝炒牛肉/干锅腐竹/蒜蓉粉丝鲜虾煲等美食视频）
- **禁止**：不要用 ffmpeg 自己生成测试视频（如 `test_fwd.mp4`）。用户 2026-12-13 明确纠正过两次。
- 推到手机测试时用上述真实视频，推入路径 `/sdcard/Download/`。注意 Git Bash 会把 `/sdcard` 转义成 Windows 路径，用 PowerShell 调 adb 或用 `//sdcard` 绕过。

## 手机控制方式
- 用户要求用**手机控制 MCP** 操作界面（不要手写 adb 坐标点击）。
- MCP = **appium-mcp**，配置在 `~/.workbuddy/mcp.json`（server 名 `appium`），设备 udid `pvz9garsvkcqbes8`、Android 13、UiAutomator2、capabilities 在 `~/.config/appium/capabilities.json`。
- 2026-12-13 已把 `appium.disabled` 从 true 改为 false。需在连接器管理页「自定义连接器」入口点 Trust 才在本会话生效。
- `rea` MCP（逆向工程，含 REA_ADB_PATH）保持 disabled。

## 发布红线（2026-12-13 22:21 收尾更新）
- **不再发真号**。20:57 注入作品被抖音判"不当获取流量行为/作弊手段"限流（证据 `analysis/capture/风控通知_不当获取流量_20261213.png`）。技术闭环(type12 可造)与风控定性(作弊)是两件事，字段对齐无法改变行为层判定。项目已转归档状态，所有注入脚本维持 GO=false。
- 历史记录（已作废）：百分百确定前不发真号视频。受限号验证只能证明 hook 命中，服务端结算结果（aweme_type=12）受限号验不了。
- 2026-12-13 20:24 首次真发失败：只注入转发三件套、没写 aweme_type → 服务端结算 `aweme_type=0`（普通作品）。
- **2026-12-13 20:58 二次真发成功闭环**（用户授权）：补齐 aweme_type=12 + 全套官方转发字段 → 实测 `awemeType=12`（对象hook直读，2条新作品）。核心脚本 `analysis/inject_forward12.js`（真发GO）/ `inject_forward12_preflight.js`（预检BLOCK）。红线已按用户授权突破并成功。

## aweme_type=12 完整机制（2026-12-13 已闭环，权威源 `analysis/进度_转发标志复刻.md` §19-22）
- **纠正旧错误认知**：aweme_type 不是纯服务端结算——官方「转发到日常」body 实测中**客户端直接传 `aweme_type=109`**；`aweme_type=12` 的复刻公式 = 转发三件套 + **把 aweme_type 改成 12** + 去掉日常标记。
- **12 号作品完整注入公式**（§22 结论，已闭环）：
  - 必带：`is_share_post=1`、`shoot_way=others_share`、`story_source_type=3`、`share_from=<源作品aid>`、`share_story_ui_info={"ui_name":"feedSharePostscriptEnhanced","ui_version":"v2.0"}`、`text_extra=[{"type":15,"video_share_info":{...,"share_from_key":"<源aid>","share_from_type":"1"}}]`、**`aweme_type=12`（关键差异，官方转发是109）**
  - 必去（否则变日常）：`is_story`/`is_25_story`/`story_group_info`/`user_story_ttl`/`user_story_interactive`/`share_to_story_type`/`is_new_share`
  - APK 参考还有 `interaction_stickers`(type15，需完整源 uid/secUid/nickname/createTime)、`sticker_text`、`related_review_content`、`misc_info.original_group_id`、同源 `music_id` 等。
- **两条不同转发子通道**：12=拍同款/跟拍（服务端回填 `follow_material_info`、`create_scale_type=["f_h"]`、`video_labels label_type=2`）；109=转发到日常（客户端传 109，is_story=1）。不能互改。
- **验证方式**：`hook Aweme.getAwemeType()`（probe_aweme_object2.js 已验证有效）读作品对象实际值；服务端作品列表/详情走缓存时 Gson/ResponseBody hook 抓不到新请求，以对象字段为准。
- **双箭头循环图标不是 12 的可靠标记**：实测带该图标的作品 `awemeType=0`，不能据此判断成功。唯一可信验证=对象hook读 `getAwemeType()` 数值。
- **【实测成功配方 20:58】** 以当前真实发布body为基底，用官方 body_1579 全套转发字段(raw编码，源=空白页 7717278110958304123)覆盖，写入 aweme_type=12，去日常标记 → 服务端结算 awemeType=12。字段集在 `analysis/_fwd_fields_raw.json`。证据 `analysis/capture/fwd12_awtype_proof.txt`。

## 关键 hook 结论
- 转发通道版 APK（`系统设置-转发通道版.apk`）核心类 `PublishForwardInjector` / `AwemeResolver` 已反编译到 `analysis/movers/forward_channel_jadx/sources/com/tjx/rparam/`。
- "只转发"机制：hook Retrofit 动态代理（`Proxy.newProxyInstance` + `Retrofit.create`），方法名含 `createaweme` 时改参数 Map：`is_share_post=1` / `shoot_way=others_share` / `story_source_type=3` / `share_from=<源aid>` / 不写 aweme_type。
- Frida 后置 attach 拿不到启动期已创建的 Retrofit 代理；可靠锚点是 `com.bytedance.retrofit2.client.Request.$init`（后置也能抓，实测 631 条请求）。
- 脚本：`analysis/probe_and_block.js`（命中即阻断）、`analysis/inject_go_live.js`（Request.$init 层真发注入，含 BLOCK 开关：true=预检阻断/false=放行）、`analysis/probe_aweme_object2.js`（hook Aweme.set/getAwemeType 验证服务端结算值，已验证有效）。
- 2026-12-13 20:24 真发脚本本身工作正常（预检 VERIFY 全 true、放行 ACTION=GO），但**注入字段不全**（没写 aweme_type=12、没 interaction_stickers/misc_info 等）→ 作品落地但 awemeType=0。见上节完整公式。

## 环境时序（重要坑）
- root frida-server 常驻会导致抖音启动时反调试 SIGSEGV / 起不来。正确时序：先确认抖音在跑 → 再 `su -c` 起 frida-server → attach。用户说"进不去"时先杀 frida-server。
- frida Python 环境：`/c/Users/Ming/AppData/Local/Programs/Python/Python312/python.exe`（默认 python 无 frida 模块）。
