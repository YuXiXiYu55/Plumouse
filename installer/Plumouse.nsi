Unicode true
RequestExecutionLevel user
ManifestDPIAware true
ManifestSupportedOS all
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "x64.nsh"
!include "WinVer.nsh"

!define APP "点羽 Plumouse"
!define PROJECT "https://github.com/YuXiXiYu55/Plumouse"
!define DIR "$LOCALAPPDATA\Programs\Plumouse"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Plumouse"
!define RUNTIME "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define DATA "..\.build\setup\Plumouse"
!define MUI_ICON "..\brand\plumouse.ico"
!define MUI_UNICON "..\brand\plumouse.ico"

Name "${APP}"
OutFile "..\releases\Plumouse-Setup-${VERSION}-Windows-x64.exe"
InstallDir "${DIR}"
BrandingText "Plumouse  ${VERSION}    ·    Windows x64"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=2052 "ProductName" "${APP}"
VIAddVersionKey /LANG=2052 "FileDescription" "点羽安装程序"
VIAddVersionKey /LANG=2052 "FileVersion" "${VERSION}.0"
VIAddVersionKey /LANG=2052 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "LegalCopyright" "© YuXiXiYu55"
VIAddVersionKey /LANG=2052 "CompanyName" "YuXiXiYu55"

Var choice
Var desktopLink
Var logo
Var headerFont
Var pageHandle

Page custom Options ReadOptions
!insertmacro MUI_PAGE_INSTFILES
Page custom Finish Launch
!define MUI_UNCONFIRMPAGE_TEXT_TOP "将移除点羽和安装程序创建的快捷方式。收藏、方案和偏好设置将保留在此电脑上。"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
SetFont "Microsoft YaHei UI" 9

!macro StopWith message
    MessageBox MB_OK|MB_ICONEXCLAMATION "${message}" /SD IDOK
    SetErrorLevel 2
    Quit
!macroend

!macro RequireRuntime name url
    MessageBox MB_YESNO|MB_ICONQUESTION "需要先安装${name}。现在打开微软下载页吗？完成后请重新运行点羽安装程序。" /SD IDNO IDNO +2
    ExecShell "open" "${url}"
    SetErrorLevel 3
    Quit
!macroend

!macro Init
    SetShellVarContext current
    SetRegView 64
    StrCpy $INSTDIR "${DIR}"
    System::Call 'kernel32::CreateMutexW(p 0,i 0,w "Local\Plumouse.Setup") p.r0 ?e'
    Pop $1
    ${If} $1 = 183
        !insertmacro StopWith "另一个点羽安装程序正在运行。"
    ${EndIf}
!macroend

Function .onInit
    !insertmacro Init
    SetAutoClose true
    ${IfNot} ${IsNativeAMD64}
    ${OrIfNot} ${AtLeastBuild} 14393
        !insertmacro StopWith "点羽需要 64 位 Windows 10（1607 或更新版本）或 Windows 11，使用 x64 处理器。"
    ${EndIf}
    ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
    ${If} $0 < 528040
        !insertmacro RequireRuntime " .NET Framework 4.8" "https://dotnet.microsoft.com/zh-cn/download/dotnet-framework/net48"
    ${EndIf}
    SetRegView 32
    ReadRegStr $0 HKLM "${RUNTIME}" "pv"
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
        ReadRegStr $0 HKCU "${RUNTIME}" "pv"
        ${If} $0 == ""
        ${OrIf} $0 == "0.0.0.0"
            !insertmacro RequireRuntime " Microsoft Edge WebView2 运行时" "https://developer.microsoft.com/zh-cn/microsoft-edge/webview2/"
        ${EndIf}
    ${EndIf}
    SetRegView 64
    ReadRegDWORD $desktopLink HKCU "${KEY}" "DesktopShortcut"
    ${If} ${Errors}
        StrCpy $desktopLink 1
    ${EndIf}
FunctionEnd

Function un.onInit
    !insertmacro Init
    ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
    ${If} $0 != $INSTDIR
        !insertmacro StopWith "未找到当前用户的点羽安装记录。"
    ${EndIf}
FunctionEnd

!macro Summary title subtitle
    nsDialogs::Create 1018
    Pop $pageHandle
    ${If} $pageHandle == error
        !insertmacro StopWith "无法打开安装向导。"
    ${EndIf}
    ${NSD_CreateIcon} 0u 5u 26u 26u ""
    Pop $0
    ${NSD_SetIconFromInstaller} $0 $logo
    ${NSD_CreateLabel} 30u 2u 258u 20u "${title}"
    Pop $0
    SetCtlColors $0 006456 transparent
    SendMessage $0 ${WM_SETFONT} $headerFont 1
    ${NSD_CreateLabel} 30u 25u 258u 15u "${subtitle}"
    Pop $0
!macroend

Function Options
    !insertmacro MUI_HEADER_TEXT "安装点羽" "仅为当前 Windows 用户安装，并在开始菜单中添加点羽。"
    CreateFont $headerFont "Microsoft YaHei UI" 13 700
    !insertmacro Summary "点羽  Plumouse  ${VERSION}" "青锋、奶糖、幻蝶、流火，四款动态指针。"
    ${NSD_CreateLabel} 0u 51u 100% 12u "安装位置"
    Pop $0
    ${NSD_CreateText} 0u 65u 100% 15u "$INSTDIR"
    Pop $0
    SendMessage $0 ${EM_SETREADONLY} 1 0
    ${NSD_CreateCheckbox} 0u 92u 100% 14u "创建桌面快捷方式"
    Pop $choice
    ${NSD_SetState} $choice $desktopLink
    ${NSD_CreateLabel} 0u 114u 100% 18u "打开后先进入预览。安装和启动都不会更改系统指针。"
    Pop $0
    nsDialogs::Show
    ${NSD_FreeIcon} $logo
