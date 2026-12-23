param([switch]$Verify)
$ErrorActionPreference="Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$compiler="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (!(Test-Path -LiteralPath 'tmp')){New-Item -ItemType Directory -Path tmp |Out-Null}
if (!(Test-Path -LiteralPath 'dist/index.html')){throw 'Run "npm run build" first.'}
# The SDK is pinned by version and checksum. Update both together.
$sdkHash='CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
if (!(Test-Path -LiteralPath 'tmp/webview/lib/net462/Microsoft.Web.WebView2.Core.dll')){
  Invoke-WebRequest -UseBasicParsing -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4402.50/microsoft.web.webview2.1.0.4402.50.nupkg' -OutFile tmp/webview.zip
  if ((Get-FileHash -LiteralPath tmp/webview.zip -Algorithm SHA256).Hash -ne $sdkHash){throw 'WebView2 SDK checksum mismatch'}
  Expand-Archive -Force -LiteralPath tmp/webview.zip -DestinationPath tmp/webview
}
$core="tmp\webview\lib\net462\Microsoft.Web.WebView2.Core.dll"
$forms="tmp\webview\lib\net462\Microsoft.Web.WebView2.WinForms.dll"
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$iconBytes=[IO.File]::ReadAllBytes((Resolve-Path -LiteralPath public/icon-192.png).Path)
$ico=New-Object IO.BinaryWriter([IO.File]::Create((Join-Path $pwd "tmp\stoic.ico")))
try {
  $ico.Write([byte[]](0,0,1,0,1,0,192,192,0,0,1,0,32,0))
  $ico.Write([int]$iconBytes.Length)
  $ico.Write([int]22)
  $ico.Write($iconBytes)
} finally { $ico.Dispose() }

$stream=[IO.File]::Create((Join-Path $pwd 'tmp\package.zip'))
$zip=New-Object IO.Compression.ZipArchive($stream,[IO.Compression.ZipArchiveMode]::Create)
function Add-StoicFile($path,$entry){
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path -LiteralPath $path).Path,$entry,[IO.Compression.CompressionLevel]::Fastest) | Out-Null
}
try{
  foreach($file in Get-ChildItem -LiteralPath dist -File -Recurse){
    Add-StoicFile $file.FullName ($file.FullName.Substring($pwd.Path.Length+1).Replace('\','/'))
  }
  foreach($path in @($core,$forms,'tmp\webview\runtimes\win-x64\native\WebView2Loader.dll','LICENSE','ASSETS.md','NOTICES.txt','ARTWORK.md','SOUND.md')){
     Add-StoicFile $path ([IO.Path]::GetFileName($path))
  }
  Add-StoicFile "tmp/webview/LICENSE.txt" "WebView2-LICENSE.txt"
  Add-StoicFile "tmp/webview/NOTICE.txt" "WebView2-NOTICE.txt"
  Add-StoicFile "desktop/browser-backup.html" "browser-backup.html"
} finally {$zip.Dispose();$stream.Dispose()}
$opts=@('/nologo','/target:winexe','/platform:x64','/optimize+',"/reference:$core","/reference:$forms","/reference:System.IO.Compression.dll","/reference:System.IO.Compression.FileSystem.dll","/resource:tmp\package.zip,package","/win32icon:tmp\stoic.ico","desktop\Launcher.cs","desktop\Workspace.cs")
if ($Verify){$opts=@('/define:VERIFY','/out:tmp\Verify.exe')+$opts+@('desktop\Verify.cs','desktop\VerifyMini.cs')}else{$opts=@('/out:The Stoic.exe')+$opts}
& $compiler @opts 'desktop\Backup.cs' 'desktop\MiniWindow.cs'
if ($LASTEXITCODE -ne 0){throw 'Compilation failed'}
