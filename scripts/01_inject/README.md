# 注入脚本
发布 body 改写与注入的核心脚本。

- `inject_forward12.js`：**12号作品真发版**（GO=true, BLOCK=false）。基于官方转发 body_1579 完整字段集。
- `inject_forward12_preflight.js`：预检版，BLOCK=true，命中即阻断，零发布风险验证字段。
- `inject_fwd12_*.js`：变体（异化 alienation / 音效 voice_effect 及各自 preflight）。
- `inject_go_live.js` / `inject_at_request.js`：Request.$init 层注入的早期版本。
- `hook_inject12*.js`：12号注入的迭代历史版本（v5/b/c/d/e）。

安全约定：真发脚本交付时保持 GO=false。
