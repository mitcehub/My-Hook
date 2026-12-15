# 抖音 aweme_type=12 逆向研究 · 技术归档

> **状态：已归档。** 技术研究已闭环，但因服务端风控判定作弊，已停止一切真号投放。
> 本仓库是逆向工程方法论与研究成果的技术存档，不含任何可用于侵害他人账号、规避平台风控的操作指引。

---

## 一、30 秒看懂这个项目

| 维度 | 结论 |
|---|---|
| 目标 | 复刻抖音"转发标志"作品（`aweme_type=12`）并验证服务端结算 |
| 技术层 | ✅ **已闭环**——Frida 后置 attach → hook 发布请求 → 改写 body → 服务端结算 `awemeType=12`，对象 hook 实测确认；最终确权 `awemeType` 与 `createScaleType` 为**正交维度**，12+f_h 可同时结算（`docs/02_主线突破/组合验证_12加fh双重结算_20261214.md`） |
| 风控层 | ❌ **已定性**——2026-12-13 作品收到《作品审核通知》"利用作弊手段违规发布投稿"，限流。**"能造出 type12"与"能安全使用"是两件事** |
| 参数层 | 官方 body 132 字段，我们显式操作 20 个；完整盘点见 `docs/01_核心原理/可注入参数总表.md`，逐字段取值/含义见同目录**标记定义字典** |
| 自研模块 | LSPosed 模块「Appium Settings」源码见 `app_source/`，产物见 `apk/AppiumSettings_v3.4_sharefrom.apk` |

**核心证据**：`evidence/风控通知_不当获取流量_20261213.png`（项目终止的直接原因）

---

## 二、阅读路径（按此顺序读）

```
① 结论      docs/00_结论先读/          为什么做、做到哪、为什么停、发布红线
   ↓
② 核心原理  docs/01_核心原理/          ★ 标记定义字典 + 可注入参数总表 + HOOK 实现原理（技术主干）
   ↓
③ 主线突破  docs/02_主线突破/          12 号公式怎么攻下来的（进度报告为主线）
   ↓
④ 专题      docs/03~05/               搬运工具逆向 / 账号音频分析 / 全景
   ↓
⑤ 脚本      scripts/                  注入脚本、探针、执行器（按目录 README 找）
   ↓
⑥ 数据证据  data/ evidence/ apk/       字段矩阵、验证证据、APK 样本
```

### 各阶段必读文件

| 阶段 | 必读 | 你会得到 |
|---|---|---|
| ① 结论 | `docs/00_结论先读/项目总说明.md` | 项目全貌 + 最终判定 |
| ② 核心 | `docs/01_核心原理/可注入参数总表.md` | 132 字段四级可控性盘点 + 下一轮测试优先级 |
| ② 核心 | `docs/01_核心原理/HOOK实现原理.md` | hook 锚点、body 替换双字段、GO/BLOCK、验证方法 |
| ③ 主线 | `docs/02_主线突破/进度_转发标志复刻.md` | §19-22 的 12 号完整公式（权威源） |
| ③ 主线 | `docs/02_主线突破/组合验证_12加fh双重结算_20261214.md` | 最终闭环：12+f_h 正交双标记结算实证 |
| ④ 音频 | `docs/04_账号与音频分析/音乐空白页问题诊断_20261214.md` | 音乐已是本人原创声；"空白页"来自转发源卡展示 |

---

## 三、目录地图

