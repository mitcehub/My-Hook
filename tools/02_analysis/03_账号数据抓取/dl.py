# -*- coding: utf-8 -*-
import urllib.request, ssl, sys
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE
urls = [
    "https://github.com/JingMatrix/LSPosed/releases/download/v1.10.1/LSPosed-v1.10.1-7015-zygisk-release.zip",
    "https://github.com/LSPosed/LSPosed/releases/download/v1.9.2/LSPosed-v1.9.2-7024-zygisk-release.zip",
]
out = "C:/Users/Ming/Desktop/逆向抖音/analysis/LSPosed.zip"
for u in urls:
    try:
        print("try:", u)
        req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=90, context=ctx) as r, open(out, "wb") as f:
            data = r.read()
            f.write(data)
        print("OK size:", len(data))
        break
    except Exception as e:
        print("FAIL:", repr(e))
