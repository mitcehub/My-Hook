# Python 分析脚本

按用途分组：

| 分组 | 用途 | 代表脚本 |
|---|---|---|
| `01_发布Body解析/` | 发布 body、form 字段解析 | `parse_*.py`、`dump_form_keys.py` |
| `02_字段对比/` | 字段差异对比、参数矩阵 | ★ `build_param_matrix.py`（可注入参数矩阵复现）、`diff_*.py`、`compare_*.py` |
| `03_账号数据抓取/` | 网页作品抓取与分析 | `fetch_web_posts.py`、`analyze_web_posts.py` |
| `04_APK与Dex分析/` | dex/so 扫描、类提取、篡改检查 | `dump_dex.py`、`scan_*.py`、`inspect_apk.py` |
| `05_全景生成/` | GSpherical/pano/sv3d MP4 注入 | `inject_gspherical_xmp*.py` |
| `06_其他/` | 分类外的脚本 | — |
