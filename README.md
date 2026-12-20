<p align="center"><img src="brand/app-icon-256.png" width="86" alt="点羽羽翼图标"></p>

<h1 align="center">点羽 Plumouse</h1>

<p align="center">一点，振翅。为 Windows 桌面换一支会动的指针。</p>
<p align="center">
  <a href="https://github.com/YuXiXiYu55/Plumouse/releases/download/v1.0.2/Plumouse-Setup-1.0.2-Windows-x64.exe"><strong>下载 Windows 安装版 · v1.0.2</strong></a>
  &nbsp; · &nbsp; <a href="https://github.com/YuXiXiYu55/Plumouse/releases/download/v1.0.2/Plumouse-1.0.2-Windows-x64.zip">便携版 ZIP</a>
  &nbsp; · &nbsp; <a href="https://github.com/YuXiXiYu55/Plumouse/releases/latest">最新发布</a>
</p>

点羽提供六款动态指针，每款都有独立的点击特效、拖尾和可选音效。可以先在画布上体验，满意后再应用到桌面。

**1.0.2 新增**　按 `5` 体验雷神之锤，单击落雷、双击连雷，长按约 0.85 秒后松开释放雷暴。按 `6` 可选择粉色线稿（**18+，含成人图案**），单击试喷，长按时双手向内挤压，松开后喷量增加。两款均在松开鼠标时触发，拖动可取消蓄力。

**点主窗口的 × 会收起到托盘**，已应用的指针继续生效。点击通知区域的羽翼图标或再次启动点羽即可返回。要完全退出，请右击托盘图标选择「退出点羽」。

![点羽桌面版指针库与设置面板](docs/desktop.png)

## 下载与安装

