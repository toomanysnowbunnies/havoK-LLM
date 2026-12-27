; havoK LLM - Windows installer (Inno Setup)
; Build with: "C:\Users\Admin\AppData\Local\Programs\Inno Setup 7\ISCC.exe" installer\havoK-LLM.iss

#define AppName "havoK LLM"
#define AppVersion "1.1.0"
#define AppPublisher "havoK"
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
SetupIconFile={#Root}\assets\branding\logo\havok.ico
UninstallDisplayIcon={app}\assets\branding\logo\havok.ico
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
LicenseFile={#Root}\EULA.txt
MinVersion=10.0

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#Root}\windows.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\LICENSE"; DestDir: "{app}"; Flags: ignoreversion

; Brand assets
Source: "{#Root}\assets\*"; DestDir: "{app}\assets"; Flags: ignoreversion recursesubdirs createallsubdirs

; Server, workers, setup/repair scripts
Source: "{#Root}\scripts\*"; DestDir: "{app}\scripts"; Excludes: "tests\*,__pycache__\*"; Flags: ignoreversion recursesubdirs createallsubdirs

; NOTE: the Studio Extras payloads (extras\comfyui, extras\voicestudio-app, ...)
; are separate programs and are NOT in this installer - they ship in the
; portable Windows zip. Installed users run scripts\setup\setup-extras.ps1
; once to fetch them into extras\ (the Extras screen detects what is missing).
;
; App payload. Models over 1 GB, generated outputs and caches are left out on purpose:
; the app re-downloads models from the Models screen when needed.
Source: "{#Root}\app\*"; DestDir: "{app}\app"; \
  Excludes: "models\*,llm-models\*,openvino-models\*,outputs\*,tts-outputs\*,chat-history\*,transcriptions\*,cache\*,config\*,frontend\node_modules\*"; \
  Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
; The app is the local web UI: the shortcut runs windows.bat, which starts the
; server and opens http://localhost:1420 in the browser.
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\windows.bat"; WorkingDir: "{app}"; IconFilename: "{app}\assets\branding\logo\havok.ico"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\windows.bat"; WorkingDir: "{app}"; IconFilename: "{app}\assets\branding\logo\havok.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\windows.bat"; Description: "{cm:LaunchProgram,{#AppName}}"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\app\cache"
