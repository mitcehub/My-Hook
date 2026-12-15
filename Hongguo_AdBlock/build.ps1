$ErrorActionPreference = "Stop"

# 工程根目录（脚本所在目录）
$proj = $PSScriptRoot
$out = Join-Path $proj "build"
$ks = Join-Path $proj "hongguo.jks"
$apiJar = Join-Path $proj "libs\api-82.jar"

# Android SDK：优先环境变量，其次默认路径
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = "C:\tools\android-sdk" }

$bt = Join-Path $sdk "build-tools\android-14"
$androidJar = Join-Path $sdk "platforms\android-34\android.jar"
if (-not (Test-Path $androidJar)) { throw "找不到 android.jar：$androidJar" }
if (-not (Test-Path $apiJar)) { throw "找不到 Xposed API：$apiJar" }

Remove-Item -Recurse -Force $out -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$out\classes" | Out-Null
New-Item -ItemType Directory -Force "$out\dex" | Out-Null

Write-Output "== 1. javac =="
$srcs = (Get-ChildItem "$proj\src" -Recurse -Filter *.java).FullName
& javac --release 11 -encoding UTF-8 -cp "$apiJar;$androidJar" -d "$out\classes" $srcs
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Output "== 2. d8 =="
$classes = (Get-ChildItem "$out\classes" -Recurse -Filter *.class).FullName
& "$bt\d8.bat" --release --min-api 21 --lib "$androidJar" --lib "$apiJar" --output "$out\dex" $classes
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Output "== 3. aapt2 compile/link =="
& "$bt\aapt2.exe" compile --dir "$proj\res" -o "$out\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }
& "$bt\aapt2.exe" link -o "$out\base.apk" -I "$androidJar" --manifest "$proj\AndroidManifest.xml" -R "$out\res.zip" -A "$proj\assets" --min-sdk-version 21 --target-sdk-version 34 --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Output "== 4. add classes.dex =="
@'
import zipfile, sys
base = sys.argv[1]; dex = sys.argv[2]
with zipfile.ZipFile(base, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(dex, "classes.dex")
print("classes.dex added")
'@ | Out-File -Encoding utf8 "$out\adddex.py"
& python "$out\adddex.py" "$out\base.apk" "$out\dex\classes.dex"
if ($LASTEXITCODE -ne 0) { throw "adddex failed" }

Write-Output "== 5. zipalign =="
& "$bt\zipalign.exe" -f 4 "$out\base.apk" "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Output "== 6. sign =="
if (-not (Test-Path $ks)) {
    & keytool -genkeypair -keystore $ks -alias hongguo -keyalg RSA -keysize 2048 -validity 36500 -storepass 123456 -keypass 123456 -dname "CN=Hongguo AdBlock, O=Ming, C=CN" | Out-Null
}
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:123456 --key-pass pass:123456 --out "$proj\Hongguo_AdBlock.apk" "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

Write-Output "== done =="
Get-Item "$proj\Hongguo_AdBlock.apk" | Select-Object FullName, Length
