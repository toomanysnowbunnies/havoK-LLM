# Builds havoK-LLM.exe with the .NET Framework compiler that ships with Windows.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) { throw "csc.exe not found: $csc" }

$lib = Join-Path $PSScriptRoot "lib"
$source = Join-Path $PSScriptRoot "Program.cs"
$out = Join-Path $root "havoK-LLM.exe"

& $csc /nologo /target:winexe /out:"$out" `
  "/win32icon:$PSScriptRoot\havok.ico" `
  "/r:$lib\Microsoft.Web.WebView2.Core.dll" `
  "/r:$lib\Microsoft.Web.WebView2.WinForms.dll" `
  /r:System.dll /r:System.Core.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Net.dll `
  "$source"

if ($LASTEXITCODE -ne 0) { throw "csc failed with exit code $LASTEXITCODE" }

# The WebView2 loader must sit next to the exe.
Copy-Item (Join-Path $lib "WebView2Loader.dll") -Destination $root -Force
Copy-Item (Join-Path $lib "Microsoft.Web.WebView2.Core.dll") -Destination $root -Force
Copy-Item (Join-Path $lib "Microsoft.Web.WebView2.WinForms.dll") -Destination $root -Force
Write-Host "Built $out"
