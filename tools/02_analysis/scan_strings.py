#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Scan an APK's DEX/string pools for API endpoints, upload paths and config keys."""
import sys, zipfile, re, collections

patterns = {
    "API endpoint (/aweme/v1/...)": re.compile(rb"/aweme/v[0-9]+/[A-Za-z0-9_/.\-]+"),
    "Upload endpoint": re.compile(rb"/[A-Za-z0-9_/.\-]*(?:upload|publish|post|video/)[A-Za-z0-9_/.\-]*"),
    "Host / domain": re.compile(rb"https?://[A-Za-z0-9.\-]+\.[A-Za-z]{2,}(?::[0-9]+)?(?:/[A-Za-z0-9_/.\-]*)?"),
    "Snowflake / sign key": re.compile(rb"(?:X-Argus|X-Gorgon|X-Ladon|X-Khronos|X-Helios|msToken|verifyFp|_signature|tt_token|a_bogus|webid|did|iid|device_id)"),
}

def main(apk):
    z = zipfile.ZipFile(apk)
    dex = [n for n in z.namelist() if re.match(r"classes\d*\.dex$", n)]
    found = {k: collections.Counter() for k in patterns}
    print(f"scanning {len(dex)} dex files ...")
    for n in dex:
        data = z.read(n)
        for label, pat in patterns.items():
            for m in pat.finditer(data):
                s = m.group().decode("ascii", "ignore")
                if 3 < len(s) < 200:
                    found[label][s] += 1
    for label, c in found.items():
        print(f"\n===== {label}  ({len(c)} unique) =====")
        for s, cnt in c.most_common(120):
            print(f"  {cnt:6d}  {s}")

if __name__ == "__main__":
    main(sys.argv[1])
