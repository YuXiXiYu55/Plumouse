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
; Leave /D= intact. The registered folder or the per-user default is chosen in .onInit.
InstallDir ""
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
Var previousDir
Var pathEdit
Var target
Var problem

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
    System::Call 'kernel32::CreateMutexW(p 0,i 0,w "Local\Plumouse.Setup") p.r0 ?e'
    Pop $1
    ${If} $1 = 183
        !insertmacro StopWith "另一个点羽安装程序正在运行。"
    ${EndIf}
    ReadRegStr $previousDir HKCU "${KEY}" "InstallLocation"
    ${If} $previousDir != ""
        ; Only accept an absolute, non-root path with a matching installation record.
        StrCpy $1 $previousDir
        System::Call 'kernel32::GetFullPathNameW(w r1, i ${NSIS_MAX_STRLEN}, w .r0, p 0) i.r5'
        StrCpy $1 $previousDir 2 1
        StrLen $2 $previousDir
        ReadRegStr $3 HKCU "${KEY}" "UninstallString"
        ReadRegStr $4 HKCU "${KEY}" "DisplayName"
        ${If} $5 == 0
        ${OrIf} $0 != $previousDir
        ${OrIf} $1 != ":\"
        ${OrIf} $2 <= 3
        ${OrIf} $3 != '"$previousDir\Uninstall.exe"'
        ${OrIf} $4 != "${APP}"
            !insertmacro StopWith "点羽的安装记录与目录不匹配，请检查原安装位置。"
        ${EndIf}
    ${EndIf}
!macroend

Function .onInit
    !insertmacro Init
    ${If} $INSTDIR == ""
        StrCpy $INSTDIR $previousDir
        ${If} $INSTDIR == ""
            StrCpy $INSTDIR "${DIR}"
        ${EndIf}
    ${EndIf}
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
    ClearErrors
    ReadRegDWORD $desktopLink HKCU "${KEY}" "DesktopShortcut"
    ${If} ${Errors}
        StrCpy $desktopLink 1
    ${EndIf}
FunctionEnd

Function un.onInit
    !insertmacro Init
    ; NSIS keeps the original uninstaller folder in $INSTDIR when running from TEMP.
    ${If} $previousDir == ""
    ${OrIf} $previousDir != $INSTDIR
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
    !insertmacro Summary "点羽  Plumouse  ${VERSION}" "六款动态指针，含一款标有 18+ 的可选主题。"
    ${NSD_CreateLabel} 0u 44u 100% 12u "安装位置"
    Pop $0
    ${NSD_CreateText} 0u 58u 78% 16u "$INSTDIR"
    Pop $pathEdit
    ${NSD_CreateBrowseButton} 80% 57u 20% 18u "浏览…"
    Pop $0
    ${NSD_OnClick} $0 Browse
    ${If} $previousDir == ""
        ${NSD_CreateLabel} 0u 78u 100% 14u "可选择其他盘。浏览时会自动添加 Plumouse 文件夹。"
    ${Else}
        ${NSD_CreateLabel} 0u 78u 100% 14u "更换位置会迁移程序和快捷方式，保留收藏和方案。"
    ${EndIf}
    Pop $0
    ${NSD_CreateCheckbox} 0u 96u 100% 14u "创建桌面快捷方式"
    Pop $choice
    ${NSD_SetState} $choice $desktopLink
    ${NSD_CreateLabel} 0u 114u 100% 18u "打开后先进入预览。安装和启动都不会更改系统指针。"
    Pop $0
    nsDialogs::Show
    ${NSD_FreeIcon} $logo
FunctionEnd

Function Browse
    Pop $0
    ${NSD_GetText} $pathEdit $0
    nsDialogs::SelectFolderDialog "选择安装位置" "$0"
    Pop $0
    ${If} $0 == error
    ${OrIf} $0 == ""
        Return
    ${EndIf}
    StrCpy $1 $0 1 -1
    ${If} $1 == "\"
        StrCpy $0 $0 -1
    ${EndIf}
    StrCpy $1 $0 9 -9
    ${If} $1 != "\Plumouse"
    ${AndIf} $0 != $previousDir
        StrCpy $0 "$0\Plumouse"
    ${EndIf}
    ${NSD_SetText} $pathEdit "$0"
FunctionEnd

Function ReadOptions
    ${NSD_GetText} $pathEdit $target
    Call PrepareLocation
    ${If} $problem != ""
        MessageBox MB_OK|MB_ICONEXCLAMATION "$problem"
        ${NSD_SetFocus} $pathEdit
        Abort
    ${EndIf}
    ${NSD_GetState} $choice $desktopLink
FunctionEnd

Function Finish
    !insertmacro MUI_HEADER_TEXT "安装完成" "可随时从开始菜单搜索「点羽」打开应用。"
    !insertmacro Summary "一点，振翅。" "先在画布上试试单击、长按和拖动。"
    ${NSD_CreateLabel} 0u 49u 100% 32u "点击窗口的 × 会将点羽收起到托盘。$\r$\n右击托盘图标，选择「退出点羽」可恢复系统指针。"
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
    ${If} $previousDir != ""
    ${AndIf} ${FileExists} "$previousDir\Plumouse.exe"
        ClearErrors
        FileOpen $0 "$previousDir\Plumouse.exe" a
        ${If} ${Errors}
            !insertmacro StopWith "点羽文件正被占用。请先从托盘选择「退出点羽」，再重新运行。"
        ${EndIf}
        FileClose $0
    ${EndIf}
