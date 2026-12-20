# Explicit integration test. Creates and removes a per-user installation.
param([Parameter(Mandatory)][switch]$RunInstallCycle)
$ErrorActionPreference='Stop'
if (!$RunInstallCycle) { throw 'Pass -RunInstallCycle on a clean Windows test account.' }
Set-Location (Split-Path -Parent $PSScriptRoot)
$version=(Get-Content package.json -Raw | ConvertFrom-Json).version
$setup=(Resolve-Path -LiteralPath "releases\Plumouse-Setup-$version-Windows-x64.exe").Path
$default=Join-Path $env:LOCALAPPDATA 'Programs\Plumouse'
$sandbox=Join-Path $PWD ".build\install-$([guid]::NewGuid())"
$custom=Join-Path $sandbox '自选 位置'
$occupied=Join-Path $sandbox '已有文件'
$entry='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Plumouse'
$menu=Join-Path ([Environment]::GetFolderPath('Programs')) '点羽 Plumouse.lnk'
$desktop=Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) '点羽 Plumouse.lnk'
$expected=@($default,$sandbox,$entry,$menu,$desktop)
foreach ($path in $expected) {
    if (Test-Path -LiteralPath $path) { throw "Refusing to touch existing item $path" }
}

function Invoke-PlumouseInstaller([string]$Path,[string]$Destination,[int]$ExpectedCode=0) {
    # NSIS consumes the entire, unquoted remainder of the command line after /D=.
    $arguments='/S'
    if ($Destination) { $arguments+=" /D=$Destination" }
    $process=Start-Process -FilePath $Path -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne $ExpectedCode) { throw "Installer error $($process.ExitCode), expected $ExpectedCode" }
}

function Test-PlumouseInstallation([string]$app) {
    $program=Join-Path $app 'Plumouse.exe'
    $remove=Join-Path $app 'Uninstall.exe'
    $meta=Get-ItemProperty -LiteralPath $entry
    if ($meta.InstallLocation -ne $app -or $meta.DisplayVersion -ne $version -or
        $meta.DisplayIcon -ne ('"'+$program+'",0') -or $meta.QuietUninstallString -ne ('"'+$remove+'" /S') -or
        $meta.UninstallString -ne ('"'+$remove+'"') -or !(Test-Path -LiteralPath $remove)) {
        throw 'Incorrect uninstall registration'
    }
    $shell=New-Object -ComObject WScript.Shell
    foreach ($path in @($menu,$desktop)) {
        $link=$shell.CreateShortcut($path)
        if ($link.TargetPath -ne $program -or $link.WorkingDirectory -ne $app -or $link.Arguments) {
            throw "Invalid shortcut $path"
        }
    }
    $files=Get-ChildItem -LiteralPath "dist\Plumouse-$version" -File
    if ($files.Count -ne 8 -or (Get-ChildItem -LiteralPath $app -File).Count -ne 9) {
        throw 'Unexpected payload'
    }
    foreach ($file in $files) {
        $copy=Join-Path $app $file.Name
        if ((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $copy).Hash) {
            throw "Installed file mismatch $copy"
        }
    }
}

function Remove-PlumouseTestInstall {
    if (!(Test-Path -LiteralPath $entry)) { return }
    $app=(Get-ItemProperty -LiteralPath $entry).InstallLocation
    if ($app -notin @($custom,$default)) { throw "Unexpected location $app" }
    Invoke-PlumouseInstaller (Join-Path $app 'Uninstall.exe')
    foreach ($item in @($entry,$menu,$desktop)) {
        if (Test-Path -LiteralPath $item) { throw "Uninstall left $item" }
    }
}

New-Item -ItemType Directory -Path $custom,$occupied | Out-Null
$sentinel=Join-Path $occupied 'README.txt'
Set-Content -LiteralPath $sentinel -Value 'keep' -NoNewline
try {
    Invoke-PlumouseInstaller $setup
    Test-PlumouseInstallation $default
    Write-Host 'PASS default install, both shortcuts, registration and payload'

    Invoke-PlumouseInstaller $setup $occupied 2
    if ((Get-Content -LiteralPath $sentinel -Raw) -cne 'keep') { throw 'Unrelated file overwritten' }
    $lock=[IO.File]::OpenRead((Join-Path $default 'Plumouse.exe'))
    try { Invoke-PlumouseInstaller $setup $custom 2 }
    finally { $lock.Dispose() }
    Test-PlumouseInstallation $default
    if (Get-ChildItem -LiteralPath $custom -Force) { throw 'Files written during rejected move' }
    Write-Host 'PASS occupied target and locked app leave the original installation intact'

    Invoke-PlumouseInstaller $setup $custom
    Test-PlumouseInstallation $custom
    if (Test-Path -LiteralPath $default) { throw 'Old installation left behind' }
    Write-Host 'PASS move to an empty folder with spaces and Chinese characters'
    Invoke-PlumouseInstaller $setup
    Test-PlumouseInstallation $custom
    Remove-PlumouseTestInstall
    if (Test-Path -LiteralPath $custom) { throw 'Custom directory left behind' }
    Write-Host 'PASS reinstall remembers the location and uninstall cleans it up'

    Invoke-PlumouseInstaller $setup $custom
    Test-PlumouseInstallation $custom
    $extra=Join-Path $custom 'keep.txt'
    Set-Content -LiteralPath $extra -Value 'mine' -NoNewline
    Remove-PlumouseTestInstall
    if ((Get-Content -LiteralPath $extra -Raw) -cne 'mine') { throw 'Unrelated file removed' }
    Remove-Item -LiteralPath $extra
    [IO.Directory]::Delete($custom)
    Write-Host 'PASS clean custom install and preservation of unrelated files'
} finally {
    Remove-PlumouseTestInstall
    Remove-Item -LiteralPath $sentinel
    foreach ($folder in @($occupied,$custom,$sandbox)) {
        if ((Test-Path -LiteralPath $folder) -and !(Get-ChildItem -LiteralPath $folder -Force)) {
            [IO.Directory]::Delete($folder)
        }
    }
}
foreach ($path in $expected) {
    if (Test-Path -LiteralPath $path) { throw "Uninstall left $path" }
}
Write-Host 'PASS uninstall, shortcut and registration cleanup'
