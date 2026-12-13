#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extract selected native libraries from an APK for RE analysis."""
import sys, zipfile, os

def main(apk, out_dir, wanted):
    os.makedirs(out_dir, exist_ok=True)
    z = zipfile.ZipFile(apk)
    names = set(z.namelist())
    print(f"total entries: {len(names)}")
    target_abis = ["lib/arm64-v8a/", "lib/armeabi-v7a/"]
    extracted = []
    for w in wanted:
        found = False
        for abi in target_abis:
            n = abi + w
            if n in names:
                data = z.read(n)
                dst = os.path.join(out_dir, w)
                with open(dst, "wb") as f:
                    f.write(data)
                extracted.append((w, abi, len(data)))
                found = True
                break
        if not found:
            print(f"  MISSING: {w}")
    print(f"\nextracted {len(extracted)} libs to {out_dir}")
    for w, abi, sz in extracted:
        print(f"  {w:32s} {sz/1024:9.1f} KB  from {abi}")

if __name__ == "__main__":
    apk = sys.argv[1]
    out = sys.argv[2]
    wanted = sys.argv[3:]
    main(apk, out, wanted)
