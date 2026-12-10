; Дополнительная страница установщика: автозагрузка при включении компьютера.
!include "nsDialogs.nsh"
!include "LogicLib.nsh"

; Перед обновлением сохраняем пользовательский конфиг,
; чтобы установщик не затёр его шаблоном.
!macro customInit
  InitPluginsDir
  ${If} ${FileExists} "$INSTDIR\config\apps.json"
    CopyFiles /SILENT "$INSTDIR\config\apps.json" "$PLUGINSDIR\topbars-apps.json"
  ${EndIf}
!macroend

!macro customPageAfterChangeDir
  Var AutostartCheckbox
  Var AutostartChecked

  Page custom TopBarsAutostartPageCreate TopBarsAutostartPageLeave

  Function TopBarsAutostartPageCreate
    ${If} ${isUpdated}
      Abort
    ${EndIf}

    !insertmacro MUI_HEADER_TEXT "Автозагрузка" "Запускать TopBars при включении компьютера?"

    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateCheckbox} 0 0 100% 12u "Запускать TopBars при включении компьютера"
    Pop $AutostartCheckbox
    ${NSD_Check} $AutostartCheckbox

    nsDialogs::Show
  FunctionEnd

  Function TopBarsAutostartPageLeave
    ${NSD_GetState} $AutostartCheckbox $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $AutostartChecked "1"
    ${Else}
      StrCpy $AutostartChecked "0"
    ${EndIf}
  FunctionEnd
!macroend

!macro customInstall
  ${If} ${FileExists} "$PLUGINSDIR\topbars-apps.json"
    CopyFiles /SILENT "$PLUGINSDIR\topbars-apps.json" "$INSTDIR\config\apps.json"
  ${EndIf}

  ${If} $AutostartChecked == "1"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "TopBars" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
  ${EndIf}
!macroend

!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "TopBars"
!macroend
