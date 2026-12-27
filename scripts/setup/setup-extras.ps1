<#
.SYNOPSIS
  One-time setup for the bundled Studio Extras (ComfyUI + two voice studios).

.DESCRIPTION
  havoK itself needs no setup for extras: the Extras screen detects what is
  present in extras\ and tells you what is missing. Run this script once on a
  new computer (or after moving the folder) to fetch/install anything missing:

    * ComfyUI portable      -> extras\comfyui\        (copied from a sibling
                                   ComfyUI_windows_portable folder if found;
                                   otherwise prints the download link)
    * ffmpeg / ffprobe      -> extras\ffmpeg\         (static build, used by
                                   Local Voice Studio for clip uploads)
    * Local Voice Studio    -> extras\local-voice-studio\
                                   (git clone + its small Python libraries
                                   installed into .havok-libs using ComfyUI's
                                   Python, + frontend npm install; the two
                                   havoK fix files in scripts\extras-patches\
                                   are copied in)
    * VoiceStudio (desktop) -> extras\voicestudio-app\installed\
                                   (official Windows build, silent install;
                                   full source cloned to extras\voicestudio\)

  The script is idempotent: anything already present is skipped. It never
  deletes models or user data. The heavy optional voice engines for Local
  Voice Studio (Qwen3-TTS / XTTS, several GB) are NOT installed automatically;
  the commands are printed at the end.

  Run:  powershell -ExecutionPolicy Bypass -File scripts\setup\setup-extras.ps1
#>
[CmdletBinding()]
param()
$ErrorActionPreference = "Continue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root    = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$Extras  = Join-Path $Root "extras"
$Temp    = Join-Path $env:TEMP "havok-extras-setup"
New-Item -ItemType Directory -Force $Extras, $Temp | Out-Null

function Step($msg) { Write-Host "`n=== $msg ===" }
function Have($path) { return Test-Path $path }
function Download-File($url, $out) {
    # curl.exe ships with Windows 10/11 and is far faster than Invoke-WebRequest here.
    if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
        & curl.exe -L --retry 3 -o $out $url
        if ($LASTEXITCODE -ne 0) { throw "curl failed ($LASTEXITCODE) for $url" }
    } else {
        Invoke-WebRequest -UseBasicParsing $url -OutFile $out -TimeoutSec 1800
    }
}

# --- 1. ComfyUI -------------------------------------------------------------
Step "ComfyUI (extras\comfyui)"
$comfyMain = Join-Path $Extras "comfyui\ComfyUI\main.py"
if (Have $comfyMain) {
    Write-Host "Already present - skipping."
} else {
    $sibling = Join-Path (Split-Path $Root -Parent) "ComfyUI\ComfyUI_windows_portable"
    if (Have (Join-Path $sibling "ComfyUI\main.py")) {
        Write-Host "Copying ComfyUI_windows_portable from $sibling ..."
        robocopy $sibling (Join-Path $Extras "comfyui") /E /MT:16 /R:2 /W:2 /NFL /NDL /NP | Out-Null
        Write-Host "Copied."
    } else {
        Write-Warning "ComfyUI not found. Download the Windows portable build from"
        Write-Warning "  https://github.com/comfyanonymous/ComfyUI/releases  (ComfyUI_windows_portable_nvidia.7z)"
        Write-Warning "extract it and copy its CONTENTS into:  $Extras\comfyui\"
        Write-Warning "then re-run this script. havoK's own Images screen keeps working without ComfyUI."
    }
}

# --- 2. ffmpeg / ffprobe -----------------------------------------------------
Step "ffmpeg (extras\ffmpeg)"
$ffmpegExe = Join-Path $Extras "ffmpeg\ffmpeg.exe"
if (Have $ffmpegExe) {
    Write-Host "Already present - skipping."
} else {
    try {
        $zip = Join-Path $Temp "ffmpeg-btbn.zip"
        Download-File "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip" $zip
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $dest = Join-Path $Extras "ffmpeg"
        New-Item -ItemType Directory -Force $dest | Out-Null
        $arc = [System.IO.Compression.ZipFile]::OpenRead($zip)
        foreach ($e in $arc.Entries) {
            if ($e.FullName -match 'bin/(ffmpeg|ffprobe)\.exe$') {
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($e, (Join-Path $dest ([IO.Path]::GetFileName($e.FullName))), $true)
            }
        }
        $arc.Dispose()
        Write-Host "ffmpeg installed to $dest"
    } catch {
        Write-Warning "ffmpeg download failed ($($_.Exception.Message)). Local Voice Studio uploads need it; you can also install ffmpeg yourself and put it on PATH."
    }
}

