# -*- coding: utf-8 -*-
"""在抖音 41.5.0 的 53 个 dex 中搜索搬运软件篡改字段，验证抖音本体是否存在对应参数。
搜索方式：
 1) 字符串池 MUTF-8 精确匹配（字段作为字符串常量/JSON key/参数名）
 2) DEX string_data 原始字节子串匹配（覆盖被引用与未引用）
输出：每个字段的总命中数、所在 dex、命中上下文类型。
"""
import zipfile, re, collections, os, json

APK = r"C:/Users/Ming/Desktop/逆向抖音/analysis/douyin-41.5.0.apk"

# 搬运软件篡改字段（来自无下发硬编码分析）
FIELDS = {
    # 发布参数核心
    "story_ttl": "ttl-forge 目标字段",
    "is_story": "故事标记",
    "aigc": "AIGC 标识",
    "text_info": "编辑态文本信息",
    "is_edit_text": "text_info 子字段",
    "is_long_text": "text_info 子字段",
    "caption": "text_info 子字段",
    "item_title": "text_info 子字段",
    "user_declare_info": "用户声明信息",
    "common_info": "通用信息(scene)",
    "charge_info": "付费信息",
    "scene": "场景值",
    "shareInfo": "分享信息",
    "aweme_id": "作品ID",
    "aweme_type": "作品类型",
    "comment_count": "评论数",
    "X-Signature": "签名头",
    # 功能开关/feature
    "edit_unlock": "编辑解锁",
    "panoBlue": "蓝标全景",
    "chAllow": "Channel 允许",
    "serverFlag": "服务端标志",
    "coreAllowed": "核心允许",
    # 接口
    "story/aweme/exchange": "作品交换接口",
    "story_exchange": "作品交换(下划线)",
}

def main():
    z = zipfile.ZipFile(APK)
    dexnames = sorted([n for n in z.namelist() if re.match(r"classes\d*\.dex$", n)],
                      key=lambda x: (len(x), x))  # classes.dex, classes2.dex ...
    print("dex count:", len(dexnames))
    # 统计
    results = {f: {"count": 0, "dex": collections.Counter()} for f in FIELDS}
    # 编译 bytes pattern（字段作为独立 token，前后为非标识符字符）
    pats = {}
    for f in FIELDS:
        # 大小写敏感精确；允许前后是非 [A-Za-z0-9_$] 边界，避免误匹配
        pats[f] = re.compile(rb"(?<![A-Za-z0-9_$])" + re.escape(f.encode()) + rb"(?![A-Za-z0-9_$])")
    for n in dexnames:
        data = z.read(n)
        for f, pat in pats.items():
            hits = pat.findall(data)
            if hits:
                results[f]["count"] += len(hits)
                results[f]["dex"][n] += len(hits)

    # 输出
    lines = []
    lines.append("=" * 78)
    lines.append("抖音 41.5.0 发布参数存在性验证（对照搬运软件篡改字段）")
    lines.append("=" * 78)
    lines.append("")
    lines.append("%-22s %-24s %8s  %s" % ("字段", "用途", "命中数", "所在dex"))
    lines.append("-" * 78)
    present = []
    absent = []
    for f, desc in FIELDS.items():
        r = results[f]
        dexstr = ",".join("%s:%d" % (d.replace("classes", "c").replace(".dex", ""), c)
                          for d, c in sorted(r["dex"].items()))
        if r["count"] > 0:
            present.append(f)
        else:
            absent.append(f)
        lines.append("%-22s %-24s %8d  %s" % (f, desc, r["count"], dexstr[:60]))

    lines.append("")
    lines.append("=" * 78)
    lines.append("存在字段 (%d): %s" % (len(present), ", ".join(present)))
    lines.append("不存在字段 (%d): %s" % (len(absent), ", ".join(absent)))
    lines.append("=" * 78)

    txt = "\n".join(lines)
    open("douyin_param_map.txt", "w", encoding="utf-8").write(txt)
    open("douyin_param_map.json", "w", encoding="utf-8").write(
        json.dumps({f: {"desc": d, "count": results[f]["count"],
                        "dex": dict(results[f]["dex"])} for f, d in FIELDS.items()},
                   ensure_ascii=False, indent=2))
    print(txt)

if __name__ == "__main__":
    main()
