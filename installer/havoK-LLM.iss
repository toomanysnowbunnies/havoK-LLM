; havoK LLM - Windows installer (Inno Setup)
; Build with: "C:\Users\Admin\AppData\Local\Programs\Inno Setup 7\ISCC.exe" installer\havoK-LLM.iss

#define AppName "havoK LLM"
#define AppVersion "1.0.1"
#define AppPublisher "havoK"
#define AppExe "havoK-LLM.exe"
#define Root ".."

[Setup]
AppId={{9BB2CB8F-5D3F-4CCA-A595-F39B15691F0F}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={localappdata}\havoK LLM
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=havoK-LLM-Setup-{#AppVersion}
SetupIconFile={#Root}\native\havok.ico
UninstallDisplayIcon={app}\{#AppExe}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
LicenseFile={#Root}\LICENSE
MinVersion=10.0

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
; Native launcher and the WebView2 managed assemblies it needs next to it
Source: "{#Root}\{#AppExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\WebView2Loader.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\Microsoft.Web.WebView2.Core.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\Microsoft.Web.WebView2.WinForms.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\windows.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\LICENSE"; DestDir: "{app}"; Flags: ignoreversion

; Brand assets
Source: "{#Root}\assets\*"; DestDir: "{app}\assets"; Flags: ignoreversion recursesubdirs createallsubdirs

; WebView2 bootstrapper (the launcher runs it only if the runtime is missing)
Source: "{#Root}\native\tools\MicrosoftEdgeWebview2Setup.exe"; DestDir: "{app}\native\tools"; Flags: ignoreversion

; Server, workers, setup/repair scripts
Source: "{#Root}\scripts\*"; DestDir: "{app}\scripts"; Excludes: "tests\*,__pycache__\*"; Flags: ignoreversion recursesubdirs createallsubdirs

; App payload. Models over 1 GB, generated outputs and caches are left out on purpose:
; the app re-downloads models from the Models screen when needed.
Source: "{#Root}\app\*"; DestDir: "{app}\app"; \
  Excludes: "models\*,llm-models\*,openvino-models\*,outputs\*,tts-outputs\*,chat-history\*,transcriptions\*,cache\*,config\*,frontend\node_modules\*"; \
  Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
; Windows 11 ships WebView2; older Windows 10 machines get the runtime installed from the bundled bootstrapper.
Filename: "{app}\native\tools\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Installing the Microsoft WebView2 runtime..."; Flags: waituntilterminated; Check: WebView2Missing
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\app\cache\webview2"

[Code]
function WebView2Missing: Boolean;
var
  Version: String;
begin
  // The runtime can be installed per machine (64/32-bit registry view) or per user.
  Result :=
    not RegQueryStringValue(HKLM64, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version) and
    not RegQueryStringValue(HKLM32, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version) and
    not RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version);
end;