# --- 3. Local Voice Studio ---------------------------------------------------
Step "Local Voice Studio (extras\local-voice-studio)"
$lvsDir = Join-Path $Extras "local-voice-studio"
if (-not (Have (Join-Path $lvsDir "backend\app\main.py"))) {
    if (Get-Command git -ErrorAction SilentlyContinue) {
        git clone --depth 1 https://github.com/JordiCorbilla/local-voice-studio.git $lvsDir
    } else {
        Write-Warning "git not found - clone https://github.com/JordiCorbilla/local-voice-studio into $lvsDir manually."
    }
}
if (Have (Join-Path $lvsDir "backend\app\main.py")) {
    # havoK fix files (upstream files the app imports but the repo is missing,
    # plus a launcher for ComfyUI's isolated embedded Python).
    New-Item -ItemType Directory -Force (Join-Path $lvsDir "frontend\src\lib") | Out-Null
    Copy-Item (Join-Path $Root "scripts\extras-patches\format.ts") (Join-Path $lvsDir "frontend\src\lib\format.ts") -Force
    Copy-Item (Join-Path $Root "scripts\extras-patches\run-backend-havok.py") (Join-Path $lvsDir "run-backend-havok.py") -Force

    $libsDir = Join-Path $lvsDir ".havok-libs"
    $comfyPython = Join-Path $Extras "comfyui\python_embeded\python.exe"
    if (-not (Have (Join-Path $libsDir "fastapi"))) {
        if (Have $comfyPython) {
            & $comfyPython -m pip install --disable-pip-version-check --target $libsDir "fastapi>=0.116" "uvicorn>=0.30" "python-multipart>=0.0.9" "sqlalchemy>=2.0.30" "pydantic>=2.8"
        } else {
            Write-Warning "ComfyUI's Python not found - install the backend deps into $libsDir with any Python 3.10+: pip install --target `"$libsDir`" fastapi uvicorn python-multipart sqlalchemy pydantic"
        }
    } else { Write-Host "Backend libraries present - skipping." }

    $viteJs = Join-Path $lvsDir "frontend\node_modules\vite\bin\vite.js"
    if (-not (Have $viteJs)) {
        $npm = Join-Path $Root "app\tools\node-win\npm.cmd"
        if (-not (Have $npm)) { $npm = "npm.cmd" }
        & $npm install --prefix (Join-Path $lvsDir "frontend") --no-fund --no-audit
    } else { Write-Host "Frontend packages present - skipping." }
}

# --- 4. VoiceStudio ----------------------------------------------------------
Step "VoiceStudio (extras\voicestudio + extras\voicestudio-app)"
$vsSrc = Join-Path $Extras "voicestudio"
if (-not (Have (Join-Path $vsSrc "package.json")) -and (Get-Command git -ErrorAction SilentlyContinue)) {
    git clone --depth 1 https://github.com/debpalash/voicestudio.git $vsSrc
}
$vsExe = Get-ChildItem (Join-Path $Extras "voicestudio-app") -Recurse -Filter "VoiceStudio.exe" -ErrorAction SilentlyContinue |
         Where-Object { $_.Name -eq "VoiceStudio.exe" } | Select-Object -First 1
if ($vsExe) {
    Write-Host "Desktop build present: $($vsExe.FullName) - skipping."
} else {
    try {
        $rel = Invoke-RestMethod "https://api.github.com/repos/debpalash/VoiceStudio/releases/latest" -TimeoutSec 60
        $asset = $rel.assets | Where-Object { $_.name -match 'win-x64\.exe$' } | Select-Object -First 1
        if (-not $asset) { throw "No win-x64 asset on the latest VoiceStudio release." }
        $installer = Join-Path $Temp $asset.name
        Write-Host "Downloading $($asset.name) ($([math]::Round($asset.size/1MB)) MB) ..."
        Download-File $asset.browser_download_url $installer
        $target = Join-Path $Extras "voicestudio-app\installed"
        New-Item -ItemType Directory -Force $target | Out-Null
        $p = Start-Process $installer -ArgumentList "/S", "/D=$target" -Wait -PassThru
        if ($p.ExitCode -eq 0) { Write-Host "VoiceStudio installed to $target" } else { Write-Warning "VoiceStudio installer exited $($p.ExitCode)." }
    } catch {
        Write-Warning "VoiceStudio download/install failed ($($_.Exception.Message)). See https://github.com/debpalash/VoiceStudio/releases"
    }
}

Step "Done"
Write-Host "Start havoK (windows.bat), open the Extras screen, and press Refresh."
Write-Host ""
Write-Host "Optional, for real voice cloning in Local Voice Studio (several GB download,"
Write-Host "needs ComfyUI's Python): pick ONE engine, then restart Local Voice Studio:"
Write-Host "  & `"$Extras\comfyui\python_embeded\python.exe`" -m pip install --target `"$lvsDir\.havok-libs`" qwen-tts          # recommended (Qwen3-TTS)"
Write-Host "  # or: ... pip install --target ... `"TTS>=0.22.0`" `"transformers>=4.43,<4.47`"`        # XTTS v2 fallback"
