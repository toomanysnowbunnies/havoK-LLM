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
- `native/` - C# WinForms + WebView2 launcher; build with `native/build.ps1`.
- `installer/havoK-LLM.iss` - Inno Setup script for the Windows installer.
- `installer/portable/make-package.mjs` - Linux/macOS portable package builder.

## Conventions

- Offline-first: features should keep working from local data when the network is gone.
- Keep the app portable: no global installs, everything under the project folder.
- Models over 1 GB are not committed or bundled in installers; they are downloaded in-app or from Hugging Face.
- Build the frontend after UI changes and verify the screen in a browser before calling it done.
