# Repository Guidelines

## Project Structure

- `desktop/` contains the WinForms host. `Studio.cs` handles WebView2 and tray actions. `Model.cs` manages trials. `WindowsDesktop.cs` applies cursors and `SessionGuard.cs` handles unexpected exits.
- `ui/` contains the desktop HTML, CSS, and JavaScript. Edit `plumouse.js` for preview behavior and `desktop.js` for communication with Windows.
- `brand/` holds the logo and icons. The desktop build embeds the backgrounds in `preview/scenes/`.
- `tools/` contains build scripts and `installer/` contains the NSIS wizard. Keep generated files in `.build/`, `dist/`, and `releases/`.

## Build and Development

Use PowerShell 7 from the repository root on Windows x64 with .NET Framework 4.8, WebView2 Runtime, Node.js 24, and Chrome or Edge. Run `npm ci` to install Playwright. Set `PLUMOUSE_CHROME` to override the browser path.

- `.\tools\build.ps1` verifies the pinned WebView2 SDK and builds the application. The first build downloads the SDK from NuGet.
- `.\dist\Plumouse\Plumouse.exe` launches the desktop app in preview mode.
- `.\tools\build.ps1 -RefreshArt` regenerates cursor and impact frames from the preview renderer.
- `.\tools\build.ps1 -Test -Package` tests and packages the portable ZIP.
- `.\tools\build.ps1 -Test -Installer` also builds the installer and checksums. Set `PLUMOUSE_MAKENSIS` to the NSIS 3.13 compiler if needed.

## Coding Style

Use UTF-8 and preserve Chinese interface text. Use four spaces for C# and PowerShell and two for new JavaScript. Match surrounding formatting in existing code. Keep C# compatible with the Framework compiler. Use PascalCase for types and methods and camelCase for locals and bridge fields. Compiler warnings fail the build. No separate formatter or linter is configured.

## Testing

Run `.\tools\build.ps1 -Test` for the custom C# runner and Playwright checks. Add descriptive methods to the partial `NativeTests` class under `tests/`. Run `node tests/ui.cjs` for UI assertions alone. No coverage percentage is enforced.

Run `.\.build\tests\Tests.exe --frames` to benchmark offscreen clicks or `--window` to verify WebView2 with a simulated desktop. Check hotspots, stationary impacts, and restoration. The separate `--live-blade-15s` test changes the real pointer and requires explicit permission.

On a clean Windows test account, `.\tests\Installer.ps1 -RunInstallCycle` checks installation, relocation, shortcuts, upgrades and removal. Use a checkout on another drive to exercise cross-drive moves.

## Commits and Pull Requests

Use short imperative subjects such as `Fix trial expiry in the tray`. Describe the behavior change, link relevant issues, and list checks run. Include screenshots for UI changes and restoration results for native cursor changes.
