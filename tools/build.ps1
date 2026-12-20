param([switch]$Test,[switch]$RefreshArt,[switch]$Package,[switch]$Installer)
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$sdkVersion='1.0.3650.58'
$hash='911A472128C82AC8BAA0C486C23342CC9DD6E7DC50D754E676726642CA065C60'
if ($Installer) { $Package=$true }
$version=(Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
$manifest=[xml](Get-Content -LiteralPath desktop\app.manifest -Raw)
if ($manifest.assembly.assemblyIdentity.version -ne "$version.0") { throw 'Manifest version mismatch' }
# Keep release builds independent of the development app, which may be in use.
$app=if ($Package) { "dist\Plumouse-$version" } else { 'dist\Plumouse' }
New-Item -Force -ItemType Directory -Path '.build',$app | Out-Null
if (!(Test-Path -LiteralPath .build\webview2.zip)) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdkVersion/microsoft.web.webview2.$sdkVersion.nupkg" -OutFile .build\webview2.zip
}
if ((Get-FileHash .build\webview2.zip -Algorithm SHA256).Hash -ne $hash) {
    throw 'Unexpected WebView2 package hash'
}
Expand-Archive -LiteralPath .build\webview2.zip -DestinationPath .build\sdk -Force
$libs=@('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')
foreach ($lib in $libs) {
    Copy-Item -LiteralPath ".build\sdk\lib\net462\$lib" -Destination $app
}
Copy-Item -LiteralPath .build\sdk\runtimes\win-x64\native\WebView2Loader.dll -Destination $app
Copy-Item -LiteralPath .build\sdk\LICENSE.txt -Destination "$app\WebView2-LICENSE.txt"
Copy-Item -LiteralPath .build\sdk\NOTICE.txt -Destination "$app\WebView2-NOTICE.txt"
Copy-Item -LiteralPath docs\quickstart.txt -Destination "$app\README.txt"
Copy-Item -LiteralPath LICENSE -Destination "$app\LICENSE.txt"
$sources=Get-Item ui\plumouse.js,ui\gestures.js,ui\pink.png,ui\index.html,tools\art.cjs
if ($RefreshArt -or !(Test-Path .build\art\themes.json) -or
    ($sources | Where-Object LastWriteTime -gt (Get-Item .build\art\themes.json).LastWriteTime)) {
    node tools/art.cjs
    if ($LASTEXITCODE) { throw 'Failed to build artwork' }
}
$resources=@(Get-Item ui\desktop.css,ui\plumouse.css,ui\desktop.js,ui\plumouse.js,ui\index.html,
    brand\plumouse.svg,brand\plumouse-lockup.svg,brand\app-icon.svg,preview\scenes\blade.webp,
    preview\scenes\paw.webp,preview\scenes\butterfly.webp,preview\scenes\star.webp,.build\art\themes.json)
$resources+=Get-Item ui\gestures.js,ui\pink.png,preview\scenes\hammer.webp,preview\scenes\pink.webp
$themes=Get-Content -LiteralPath .build\art\themes.json -Raw | ConvertFrom-Json
for ($i=0; $i -lt $themes.Count; $i++) {
    $resources+=Get-Item ".build\art\cursor$i.png",".build\art\burst$i.png",".build\art\trail$i.png"
    if ($themes[$i].charged) { $resources+=Get-Item ".build\art\hold$i.png" }
}
$flags=@('/nologo','/utf8output','/codepage:65001','/optimize+','/platform:x64','/warnaserror+',
    '/r:System.Web.Extensions.dll','/win32icon:brand\plumouse.ico','/win32manifest:desktop\app.manifest')
$flags+=@($libs | ForEach-Object {"/r:$app\$_"})
$flags+=@($resources | ForEach-Object {"/resource:$($_.FullName),$($_.Name)"})
$flags+=@(Get-ChildItem desktop\*.cs | ForEach-Object {$_.FullName})
& $compiler /target:winexe "/out:$app\Plumouse.exe" @flags
if ($LASTEXITCODE) { throw 'Desktop build failed' }
if ((Get-Item "$app\Plumouse.exe").VersionInfo.FileVersion -ne "$version.0" -or
    [Reflection.AssemblyName]::GetAssemblyName((Resolve-Path "$app\Plumouse.exe").Path).Version.ToString() -ne "$version.0") {
    throw 'Application version mismatch'
}
Write-Host "Built $app\Plumouse.exe"
if ($Test) {
    New-Item -Force -ItemType Directory -Path .build\tests | Out-Null
    Copy-Item -Path "$app\*.dll" -Destination .build\tests
    & $compiler /target:exe /main:Plumouse.NativeTests /out:.build\tests\Tests.exe @flags tests\*.cs
    if ($LASTEXITCODE) { throw 'Test build failed' }
    & .build\tests\Tests.exe
    if ($LASTEXITCODE) { throw 'Native tests failed' }
    node tests/ui.cjs
    if ($LASTEXITCODE) { throw 'UI tests failed' }
}
if ($Package) {
    $zip=Join-Path $PWD "releases\Plumouse-$version-Windows-x64.zip"
    New-Item -Force -ItemType Directory -Path releases | Out-Null
    # Package only known runtime files, even if the local app folder has extra files.
    $files=$libs+@('Plumouse.exe','WebView2Loader.dll','WebView2-LICENSE.txt','WebView2-NOTICE.txt','README.txt','LICENSE.txt')
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive=[IO.Compression.ZipArchive]::new([IO.File]::Create($zip),[IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($name in $files) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,(Resolve-Path -LiteralPath "$app\$name").Path,"Plumouse/$name") | Out-Null
        }
    } finally {
        $archive.Dispose()
    }
    $digest=Get-FileHash -LiteralPath $zip -Algorithm SHA256
    "$($digest.Hash)  $([IO.Path]::GetFileName($zip))" | Set-Content -LiteralPath "$zip.sha256" -Encoding ascii
    $digest
    if ($Installer) {
        & "$PSScriptRoot\installer.ps1" -Version $version
    }
}
