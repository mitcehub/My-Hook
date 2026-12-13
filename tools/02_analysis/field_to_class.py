# -*- coding: utf-8 -*-
"""把关键篡改字段定位到抖音 41.5.0 的具体类/方法上下文。
方法：在 dex 字节流中找到字段字符串偏移，向前搜索最近的 class_def 名
      （DEX 中 type_id 字符串以 L开头; 用简化法：截取命中点前后窗口内的 L...; 类名）。
     更可靠：解析 string_id + class_def，但为快速定位先用窗口法 + 已有 publish-classes。
"""
import zipfile, re, collections

APK = r"C:/Users/Ming/Desktop/逆向抖音/analysis/douyin-41.5.0.apk"
FIELDS = ["story_ttl", "is_story", "aigc", "text_info", "user_declare_info",
          "common_info", "charge_info", "shareInfo", "item_title", "is_edit_text"]

# 发布相关类关键字（命中附近出现这些即认为是发布链路）
PUB_HINT = re.compile(rb"(VideoPublishEditModel|PublishModel|IAVPublishService|"
                      rb"shortvideo/publish|shortvideo/edit|CreateAweme|AwemePost|"
                      rb"aweme/post|publish/|edit/|Story|story|Exchange|exchange|"
                      rb"TextInfo|Aigc|AIGC|ChargeInfo|CommonInfo|UserDeclare)")

def main():
    z = zipfile.ZipFile(APK)
    dexnames = sorted([n for n in z.namelist() if re.match(r"classes\d*\.dex$", n)],
                      key=lambda x: (len(x), x))
    # 每个字段：记录 (dex, 上下文类名集合)
    report = collections.defaultdict(lambda: collections.defaultdict(set))
    for n in dexnames:
        data = z.read(n)
        for f in FIELDS:
            fb = f.encode()
            pat = re.compile(rb"(?<![A-Za-z0-9_$])" + re.escape(fb) + rb"(?![A-Za-z0-9_$])")
            for m in pat.finditer(data):
                pos = m.start()
                # 取前后 3000 字节窗口找类名/方法名线索
                win = data[max(0, pos-3000): pos+3000]
                # DEX 里的类名形如Lcom/ss/android/ugc/aweme/...;
                classes = set(x.decode("utf-8", "ignore") for x in
                              re.findall(rb"L(?:com/ss/android/ugc/aweme|com/bytedance)[A-Za-z0-9_/$]+;", win))
                # 过滤只留较短的、看起来是类定义的（去掉超长混淆拼接）
                classes = [c for c in classes if 12 < len(c) < 160]
                for c in classes[:6]:
                    report[f][n].add(c)

    out = open("field_class_map.txt", "w", encoding="utf-8")
    for f in FIELDS:
        out.write("=" * 76 + "\n")
        out.write("字段: %s\n" % f)
        allc = collections.Counter()
        for dex, cs in report[f].items():
            for c in cs:
                allc[c] += 1
        if not allc:
            out.write("  (未在类窗口定位到，可能仅在字符串池独立存在)\n")
        for c, cnt in allc.most_common(12):
            mark = " <<< 发布链路" if PUB_HINT.search(c.encode()) else ""
            out.write("  %3d  %s%s\n" % (cnt, c, mark))
        out.write("\n")
    out.close()
    print("wrote field_to_class.txt")
    # 打印摘要
    for f in FIELDS:
        print("=== %s ===" % f)
        # 汇总发布相关类
        pub = set()
        for dex, cs in report if False else []:
            pass
    print(open("field_to_class.txt", encoding="utf-8").read()[:200] if False else "done")

if __name__ == "__main__":
    main()
