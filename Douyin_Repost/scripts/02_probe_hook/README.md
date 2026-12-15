# 探针与 Hook 脚本

只读观察类脚本，用于侦察抖音内部结构，不改写发布数据。按用途分组：

| 分组 | 用途 | 代表脚本 |
|---|---|---|
| `01_对象与验证/` | Aweme 对象字段、类型验证、tojson | `probe_aweme_object2.js`（★ 验证 awemeType）、`probe_music_full.js`（music 全字段继承链 dump）、`probe_my_new_posts.js`（自身作品全字段 dump） |
| `02_网络与请求/` | hook_net*、Retrofit、cronet、端点诊断 | `hook_net_*.js`、`diag_*.js` |
| `03_发布Body/` | 发布 body 捕获、formbody、patch | `dump_publish_body.js`、`hook_publish_body*.js` |
| `04_反调试与完整性/` | 反调试绕过、完整性校验、VMP | `bypass_antidetect.js`、`hook_integrity.js` |
| `05_字段侦察/` | enum/find/field_conduction/rparam | `hook_rparam_*.js`、`publish_params_recon.js` |
| `06_作品列表/` | 我的作品、aweme_full、draft | `hook_my_posts.js`、`dump_my_works.js` |
| `07_其他/` | 其余侦察脚本 | `probe_and_block.js`、`recon_*.js` |

`probe_and_block.js` 在 07_其他：命中发布请求即阻断，用于验证 hook 入口（零发布风险）。
