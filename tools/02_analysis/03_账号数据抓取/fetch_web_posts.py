# -*- coding: utf-8 -*-
"""从 fetch_web_posts.sh 提取 curl 参数，用 requests 抓取（绕过 curl 8.23 的 cookie 8200 字节限制）"""
import re, os, sys, json
import requests

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "capture")
SH = os.path.join(HERE, "fetch_web_posts.sh")

txt = open(SH, encoding="utf-8").read()

# 抓取所有 curl ... --url '...' 块
urls = re.findall(r"curl --url '([^']+)'", txt)
cookies = re.findall(r"-b '([^']+)'", txt)
# headers: -H 'name: value'
hdr_blocks = re.findall(r"-H '([^']+)'", txt)

print("urls=%d cookies=%d headers=%d" % (len(urls), len(cookies), len(hdr_blocks)))

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0"


def _cookie_to_dict(ck):
    d = {}
    for part in ck.split(";"):
        part = part.strip()
        if not part:
            continue
        if "=" in part:
            k, v = part.split("=", 1)
            d[k.strip()] = v.strip()
    return d


for i, url in enumerate(urls):
    ck = cookies[i]
    headers = {
        "accept": "application/json, text/plain, */*",
        "accept-language": "zh-CN,zh;q=0.9",
        "dnt": "1",
        "priority": "u=1, i",
        "referer": url.split("&")[0].replace("/aweme/v1/web/aweme/post/?", "/user/").split("?")[0] + "?from_tab_name=main",
        "sec-ch-ua": '"Microsoft Edge";v="159", "Not/A)Brand";v="8", "Chromium";v="159"',
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": '"Windows"',
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
        "user-agent": UA,
    }
    # 从脚本里取真实的 referer/uifid
    sid = re.search(r"sec_user_id=([^&]+)", url).group(1)
    headers["referer"] = "https://www.douyin.com/user/%s?from_tab_name=main" % sid
    headers["uifid"] = "8a94356f87650fa0412c61e664858f589013fe72dff3760b5026535a4ef20fec7f15ce4abd210a081bcabb26e78ebda5133074b2e583be5d72588234b69a8d900f7555e08fd028d23c373c030478fb65e33996f78e398f6b0b9ba1a5ecbb7fc0400a6036000680f8814ccebbe1cfba15bd3b9a7692a3c163d50421a87cac2fb61c3a095da7a9c3e2694d9b5152eee234dfdc758a72d7e1c962cd2e2cc435f2fd"

    name = "web_posts_%s.json" % ("A" if i == 0 else "B")
    print("\n=== fetch %s sec_user_id=%s ===" % (name, sid))
    try:
        r = requests.get(url, headers=headers, cookies=_cookie_to_dict(ck), timeout=40)
        print("http=%s size=%d" % (r.status_code, len(r.content)))
        print("body head:", r.text[:200])
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(r.content)
    except Exception as e:
        print("ERR", repr(e))