!macroend

; The edit box contains the exact destination. Browsing supplies the app subfolder.
Function PrepareLocation
    StrCpy $problem "请填写本机的完整安装路径，例如 D:\Plumouse。"
    StrCpy $0 $target 1 -1
    ${If} $0 == "\"
        StrCpy $target $target -1
    ${EndIf}
    StrLen $0 $target
    StrCpy $1 $target 2 1
    ${If} $0 <= 3
    ${OrIf} $1 != ":\"
        Return
    ${EndIf}
    ${If} $0 > 215
        StrCpy $problem "安装路径太长。请选择较短的文件夹路径。"
        Return
    ${EndIf}
    StrCpy $0 $target 3
    System::Call 'kernel32::GetDriveTypeW(w r0) i.r1'
    ${If} $1 != 2
    ${AndIf} $1 != 3
        Return
    ${EndIf}
    ; Unlike the NSIS instruction, this also resolves folders that do not exist yet.
    StrCpy $0 $target
    System::Call 'kernel32::GetFullPathNameW(w r0, i ${NSIS_MAX_STRLEN}, w .r1, p 0) i.r2'
    ${If} $2 == 0
    ${OrIf} $1 != $target
    ${OrIf} $target == "$LOCALAPPDATA\Plumouse"
        Return
    ${EndIf}

    StrCpy $problem "无法写入该位置。请选择当前用户有写入权限的文件夹。"
    ClearErrors
    CreateDirectory "$target"
    ${If} ${Errors}
        Return
    ${EndIf}
    ${If} $target != $previousDir
        StrCpy $0 $target
        System::Call 'shlwapi::PathIsDirectoryEmptyW(w r0) i.r1'
        ${If} $1 == 0
            StrCpy $problem "这个文件夹已有其他文件，请选择空文件夹或新建点羽专用目录。"
            Return
        ${EndIf}
    ${EndIf}
    ClearErrors
    GetTempFileName $0 "$target"
    ${If} ${Errors}
        Return
    ${EndIf}
    Delete "$0"
    ${If} ${Errors}
        Return
    ${EndIf}
    StrCpy $INSTDIR "$target"
    StrCpy $problem ""
FunctionEnd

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
    Delete "$previousDir\${file}"
!macroend

Section
    ${If} ${Silent}
        StrCpy $target $INSTDIR
        Call PrepareLocation
        ${If} $problem != ""
            !insertmacro StopWith "$problem"
        ${EndIf}
    ${EndIf}
    ${If} $previousDir == ""
        ${If} ${FileExists} "$SMPROGRAMS\${APP}.lnk"
            !insertmacro StopWith "开始菜单已有同名快捷方式，请先移走该快捷方式。"
        ${EndIf}
    ${ElseIf} $previousDir != $INSTDIR
        ${IfNot} ${FileExists} "$previousDir\Plumouse.exe"
        ${OrIfNot} ${FileExists} "$previousDir\Uninstall.exe"
        ${OrIfNot} ${FileExists} "$previousDir\WebView2Loader.dll"
            !insertmacro StopWith "原安装目录不完整，请先在原位置重新安装点羽，再更换位置。"
        ${EndIf}
    ${EndIf}
    ReadRegDWORD $1 HKCU "${KEY}" "DesktopShortcut"
    ${If} $desktopLink == 1
    ${AndIf} $1 != 1
    ${AndIf} ${FileExists} "$DESKTOP\${APP}.lnk"
        !insertmacro StopWith "桌面已有同名快捷方式。请先移走该快捷方式，或取消勾选创建桌面快捷方式。"
    ${EndIf}
    !insertmacro CheckLock
    ClearErrors
    SetOutPath "$INSTDIR"
    ${If} ${Errors}
        !insertmacro StopWith "无法打开所选安装目录，请检查磁盘和目录权限。"
    ${EndIf}
    !insertmacro Payload AddFile
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    ${If} ${Errors}
        !insertmacro StopWith "写入点羽文件失败，请检查磁盘空间和目录权限。"
    ${EndIf}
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
    ; Retire only known files, and only after the new installation is ready.
    ${If} $previousDir != ""
    ${AndIf} $previousDir != $INSTDIR
        !insertmacro Payload RemoveFile
        Delete "$previousDir\Uninstall.exe"
        ${If} ${Errors}
            MessageBox MB_OK|MB_ICONEXCLAMATION "已安装到新位置。原目录中的部分文件仍被占用，请稍后检查 $previousDir。" /SD IDOK
        ${EndIf}
        RMDir "$previousDir"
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
        !insertmacro StopWith "部分文件未能移除，请从托盘选择「退出点羽」后重新卸载。"
    ${EndIf}
    Delete "$INSTDIR\Uninstall.exe"
    DeleteRegKey HKCU "${KEY}"
    RMDir "$INSTDIR"
SectionEnd
