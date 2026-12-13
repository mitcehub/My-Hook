#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extract publish/upload-related class paths and API endpoints from DEX string pools."""
import sys, zipfile, re, collections

KEYS = [
    b"publish", b"upload", b"create/aweme", b"aweme/post", b"video/upload",
    b"creative", b"shortvideo/publish", b"PublishComposer", b"IAVPublishService",
    b"PublishCallback", b"VideoPublish", b"upload/authkey",
]

API_RE = re.compile(rb"/aweme/v[0-9]+/[A-Za-z0-9_/.\-]+")
CLASS_RE = re.compile(rb"L?(?:com/ss/android/ugc/aweme|com/bytedance)/[A-Za-z0-9_/$]+;")

def main(apk):
    z = zipfile.ZipFile(apk)
    dex = [n for n in z.namelist() if re.match(r"classes\d*\.dex$", n)]
    classes = collections.Counter()
    apis = collections.Counter()
    print(f"scanning {len(dex)} dex files")
    for n in dex:
        data = z.read(n)
        for m in CLASS_RE.finditer(data):
            s = m.group().decode("ascii", "ignore").lstrip("L").rstrip(";")
            if any(k.decode() in s.lower() for k in [b"publish", b"upload", b"creative"]):
                classes[s] += 1
        for m in API_RE.finditer(data):
            s = m.group().decode("ascii", "ignore")
            if any(k in s.lower() for k in ["upload", "create", "post", "publish", "video"]):
                apis[s] += 1

    print("\n===== PUBLISH/UPLOAD RELATED CLASSES (%d unique) =====" % len(classes))
    for s, c in classes.most_common(200):
        print(f"  {c:5d}  {s}")

    print("\n===== UPLOAD/CREATE API ENDPOINTS (%d unique) =====" % len(apis))
    for s, c in apis.most_common(100):
        print(f"  {c:5d}  {s}")

if __name__ == "__main__":
    main(sys.argv[1])
