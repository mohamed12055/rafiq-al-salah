$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
& (Join-Path $PSScriptRoot "sync-android-assets.ps1")

$android = Join-Path $root "android"
Set-Location $android
& .\gradlew.bat assembleDebug
if ($LASTEXITCODE -ne 0) { throw "Android build failed with exit code $LASTEXITCODE" }

$apk = Get-Item "app\build\outputs\apk\debug\app-debug.apk"
Copy-Item $apk.FullName (Join-Path $root "downloads\Rafiq-Al-Salah-v1.0.0.apk") -Force
Write-Host "APK built: $($apk.FullName)"
Write-Host "Website download copy: $(Join-Path $root 'downloads\Rafiq-Al-Salah-v1.0.0.apk')"