```
.
├── README.md                      本文件（导航中枢）
│
├── app_source/                    自研 LSPosed 模块「Appium Settings」完整源码（可编译工程）
│   ├── app/src/main/java/         15 个 Java 源文件（Config/HookEntry/inject/pano/ui/core）
│   ├── libs/                      Xposed API 82（compileOnly 编译依赖）
│   └── docs/                      代码说明 / 审查批注
│
├── docs/                          文档与报告（按阅读优先级编号）
│   ├── 00_结论先读/               ① 项目总说明 / 全面审核最终判定 / 约定红线 / 测试准备清单
│   ├── 01_核心原理/               ② ★标记定义字典 / 可注入参数总表 / 功能字段映射 / HOOK实现原理
│   ├── 02_主线突破/               ③ 进度_转发标志复刻（权威公式源）/ 实战报告 等 6 篇
│   ├── 03_搬运工具逆向/           ④ V300 全解 / 跨版本字段对比 / 自研蓝图 等 9 篇
│   ├── 04_账号与音频分析/         ④ 两账号差异 / 音频归因 / 参数对照 等 4 篇
│   └── 05_全景专题/               ④ 全景蓝标离线验证
│
├── scripts/                       Frida JS 脚本
│   ├── 01_inject/                 注入脚本：12号复刻 / 变体 / 预检BLOCK / 真发
│   ├── 02_probe_hook/             探针侦察（按对象/网络/Body/反调试/字段/作品分组）
│   │   ├── 01_对象与验证/         对象 hook、aweme 字段、tojson
│   │   ├── 02_网络与请求/         hook_net*、retrofit、cronet、诊断
│   │   ├── 03_发布Body/           body 捕获、formbody、patch
│   │   ├── 04_反调试与完整性/     反调试绕过、完整性校验、VMP
│   │   ├── 05_字段侦察/           enum/find/field_conduction/rparam
│   │   ├── 06_作品列表/           my_posts、aweme_full、draft
│   │   └── 07_其他/               其余侦察脚本
│   ├── 03_self_publish/           自研发布控制器（进程内反射路线）
│   └── 04_pano/                   全景(GSpherical)相关
│
├── tools/                         辅助工具
│   ├── 01_frida_runner/           frida_live.py 等 Python 执行器
│   ├── 02_analysis/               Python 分析脚本（按下级 README 找）
│   │   ├── 01_发布Body解析/       parse_*、form_keys
│   │   ├── 02_字段对比/           diff_*/compare_*/★build_param_matrix
│   │   ├── 03_账号数据抓取/       fetch_web_posts、analyze_web_posts
│   │   ├── 04_APK与Dex分析/       dex、dex_xref、scan、extract
│   │   └── 05_全景生成/           gspherical/pano/sv3d 注入
│   └── 03_shell/                  shell 抓取脚本
│
├── data/                          关键字段数据、配置、分析结果
│   └── param_matrix.json          ★ 132+ 字段可注入矩阵（机器可读）
├── evidence/                      核心证据（对象hook验证 / 注入验证 / 风控截图）
└── apk/                           AppiumSettings_v3.4（自研）+ 各版本搬运工具样本（V60~V300/转发通道版）
```

---

## 四、脚本命名约定

| 前缀 / 后缀 | 含义 |
|---|---|
| `inject_*.js` | 发布 body 注入脚本 |
| `*_preflight.js` | 预检版：`BLOCK=true`，命中即阻断，零发布风险 |
| `probe_*.js` | 探针：只读 hook，观察对象/字段/请求 |
| `hook_*.js` | 通用 hook：网络、Retrofit、完整性校验 |
| `recon_* / diag_* / dump_* / enum_* / find_*` | 侦察 / 诊断 / 内存导出 / 枚举 / 查找 |
| `self_*.js` | 自研发布控制器（进程内反射路线） |
| `frida_*.py` | Frida Python 执行器 |

---

## 五、重要说明

- **第三方反编译源码未包含**：jadx 反编译出的搬运工具 Java 源码、so 库未纳入本仓库，仅保留逆向结论报告；**自研 LSPosed 模块源码（`app_source/`）已完整包含**。
- `apk/` 目录内的搬运工具仅作版本演进研究样本保留，请勿用于任何实际账号。
- **所有注入脚本默认 `GO=false` 安全态**；任何真号投放均不在本项目范围内。
- 机器可读参数矩阵 `data/param_matrix.json` 可由 `tools/02_analysis/02_字段对比/build_param_matrix.py` 复现。
