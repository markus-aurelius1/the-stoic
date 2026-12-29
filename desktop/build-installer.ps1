# Builds one self-contained, per-user installer. It never runs the installer.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (!(Test-Path -LiteralPath 'release')) { New-Item -ItemType Directory -Path release | Out-Null }
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /reference:Microsoft.CSharp.dll /reference:System.Core.dll '/resource:The Stoic.exe,application' /win32icon:public\stoic.ico '/out:release\The Stoic Setup.exe' desktop\Installer.cs
if ($LASTEXITCODE -ne 0) { throw 'Installer compilation failed.' }

