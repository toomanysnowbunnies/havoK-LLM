# Studio Extras — ComfyUI + voice studios

The **Extras** screen (sidebar → *Extras*, route `#/extras`) bundles three
independent local programs that live in the top-level `extras/` folder inside
havoK LLM. havoK does not merge their code: each tool keeps its own license
and runs as its own process, started and stopped from the Extras screen by
`scripts/server/extras.cjs` (`GET /api/extras/status`,
`POST /api/extras/start`, `POST /api/extras/stop`).

| Tool | Folder | What it is | License |
| :--- | :--- | :--- | :--- |
| ComfyUI | `extras/comfyui/` | Node-based image/video workflows (the Windows portable build) | GPL-3.0 |
| Local Voice Studio | `extras/local-voice-studio/` | Voice cloning from a short reference clip (JordiCorbilla/local-voice-studio) | MIT |
| VoiceStudio | `extras/voicestudio/` (source) + `extras/voicestudio-app/installed/` (official Windows build) | Full voice studio: cloning, design, dubbing, dictation, audiobooks (debpalash/voicestudio) | AGPL-3.0 |
| ffmpeg/ffprobe | `extras/ffmpeg/` | Static ffmpeg used by Local Voice Studio for clip uploads | GPL (BtbN builds) |

## First run on a new computer

The portable Windows zip already contains everything below. If you installed
havoK with the Inno Setup installer (which intentionally leaves the multi-GB
extras out), run this once from the havoK folder:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup\setup-extras.ps1
```

It is idempotent and downloads/copies only what is missing: ComfyUI (copied
from a sibling `ComfyUI_windows_portable` folder when present), static
ffmpeg, Local Voice Studio (with its small Python libraries installed into
`extras/local-voice-studio/.havok-libs/` using ComfyUI's embedded Python, so
no system Python is needed), and the official VoiceStudio Windows build.

## Per-tool notes

### ComfyUI

- Launched as `extras/comfyui/python_embeded/python.exe -s ComfyUI/main.py
  --listen 127.0.0.1 --port 8188` (GPU unless you pick CPU start or no NVIDIA
  GPU is detected), opened at <http://127.0.0.1:8188>.
- Model files stay in `extras/comfyui/ComfyUI/models/checkpoints/` etc. They
  are **not** shared with havoK's own Images screen (`app/models/`), so both
  apps keep working independently. The Extras card shows how many checkpoint
  models ComfyUI can see.
- The portable zip excludes model weights (same rule as havoK itself: weights
  over 1 GB are downloaded/copied per machine) — copy your `.safetensors`
  files into the checkpoints folder after unzipping.

### Local Voice Studio

- Backend: `run-backend-havok.py` (in `scripts/extras-patches/`, copied into
  the tool folder by setup) serves the FastAPI app on port **8010** using
  ComfyUI's embedded Python with libraries from `.havok-libs/`. A launcher
  script is needed because the embedded Python runs isolated and ignores
  `PYTHONPATH`.
- Web page: the tool's own Vite frontend on port **5173**, proxying `/api` to
  8010. It uses havoK's bundled Node (`app/tools/node-win/node.exe`).
- Two upstream fixes are applied by setup (`scripts/extras-patches/`):
  `frontend/src/lib/format.ts` (imported by six pages but missing upstream)
  and the launcher above.
- Voice generation needs an engine — Qwen3-TTS (recommended) or XTTS v2 —
  which is a multi-GB optional install; the setup script prints the exact
  commands. Profiles, recordings and the UI work without it
  (`engine_ready: false` in `/api/health` until then). Clip uploads use the
  bundled ffmpeg in `extras/ffmpeg/`.

### VoiceStudio

- The runnable build is the official release installer, silently installed
  into `extras/voicestudio-app/installed/`; **Start** launches
  `VoiceStudio.exe` as a desktop app (no browser page). **Stop** ends it.
- Its full source is cloned in `extras/voicestudio/` for rebuilding
  (needs Bun + the project's own toolchain; see its README).
- VoiceStudio is AGPL-3.0 and ComfyUI is GPL-3.0: both stay separate programs
  with their license files in their folders. Nothing from them is compiled
  into havoK itself.

## Building the portable Windows zip

```powershell
node installer/portable/make-windows-zip.mjs
# -> installer\dist\havoK-LLM-<version>-windows.zip
```

The zip is the move-to-another-computer package: havoK (built UI + portable
runtimes/backends) plus everything in `extras/`, minus model weights and
user data (images/chat/TTS outputs, caches, nested `.git` folders). Unzip
anywhere and run `windows.bat`; run `scripts\setup\setup-extras.ps1` once if
anything shows “Setup needed” on the Extras screen.
