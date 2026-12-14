#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inspect an APK's structure: dex count, native libs, packing/protection hints."""
import sys, zipfile, collections, re

def human(n):
    for unit in ["B", "KB", "MB", "GB"]:
        if n < 1024:
            return f"{n:.1f}{unit}"
        n /= 1024
    return f"{n:.1f}TB"

def main(path):
    z = zipfile.ZipFile(path)
    names = z.namelist()
    infos = {i.filename: i for i in z.infolist()}
    total = sum(i.file_size for i in z.infolist())

    dex = [n for n in names if re.match(r"classes\d*\.dex$", n)]
    dex_size = sum(infos[n].file_size for n in dex)
    so = [n for n in names if n.endswith(".so")]
    so_size = sum(infos[n].file_size for n in so)
    assets = [n for n in names if n.startswith("assets/")]

    print("=" * 60)
    print(f"APK: {path}")
    print(f"Uncompressed total : {human(total)}")
    print(f"DEX count           : {len(dex)}  ({human(dex_size)})")
    print(f"Native .so count    : {len(so)}  ({human(so_size)})")
    print(f"Assets entries      : {len(assets)}")
    print("=" * 60)

    print("\n--- DEX files ---")
    for n in sorted(dex):
        print(f"  {n:24s} {human(infos[n].file_size)}")

    print("\n--- Native libraries (grouped by ABI) ---")
    by_abi = collections.defaultdict(list)
    for n in so:
        parts = n.split("/")
        abi = parts[1] if len(parts) > 2 else "(root)"
        by_abi[abi].append((n, infos[n].file_size))
    for abi in sorted(by_abi):
        print(f"\n  [{abi}]  {len(by_abi[abi])} libs")
        for n, sz in sorted(by_abi[abi], key=lambda x: -x[1])[:40]:
            print(f"    {n.split('/')[-1]:34s} {human(sz)}")

    print("\n--- Packing / protection hints ---")
    hints = {
        "360加固": ["libjiagu.so", "libjiagu_art.so", "libjiagu_x86.so"],
        "梆梆加固": ["libsecexe.so", "libsecmain.so", "libDexHelper.so", "lib bangcle"],
        "爱加密": ["libexec.so", "libexecmain.so", "ijiami"],
        "腾讯加固": ["libtup.so", "libtxsec", "libshell"],
        "字节跳动/抖音自研壳": ["libEncrypter.so", "libsscronet.so", "libbytedance", "libtt"],
        "通用脱壳特征": ["libdexjni.so", "libFoundation.so", "libprotectClass.so", "libshellx"],
    }
    lower_names = [n.lower() for n in names]
    hit = False
    for label, keys in hints.items():
        matched = [n for n, ln in zip(names, lower_names) if any(k.lower() in ln for k in keys)]
        if matched:
            hit = True
            print(f"  [{label}]")
            for m in matched[:15]:
                print(f"      {m}")
    # assets shell/dex containers
    suspicious_assets = [n for n in assets if re.search(r"\.(dat|bin|so|jar|dex|zip|_enc|db)$", n, re.I)
                         or any(k in n.lower() for k in ["shell", "jiagu", "secure", "encrypt", "protect", "classes"])]
    if suspicious_assets:
        print("  [assets 可疑容器]")
        for n in suspicious_assets[:30]:
            print(f"      {n}  {human(infos[n].file_size)}")
    if not hit and not suspicious_assets:
        print("  未发现明显商业加固特征 -> dex 可能可直接反编译（易逆向）")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("usage: python inspect_apk.py <apk>")
        sys.exit(1)
    main(sys.argv[1])
