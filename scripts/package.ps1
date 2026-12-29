# Builds the downloadable release files into release/. Run "npm run build" first.
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (!(Test-Path -LiteralPath dist/index.html)) { throw 'Run "npm run build" first.' }
$version = (Get-Content -Raw package.json | ConvertFrom-Json).version

& ./desktop/build.ps1
& ./desktop/verify-package.ps1

$releaseRoot = [IO.Path]::GetFullPath((Join-Path $PWD 'release'))
if ($releaseRoot -ne (Join-Path $PWD 'release')) { throw 'Unexpected release path.' }
New-Item -ItemType Directory -Force -Path $releaseRoot | Out-Null
$web = "release/web/the-stoic-$version"
New-Item -ItemType Directory -Force $web | Out-Null
Copy-Item -LiteralPath dist -Destination $web -Recurse
Copy-Item -LiteralPath server.mjs, launch.mjs, 'Open The Stoic.cmd', LICENSE, ASSETS.md, ARTWORK.md, NOTICES.txt, SOUND.md -Destination $web
Compress-Archive -Path $web -DestinationPath "release/the-stoic-$version-web.zip" -Force
$webRoot = [IO.Path]::GetFullPath((Join-Path $PWD 'release/web'))
if (!$webRoot.StartsWith($releaseRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Unsafe web staging path.' }
Remove-Item -LiteralPath $webRoot -Recurse -Force
Copy-Item -LiteralPath 'The Stoic.exe' -Destination "release/TheStoic-$version-win-x64.exe"

& ./desktop/build-installer.ps1

Get-ChildItem -LiteralPath release -File |
  Where-Object { $_.Name -ne "SHA256SUMS.txt" } |
  ForEach-Object { "$((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLower())  $($_.Name)" } |
  Set-Content -LiteralPath release/SHA256SUMS.txt
Get-Content -LiteralPath release/SHA256SUMS.txt
