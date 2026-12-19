$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $root "android\app\src\main\assets\www"

New-Item -ItemType Directory -Force $target | Out-Null
Get-ChildItem $target -Force | Remove-Item -Recurse -Force

Copy-Item (Join-Path $root "index.html") $target
Copy-Item (Join-Path $root "styles.css") $target
Copy-Item (Join-Path $root "app.js") $target
Copy-Item (Join-Path $root "manifest.webmanifest") $target
Copy-Item (Join-Path $root "sw.js") $target
Copy-Item (Join-Path $root "assets") $target -Recurse

$targetData = Join-Path $target "data"
New-Item -ItemType Directory -Force $targetData | Out-Null
Copy-Item (Join-Path $root "data\*.json") $targetData

Write-Host "Android web assets synchronized to $target"
