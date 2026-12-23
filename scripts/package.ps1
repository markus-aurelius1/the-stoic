# Builds the downloadable release files into release/. Run "npm run build" first.
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (!(Test-Path -LiteralPath dist/index.html)) { throw 'Run "npm run build" first.' }
$version = (Get-Content -Raw package.json | ConvertFrom-Json).version

& ./desktop/build.ps1
& ./desktop/verify-package.ps1

if (Test-Path -LiteralPath release) { Remove-Item -LiteralPath release -Recurse -Force }
$web = "release/web/the-stoic-$version"
New-Item -ItemType Directory -Force $web | Out-Null
Copy-Item -LiteralPath dist -Destination $web -Recurse
Copy-Item -LiteralPath server.mjs, launch.mjs, 'Open The Stoic.cmd', LICENSE, ASSETS.md, NOTICES.txt, SOUND.md -Destination $web
Compress-Archive -Path $web -DestinationPath "release/the-stoic-$version-web.zip"
Remove-Item -LiteralPath release/web -Recurse -Force
Copy-Item -LiteralPath 'The Stoic.exe' -Destination "release/TheStoic-$version-win-x64.exe"

Get-ChildItem -LiteralPath release -File |
  ForEach-Object { "$((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLower())  $($_.Name)" } |
  Set-Content -LiteralPath release/SHA256SUMS.txt
Get-Content -LiteralPath release/SHA256SUMS.txt