1. 打开 [GitHub Releases](https://github.com/YuXiXiYu55/Plumouse/releases/latest)，在 **Assets** 里下载 [Plumouse-Setup-1.0.2-Windows-x64.exe](https://github.com/YuXiXiYu55/Plumouse/releases/download/v1.0.2/Plumouse-Setup-1.0.2-Windows-x64.exe)。页面下方的 Source code 供开发者使用。
2. 双击安装程序，在「安装位置」旁点 **「浏览…」**。选中 D 盘，安装位置会显示为 `D:\Plumouse`。也可以手动输入完整路径，例如 `D:\我的应用\点羽`。新位置请选择可写的空文件夹或尚未创建的目录。
3. 确认路径，按需勾选「创建桌面快捷方式」，点击「安装」。安装程序只为当前用户添加开始菜单入口。首次打开点羽会进入预览。

![点羽安装向导中选择 D 盘后的安装位置](docs/install-location.png)

**免安装使用**　下载 [便携版 ZIP](https://github.com/YuXiXiYu55/Plumouse/releases/download/v1.0.2/Plumouse-1.0.2-Windows-x64.zip)，完整解压后运行 `Plumouse.exe`。请保留同目录的三个 DLL。

**系统要求**　Windows 10（1607 起）或 11，x64 处理器。需要 [.NET Framework 4.8](https://dotnet.microsoft.com/zh-cn/download/dotnet-framework/net48) 和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/zh-cn/microsoft-edge/webview2/)。安装程序会检测缺失的组件并提供微软下载页。

**文件校验**　1.0.2 尚未进行代码签名，Windows 可能提示未知发布者。请核对来源，并在下载目录的 PowerShell 中运行以下命令，与 [SHA256SUMS.txt](https://github.com/YuXiXiYu55/Plumouse/releases/download/v1.0.2/SHA256SUMS.txt) 对照。若不一致，请勿运行文件。

```powershell
Get-FileHash .\Plumouse-Setup-1.0.2-Windows-x64.exe -Algorithm SHA256
```

## 第一次使用

1. **预览**　在画布内移动、点击或长按后拖动。点击效果留在落点，拖尾跟随鼠标。按 `1` 至 `6` 切换主题，`F` 全屏，`T` 切换拖尾，`M` 切换音效。
2. **调整**　拖动大小滑块查看实际尺寸。点击爱心收藏造型，或点「保存方案」保存整套搭配。浏览、载入方案和保存都不会应用到 Windows。
3. **试用**　点「试用 15 秒」会临时替换普通箭头。倒计时结束时自动恢复。点「保留此指针」会取消倒计时，保留到主动恢复或退出。
4. **日常使用**　「应用到桌面」立即启用当前设置。之后调整预览，点「更新到桌面」才会同步。主窗口的 ×、`Alt + F4` 和托盘按钮都会隐藏窗口。15 秒试用在后台仍按时结束。

## 恢复指针

从主窗口或托盘选择「恢复系统指针」，也可以使用 `Ctrl + Alt + F9`。若快捷键被占用，请使用托盘菜单。选择「退出点羽」会结束程序并恢复 Windows 保存的指针方案。异常退出时，独立的保护进程会尝试恢复。

如遇恢复失败，先点「重试恢复」。也可按 `Win + R`，输入 `main.cpl`，在「指针」中重新选择并应用原方案。其他工具在内存中临时修改的指针可能随系统方案的重新加载而重置。

## 桌面效果

下图展示青锋、奶糖、幻蝶和流火四款经典主题。三行依次为原生渲染的点击特效、指针和拖尾。

![四款原生指针、点击特效和拖尾](docs/native-effects.png)

- 桌面版保留文本光标、链接手形和调整窗口大小等系统角色。游戏和使用自绘指针的应用可能覆盖普通箭头。
- 画布提供放大展示和按压变形。桌面使用 Windows 动态指针，独立绘制点击、蓄力与拖尾。偏好设置中的「减少动态效果」使用静态指针、简化点击并关闭拖尾。
- 收藏、方案与偏好保存在 `%LOCALAPPDATA%\Plumouse\WebView2`。重新启动只加载预览设置。桌面效果按需接收鼠标事件，点羽不保存鼠标轨迹。

## 更新和卸载

**从 C 盘迁到其他盘**　先右击托盘图标，选择「退出点羽」。运行 1.0.2 安装包，点「浏览…」选择新位置，确认后点「安装」。已安装旧版的用户无需先卸载。安装程序会更新快捷方式和 Windows 卸载入口，并清理原目录中的点羽程序文件。

首次安装默认使用 `%LOCALAPPDATA%\Programs\Plumouse`。重新安装会记住上次的位置，也可以补建桌面快捷方式。换盘只移动程序，收藏、方案和 WebView2 缓存仍在 `%LOCALAPPDATA%\Plumouse\WebView2`，通常位于 C 盘。

在 Windows「设置 → 应用」中找到「点羽 Plumouse」即可卸载。便携版退出后可删除解压目录。两种版本共用本机配置，卸载会保留收藏和方案。

## 从源码构建

在 Windows x64 准备好 PowerShell 7、Node.js 24、Chrome 或 Edge、.NET Framework 4.8 和 WebView2。在项目根目录运行以下命令。

```powershell
npm ci
.\tools\build.ps1 -RefreshArt -Test -Package
.\dist\Plumouse-1.0.2\Plumouse.exe
```

首次构建会从 NuGet 下载并校验 WebView2 SDK。生成安装程序还需要 NSIS 3.13。可将 `PLUMOUSE_MAKENSIS` 设为 `makensis.exe` 的完整路径，然后运行 `.\tools\build.ps1 -Test -Installer`。安装版、便携版和校验文件输出到 `releases\`。

常规测试使用模拟桌面，不会替换系统指针。详见[贡献指南](AGENTS.md)。遇到问题请[提交反馈](https://github.com/YuXiXiYu55/Plumouse/issues)，附上点羽版本、Windows 版本、显示缩放比例和复现步骤。

## 许可

点羽的源码、图标和美术素材采用 [MIT 许可](LICENSE)。随包分发的 Microsoft WebView2 组件保留其原有许可和声明，详见 `WebView2-LICENSE.txt` 和 `WebView2-NOTICE.txt`。
