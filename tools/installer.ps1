param([Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version)
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$compiler=$env:PLUMOUSE_MAKENSIS
if (!$compiler) {
    $compiler=(Get-Command makensis.exe -ErrorAction SilentlyContinue).Source
    if (!$compiler) { $compiler="${env:ProgramFiles(x86)}\NSIS\makensis.exe" }
}
if (!(Test-Path -LiteralPath $compiler -PathType Leaf)) {
    throw 'Install NSIS 3.13 or set PLUMOUSE_MAKENSIS to the path of makensis.exe.'
}
$zip="releases\Plumouse-$Version-Windows-x64.zip"
$setup="releases\Plumouse-Setup-$Version-Windows-x64.exe"
if ((Get-FileHash $zip).Hash -ne ((Get-Content "$zip.sha256" -Raw) -split ' ')[0]) {
    throw 'Portable archive hash mismatch'
}
# Use identical payloads for both distributions. The installer also lists each file explicitly.
Expand-Archive -LiteralPath $zip -DestinationPath .build\setup -Force
if ((Get-Item .build\setup\Plumouse\Plumouse.exe).VersionInfo.FileVersion -ne "$Version.0") {
    throw 'Portable version mismatch'
}
& $compiler /V2 /WX /INPUTCHARSET UTF8 "/DVERSION=$Version" installer\Plumouse.nsi
if ($LASTEXITCODE) { throw 'Installer build failed' }
if ((Get-Item -LiteralPath $setup).VersionInfo.ProductVersion -ne $Version) {
    throw 'Installer version mismatch'
}
$checksums=Get-FileHash -LiteralPath $setup,$zip -Algorithm SHA256
$checksums | ForEach-Object { "$($_.Hash)  $([IO.Path]::GetFileName($_.Path))" } |
    Set-Content -LiteralPath "releases\SHA256SUMS.txt" -Encoding ascii
$checksums
