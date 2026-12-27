# havoK LLM - project notes for agents

## Branding and credits (always keep)

- The product name is **havoK LLM** (skull mark in `assets/branding/logo/mark.svg`).
- Every app or screen built for this project shows the line **"Application by Kevin L."** at the bottom of the UI.
  In the main app it lives at the bottom of the sidebar (`Sidebar.jsx`, `.sidebar-credit`).
- Never rename the product back to an older studio name.

## Layout

- `app/frontend` - Vite + React UI (build with `npm run build`; output goes to `app/dist`).
- `scripts/server/serve.cjs` - local HTTP server and backend manager (all app APIs live here).
- `scripts/workers/` - local worker processes (TTS uses `tts-kokoro-worker.mjs`).
- `app/tts-runtime` - portable Kokoro TTS runtime (`kokoro-js`, `espeak-ng`).
- `installer/havoK-LLM.iss` - Inno Setup script for the Windows installer (web UI).
- `installer/portable/make-package.mjs` - Linux/macOS portable package builder.
- `installer/portable/make-windows-zip.mjs` - Windows “move to another computer” zip builder (havoK + all of `extras/`, minus model weights and user data).
- `scripts/server/extras.cjs` - Studio Extras manager: detects/launches/stops the tools in `extras/` (`/api/extras/*`). The Extras screen is `app/frontend/src/components/ExtrasStudio.jsx`.
- `extras/` - bundled separate programs (ComfyUI portable, Local Voice Studio, VoiceStudio source + installed build, static ffmpeg). Gitignored payloads fetched by `scripts/setup/setup-extras.ps1`; each keeps its own license (GPL/MIT/AGPL) — never merge their code into havoK. HavoK-side fixes for Local Voice Studio live in `scripts/extras-patches/` (applied by the setup script). See `docs/extras.md`.

There is no native window any more: the app is the local web UI, opened in the browser. `windows.bat` (or the installed shortcut) starts the server and opens `http://localhost:1420`.

## Conventions

- Offline-first: features should keep working from local data when the network is gone.
- Keep the app portable: no global installs, everything under the project folder.
- Models over 1 GB are not committed or bundled in installers; they are downloaded in-app or from Hugging Face.
- Build the frontend after UI changes and verify the screen in a browser before calling it done.
