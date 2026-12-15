# Appium Settings 检验模式注入测试报告（2026-12-14）

## 测试目标
验证 LSPosed 模块 `PublishInjector` 在检验模式（preflight=true）下：
1. 能命中 `create/aweme` 发布请求
2. 正确注入全套 12 号转发字段 + FW/FH 通道 + 全景 + 特效 + 音频字段
3. 注入后阻断请求，不真发作品

## 测试环境
- 设备：M2104K10AC（pvz9garsvkcqbes8），Android 13，1080×2400
- 模块：Appium Settings v1.8（`com.wb.douyin.module`），LSPosed 已激活
- 配置：channel=FW(f_w) / pano=on / effect=on / audio=源音 / preflight=true / inject_on=true
- 取参缓存：源作品 aid=7709828561184593061（秀秀手工），music_id=7709828520717929243

## 测试素材
硬约定视频源 `E:\软件源码\漠爸育儿社爬虫\changes\2026-12-12\files\英语启蒙线\英语场景主题课_1612970\`：
- `107、Checking the Weather Forecast/pc_1.mp4` → `/sdcard/Download/test_local_01_weather.mp4`
- `138、Seeing a Rainbow/..._2.mp4` → `/sdcard/Download/test_local_02_rainbow.mp4`
- `112、Folding Clothes.../pc_1.mp4` → `/sdcard/Download/test_local_03_fold.mp4`

实际选用：相册视频列表第二排第 1 个英语启蒙视频（"Let's measure your height and weight today"）。

## 测试结果：通过

### 抓取到的注入 body（2 份）
- `preflight_test1/inject_body_1.txt`：8759 字节 / 135 字段（完整 body）
- `preflight_test1/inject_body_2.txt`：3113 字节 / 32 字段（重试精简 body）

### 字段核对（两份一致）
| 字段 | 值 | 结论 |
|---|---|---|
| aweme_type | 12 | ✓ |
| create_scale_type | `["f_w"]` | ✓ FW 通道 |
| share_from | 7709828561184593061 | ✓ 动态取参（源 aid） |
| share_story_ui_info | `{"ui_name":"feedSharePostscriptEnhanced",...}` | ✓ |
| interaction_stickers | 完整 post_share_info（秀秀手工） | ✓ |
| sticker_text | `[{"type":4,"data":["@秀秀手工"]}]` | ✓ |
| related_review_content | `[{"biz":5,"content":"秀秀手工"}]` | ✓ |
| misc_info | original_group_id=源 aid | ✓ |
| music_id | 7709828520717929243 | ✓ 源音 |
| stickers / edit_page_stickers | 101353263 | ✓ 特效 |
| sticker_provider | `{"101353263":{"provider":21}}` | ✓ |
| publish_tool_tag | from_prop_id=101353263 | ✓ |
| item_share / item_duet | 1 / 1 | ✓ |
| download_type | 3 | ✓ |
| is_story / is_25_story / user_story_ttl / share_to_story_type / is_new_share | 无残留 | ✓ 日常标记已清除 |

### 阻断验证
- 发布请求被注入器阻断（`WB_PREFLIGHT_BLOCK`），界面回到主页，作品数未增加 ✓
- 说明：logcat 被抖音底层日志刷爆，XposedBridge.log 抓不到；以 body dump 落盘为验证依据

## 坐标经验（重要）
- 设备 1080×2400，`maxWidth:540` 截图缩放到 540×1200，**截图坐标 ×2 = 实际坐标**
- 反复点错根因：视频流界面动态变化，同一截图坐标不同时刻点到不同元素
- 正确做法：优先用控件树 `get_page_source` 的 `bounds="[x1,y1][x2,y2]"` 取中心，或用 `find_element` 拿 elementUUID 点击
- 实测精确坐标：底部「+」拍摄按钮 `(540,2289)`（控件树 bounds `[437,2222][643,2356]`）；相册「视频」tab `(324,470)`
- 已固化到项目 MEMORY.md

## 第二阶段：抖音浏览下载视频 + FH 通道测试（通过）

### 素材下载
- 从当前号首页推荐流随机浏览，抖音「保存本地」下载 3 个视频到 `/sdcard/DCIM/Camera/TG-2026-12-14-*.mp4`（16:06，7.4M/5.8M/1.5M）
- 复制到 `/sdcard/Download/dy_browsed_01.mp4` / `dy_browsed_02.mp4`
- 拉取备份至 `analysis/capture/douyin_downloads/dy_saved_*.mp4`
- 说明：抖音多数视频禁「保存本地」（图标灰显），yt-dlp 因需 cookies 失败；最终用相册可见视频完成通道测试（下载素材已落盘备查）

### FH 通道检验测试
- 面板切换功能为「全景 + 转发 + 特效 + FH」，配置 `channel=2`、preflight=true
- 抓取 `preflight_test2/inject_body_3.txt`（8727 字节 / 135 字段）

### 两轮对比（核心结论）
| 字段 | 第一轮 FW | 第二轮 FH | 结论 |
|---|---|---|---|
| aweme_type | 12 | 12 | ✓ 一致 |
| create_scale_type | `["f_w"]` | `["f_h"]` | ✓ 唯一差异，通道切换生效 |
| share_from | 7709828561184593061 | 同 | ✓ 动态取参一致 |
| music_id | 7709828520717929243 | 同 | ✓ 源音一致 |
| stickers | 101353263 | 同 | ✓ 特效一致 |
| shoot_way | direct_shoot | 同 | ✓ |
| 日常标记 | 无残留 | 无残留 | ✓ |

**结论**：FW/FH 两通道在检验模式下均正确注入，仅 `create_scale_type`  diffe，其余 12 号转发字段全套自洽；发布均被阻断未真发。模块注入逻辑验证通过。

## 下一步
可按用户要求去掉检验模式（真发模式），或继续验证真发结算（需用户本人点发布授权）。
