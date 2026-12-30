# Requires the previous web ZIP and launcher, a current -Verify build and setup.
# Never run the normal launcher. Both app runs use the isolated WebView2 verifier.
param([string]$PackageDir="release")
$ErrorActionPreference="Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$version=(Get-Content -Raw package.json | ConvertFrom-Json).version
$runId=[guid]::NewGuid().ToString("N")
$root=Join-Path $PWD "tmp\native-test-$runId"
$setup=Join-Path $PWD "tmp\check-setup-$runId.exe"
$target=Join-Path $root "The Stoic.exe"
$oldRun=$env:STOIC_VERIFY_RUN
function Invoke-StoicCheck($file,$arguments) {
    $run=Start-Process -FilePath $file -ArgumentList $arguments -Wait -WindowStyle Hidden -PassThru
    if($run.ExitCode -ne 0){ throw "Failed $arguments. See tmp/native.log" }
}
function Get-StoicProfileHashes {
    Get-ChildItem -LiteralPath (Join-Path $root 'Profile') -File -Recurse |
        Sort-Object FullName | ForEach-Object { $_.FullName + " " + (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }
}
try {
    $env:STOIC_VERIFY_RUN=$runId
    if(Test-Path -LiteralPath $root){throw "Expected a fresh temporary folder"}
    New-Item -ItemType Directory -Path $root | Out-Null
    Copy-Item -LiteralPath "release\TheStoic-2.8.0-win-x64.exe" -Destination $target
    if([Reflection.AssemblyName]::GetAssemblyName($target).Version.ToString(3) -ne '2.8.0'){throw 'Wrong previous version'}
    Copy-Item -LiteralPath (Join-Path $PackageDir 'The Stoic Setup.exe') -Destination $setup
    $shell=New-Object -ComObject WScript.Shell
    $links=foreach($folder in @("Desktop","Programs")){
        $dir=New-Item -ItemType Directory -Path (Join-Path $root $folder)
        $path=Join-Path $dir.FullName "The Stoic.lnk"
        $link=$shell.CreateShortcut($path)
        $link.TargetPath=$target
        $link.Description="Sample previous shortcut"
        $link.Save()
        $path
    }
    Invoke-StoicCheck ".\tmp\Verify.exe" "--seed-280"
    Get-Content tmp/native.log
    Start-Sleep -Seconds 2
    $before=Get-StoicProfileHashes
    if(!$before){throw 'Empty test profile'}
    Invoke-StoicCheck $setup @('--verify-install',('"' + $root + '"'))
    if(Compare-Object $before (Get-StoicProfileHashes)){throw 'Profile changed during installation'}
    $app=Join-Path $PackageDir "TheStoic-$version-win-x64.exe"
    if((Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath $app).Hash){throw 'Launcher payload changed'}
    if((Get-Content -LiteralPath (Join-Path $root 'installed-version.txt')) -ne $version){throw 'Wrong installed version'}
    foreach($path in $links){
        $link=$shell.CreateShortcut($path)
        if($link.TargetPath -ne $target -or $link.WorkingDirectory -ne $root -or $link.Description -eq "Sample previous shortcut"){throw 'Shortcut not refreshed'}
    }
    Write-Output "PASS setup, $($before.Count) profile files unchanged, both shortcuts and launcher payload. $root"
    Invoke-StoicCheck ".\tmp\Verify.exe" "--check-upgrade"
    Get-Content tmp/native.log
} finally {
    $env:STOIC_VERIFY_RUN=$oldRun
}
