# 探针与 Hook 脚本
只读观察类脚本，用于侦察抖音内部结构，不改写发布数据。

- `probe_aweme_object2.js`：hook Aweme.get/setAwemeType，验证服务端结算（关键验证工具）。
- `probe_and_block.js`：命中发布请求即阻断，验证 hook 入口。
- `hook_aweme_list.js` / `hook_my_posts.js`：抓取作品列表。
- `hook_body_retrofit.js` / `hook_publish_body*.js`：捕获发布 body 原文。
- `hook_net_*.js`：网络层请求侦察（all/full/lite/plain 多粒度）。
- `recon_* / diag_* / dump_* / enum_* / find_*`：类/字段/枚举侦察与内存导出。
