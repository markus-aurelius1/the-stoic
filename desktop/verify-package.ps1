param([string]$Executable="The Stoic.exe")
$ErrorActionPreference="Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
Add-Type -AssemblyName System.IO.Compression
$assembly=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $Executable).Path))
$stream=$assembly.GetManifestResourceStream("package")
$package=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Read)
$sha=[Security.Cryptography.SHA256]::Create()
try {
    $files=@{}
    foreach ($file in Get-ChildItem -LiteralPath dist -Recurse -File) {
        $entryName=$file.FullName.Substring($PWD.Path.Length+1).Replace('\','/')
        $files[$entryName]=$file.FullName
    }
    $count=$files.Count
    foreach ($name in @("LICENSE","ASSETS.md","ARTWORK.md","SOUND.md","NOTICES.txt","desktop/browser-backup.html","tmp/webview/lib/net462/Microsoft.Web.WebView2.Core.dll","tmp/webview/lib/net462/Microsoft.Web.WebView2.WinForms.dll","tmp/webview/runtimes/win-x64/native/WebView2Loader.dll")) {
        $files[[IO.Path]::GetFileName($name)]=(Resolve-Path -LiteralPath $name).Path
    }
    $files["WebView2-LICENSE.txt"]=(Resolve-Path -LiteralPath "tmp/webview/LICENSE.txt").Path
    $files["WebView2-NOTICE.txt"]=(Resolve-Path -LiteralPath "tmp/webview/NOTICE.txt").Path
    foreach($entry in $package.Entries) {
        if(!$files.ContainsKey($entry.FullName)){ throw "Unexpected file $($entry.FullName)" }
        $content=$entry.Open()
        try {
            $inside=[BitConverter]::ToString($sha.ComputeHash($content)).Replace("-","")
            $outside=(Get-FileHash -LiteralPath $files[$entry.FullName] -Algorithm SHA256).Hash
            if($inside -ne $outside){throw "File mismatch $($entry.FullName)"}
        } finally {$content.Dispose()}
        $files.Remove($entry.FullName)
    }
    if ($files.Count) {throw "Files missing from package $($files.Keys)"}
    Write-Output "Verified $($assembly.GetName().Version) with $count app files and $($package.Entries.Count-$count) desktop dependencies and notices."
} finally {
    $sha.Dispose()
    $package.Dispose()
    $stream.Dispose()
}
