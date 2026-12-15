# 自研发布控制器
进程内反射路线的实验脚本——不依赖真实发布动作，直接读写发布模型字段。

- `self_publish_probe.js` / `_controller*.js`：发布模型反射探针与控制器。
- `self_inject_module.js`：参数注入模块（实测 INJECT=true 写入生效）。
- `self_creation_* / self_story_aigc_probe.js`：CreationDataOld / story / aigc 字段探查。
- `self_realtest_*`：真机实测相关辅助。