FunctionEnd

Function ReadOptions
    ${NSD_GetState} $choice $desktopLink
FunctionEnd

Function Finish
    !insertmacro MUI_HEADER_TEXT "安装完成" "可随时从开始菜单搜索「点羽」打开应用。"
    !insertmacro Summary "一点，振翅。" "先在画布上试试单击、长按和拖动。"
    ${NSD_CreateLabel} 0u 49u 100% 32u "选择「试用 15 秒」可在桌面上短暂体验。$\r$\n退出点羽时会恢复 Windows 保存的指针方案。"
    Pop $0
    System::Call 'kernel32::OpenEventW(i 0x100000,i 0,w "Local\Plumouse.Show") p.r0'
    ${If} $0 P<> 0
        System::Call 'kernel32::CloseHandle(p r0)'
        ${NSD_CreateLabel} 0u 92u 100% 30u "点羽正在运行。请先从托盘退出旧版，再打开新版。"
        Pop $0
        StrCpy $choice 0
    ${Else}
        ${NSD_CreateCheckbox} 0u 92u 100% 16u "立即启动点羽"
        Pop $choice
        ${NSD_Check} $choice
    ${EndIf}
    nsDialogs::Show
    ${NSD_FreeIcon} $logo
FunctionEnd

Function Launch
    ${If} $choice P<> 0
        ${NSD_GetState} $choice $0
        ${If} $0 == ${BST_CHECKED}
            Exec '"$INSTDIR\Plumouse.exe"'
        ${EndIf}
    ${EndIf}
FunctionEnd

; Check only the installed copy. Never terminate a running portable app.
!macro CheckLock
    ${If} ${FileExists} "$INSTDIR\Plumouse.exe"
        ClearErrors
        FileOpen $0 "$INSTDIR\Plumouse.exe" a
        ${If} ${Errors}
            !insertmacro StopWith "点羽文件正被占用。请先从托盘选择「退出点羽」，再重新运行。"
        ${EndIf}
        FileClose $0
    ${EndIf}
!macroend

!macro Payload action
    !insertmacro ${action} "Plumouse.exe"
    !insertmacro ${action} "Microsoft.Web.WebView2.Core.dll"
    !insertmacro ${action} "Microsoft.Web.WebView2.WinForms.dll"
    !insertmacro ${action} "WebView2Loader.dll"
    !insertmacro ${action} "WebView2-LICENSE.txt"
    !insertmacro ${action} "WebView2-NOTICE.txt"
    !insertmacro ${action} "LICENSE.txt"
    !insertmacro ${action} "README.txt"
!macroend

!macro AddFile file
    File "${DATA}\${file}"
!macroend
!macro RemoveFile file
    Delete "$INSTDIR\${file}"
!macroend

Section
    ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
    ${If} $0 != $INSTDIR
        ${If} ${FileExists} "$INSTDIR\*.*"
            !insertmacro StopWith "安装目录已被占用，请先检查 $INSTDIR。"
        ${EndIf}
        ${If} ${FileExists} "$SMPROGRAMS\${APP}.lnk"
            !insertmacro StopWith "开始菜单已有同名快捷方式，请先移走该快捷方式。"
        ${EndIf}
    ${EndIf}
    ReadRegDWORD $1 HKCU "${KEY}" "DesktopShortcut"
    ${If} $desktopLink == 1
    ${AndIf} $1 != 1
    ${AndIf} ${FileExists} "$DESKTOP\${APP}.lnk"
        !insertmacro StopWith "桌面已有同名快捷方式。请先移走该快捷方式，或取消勾选创建桌面快捷方式。"
    ${EndIf}
    !insertmacro CheckLock
    SetOutPath "$INSTDIR"
    !insertmacro Payload AddFile
    ClearErrors
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
    WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
    WriteRegStr HKCU "${KEY}" "Publisher" "YuXiXiYu55"
    WriteRegStr HKCU "${KEY}" "DisplayIcon" '"$INSTDIR\Plumouse.exe",0'
    WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
    WriteRegStr HKCU "${KEY}" "URLInfoAbout" "${PROJECT}"
    WriteRegStr HKCU "${KEY}" "URLUpdateInfo" "${PROJECT}/releases/latest"
    WriteRegDWORD HKCU "${KEY}" "NoModify" 1
    WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
    SectionGetSize 0 $0
    WriteRegDWORD HKCU "${KEY}" "EstimatedSize" $0
    CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\Plumouse.exe"
    ${If} $desktopLink == 1
        CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\Plumouse.exe"
    ${ElseIf} $1 == 1
        Delete "$DESKTOP\${APP}.lnk"
    ${EndIf}
    WriteRegDWORD HKCU "${KEY}" "DesktopShortcut" $desktopLink
    ${If} ${Errors}
        !insertmacro StopWith "部分安装步骤未完成，请检查当前用户的目录权限后重试。"
    ${EndIf}
SectionEnd

Section "Uninstall"
    !insertmacro CheckLock
    ClearErrors
    !insertmacro Payload RemoveFile
    Delete "$SMPROGRAMS\${APP}.lnk"
    ReadRegDWORD $0 HKCU "${KEY}" "DesktopShortcut"
    ${If} $0 == 1
        Delete "$DESKTOP\${APP}.lnk"
    ${EndIf}
    ${If} ${Errors}
        !insertmacro StopWith "部分文件未能移除，请关闭点羽后重新卸载。"
    ${EndIf}
    Delete "$INSTDIR\Uninstall.exe"
    DeleteRegKey HKCU "${KEY}"
    RMDir "$INSTDIR"
SectionEnd
