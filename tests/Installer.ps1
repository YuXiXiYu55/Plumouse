# Explicit integration test. Creates and removes a per-user installation.
param([Parameter(Mandatory)][switch]$RunInstallCycle)
$ErrorActionPreference='Stop'
if (!$RunInstallCycle) { throw 'Pass -RunInstallCycle on a clean Windows test account.' }
Set-Location (Split-Path -Parent $PSScriptRoot)
$version=(Get-Content package.json -Raw | ConvertFrom-Json).version
$setup=(Resolve-Path -LiteralPath "releases\Plumouse-Setup-$version-Windows-x64.exe").Path
$app=Join-Path $env:LOCALAPPDATA 'Programs\Plumouse'
$program=Join-Path $app 'Plumouse.exe'
$remove=Join-Path $app 'Uninstall.exe'
$entry='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Plumouse'
$menu=Join-Path ([Environment]::GetFolderPath('Programs')) '点羽 Plumouse.lnk'
$desktop=Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) '点羽 Plumouse.lnk'
$expected=@($app,$entry,$menu,$desktop)
foreach ($path in $expected) {
    if (Test-Path -LiteralPath $path) { throw "Refusing to touch existing item $path" }
}

function Invoke-PlumouseInstaller([string]$Path) {
    $process=Start-Process -FilePath $Path -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0) { throw "Installer error $($process.ExitCode)" }
}

function Test-PlumouseInstallation {
    $meta=Get-ItemProperty -LiteralPath $entry
    if ($meta.InstallLocation -ne $app -or $meta.DisplayVersion -ne $version -or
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

try {
    Invoke-PlumouseInstaller $setup
    Test-PlumouseInstallation
    Write-Host 'PASS install, both shortcuts, registration and payload'
    Invoke-PlumouseInstaller $setup
    Test-PlumouseInstallation
    Write-Host 'PASS reinstall'
} finally {
    if ((Test-Path -LiteralPath $remove) -and (Get-ItemProperty -LiteralPath $entry).InstallLocation -eq $app) {
        Invoke-PlumouseInstaller $remove
    }
}
foreach ($path in $expected) {
    if (Test-Path -LiteralPath $path) { throw "Uninstall left $path" }
}
Write-Host 'PASS uninstall, shortcut and registration cleanup'
