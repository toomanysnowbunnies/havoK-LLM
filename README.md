<p align="center">
  <img src="assets/branding/logo/mark.svg" alt="havoK LLM logo" width="120" height="120" />
</p>

<h1 align="center">havoK LLM</h1>

<p align="center">
  <strong>A premium, zero-configuration AI studio and offline GUI for Stable Diffusion (Image Generation), LLMs (Chat), Whisper (Speech-to-Text), Kokoro (Text-to-Speech), long-form Audiobook narration — plus a Studio Extras section bundling ComfyUI and two local voice-cloning studios. Powered by hardware-accelerated GPU and NPU execution on Windows, Linux, and macOS.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Offline-100%25-green?style=for-the-badge&logo=offline" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-blue?style=for-the-badge" alt="Platforms" />
  <img src="https://img.shields.io/badge/License-MIT-orange?style=for-the-badge" alt="License" />
</p>

---

## 📖 Table of Contents
* [What is havoK LLM?](#what-is-havok-llm)
* [Key Features](#key-features)
* [Audiobook Studio](#audiobook-studio)
* [Studio Extras](#studio-extras)
* [Workspace & Engine Architecture](#workspace-architecture)
* [Supported Models](#supported-models)
* [Folder Architecture](#folder-architecture)
* [Getting Started](#getting-started)
  * [Windows Setup](#windows-setup)
  * [Linux Setup](#linux-setup)
  * [macOS Setup](#macos-setup)
* [Hardware Compatibility & Acceleration](#hardware-compatibility-acceleration)
* [Troubleshooting & FAQ](#troubleshooting-faq)
* [Building From Source](#building-from-source)
* [Credits & Licensing](#licensing)

---

## <a id="what-is-havok-llm"></a>📖 What is havoK LLM?

**havoK LLM** is a completely offline, zero-setup, self-contained AI studio for Windows, Linux, and macOS. Unlike cloud-based AI systems, it runs entirely on your own hardware with no tracking, subscriptions, or login requirements.

It unifies five major local AI capabilities into one high-performance desktop interface:
1. **🎨 Image Generation (Stable Diffusion):** Generate and edit high-quality images offline using `.safetensors`, `.gguf`, or `.ckpt` model weights.
2. **💬 Text Chat (LLMs):** Converse privately with open-source language models (GGUF format) powered by official, high-performance `llama.cpp` backends.
3. **🎙️ Speech-to-Text (Whisper):** Transcribe voice recordings and speech to text in real-time with an integrated `whisper.cpp` engine.
4. **🗣️ Text-to-Speech (Kokoro TTS):** Convert text into highly natural, lifelike vocal audio offline using the `Kokoro-82M` ONNX model, in English or Spanish.
5. **📚 Audiobook Studio:** Dump a whole book, PDF or pasted chapter and turn it into spoken audio, in English or Spanish, with long documents streamed safely to disk.
6. **🧩 Studio Extras:** One extra section bundling [ComfyUI](https://github.com/comfyanonymous/ComfyUI) for node-based image/video workflows and two voice-cloning studios ([Local Voice Studio](https://github.com/JordiCorbilla/local-voice-studio) and [VoiceStudio](https://github.com/debpalash/voicestudio)) — each launched from havoK, all living in the same folder.

---

## <a id="key-features"></a>🌟 Key Features

*   **100% Offline & Private:** Run inferences locally. No internet, telemetry, cloud logging, or API keys required.
*   **Zero-Install Portability:** Entire runtime (Node.js, models, GPU backends) is self-contained. Zero global system environment changes.
*   **Auto-Configured Acceleration:** Auto-detects hardware specs to load CUDA (Nvidia), ROCm (AMD), Vulkan (Intel/AMD/NVIDIA), Metal (macOS), or OpenVINO (Intel NPU) backends.
*   **Integrated Model Manager:** Paste Hugging Face URLs to download weights directly, or drag-and-drop local weights to import them.
*   **Live Performance Monitor:** Track CPU, RAM, GPU, and VRAM utilization in real-time directly inside the web UI.
*   **Local Output Gallery:** Saves generated images side-by-side with prompt parameters and metadata JSON files.
*   **Bilingual Narration:** English and Spanish voices, with PDF/TXT/MD import for audiobooks.
*   **Studio Extras:** ComfyUI (node workflows) and two local voice-cloning studios in their own section, with start/stop, status and short how-to notes on each card. Every screen also shows a one-line description at the top, so new users never have to guess what a section does.

---

## <a id="audiobook-studio"></a>📚 Audiobook Studio

The **Audiobook** screen turns long documents into listenable audio:

*   **Dump anything in:** paste text, or import/drag-drop **PDF**, **TXT**, **MD**, **CSV**, **JSON** and **LOG** files. PDFs are read in the browser, so no model or extra service is involved.
*   **Pick the language:** **English** uses the `af/am/bf/bm` Kokoro voices; **Spanish** uses the `ef/em` voices (`Dora`, `Alex`, `Santa`) with eSpeak NG phonemization.
*   **Built for books:** jobs accept up to **500,000 characters**. The worker narrates sentence-sized chunks and streams the WAV to disk, so memory stays flat even for a full novel.
*   **Real pauses:** sentence pauses are short, paragraph breaks get a longer pause, and headings breathe before the next section.
*   **Everything is local:** output WAV files and metadata land in `app/tts-outputs/`, playable in the built-in player and downloadable from the app.

> [!NOTE]
> Audiobook output is PCM WAV (24 kHz mono). An hour of audio is roughly 170 MB, so long books make large files. Generation speed depends on your CPU: Kokoro runs on CPU through ONNX.

---

## <a id="studio-extras"></a>🧩 Studio Extras

The **Extras** screen bundles three complete local apps in the top-level `extras/` folder. havoK starts and stops them for you; each keeps its own license and runs as its own program.

*   **🎛️ ComfyUI** — node-based image/video workflows (ControlNet, upscaling, inpainting, animation). Start it (GPU or CPU), then use it in the browser at `127.0.0.1:8188`. Its models live in `extras/comfyui/ComfyUI/models/` and are separate from havoK's own Images models.
*   **🎙️ Local Voice Studio** — clone a voice from a short recording: create a profile, upload a clean reference clip, add its exact transcript, then generate speech in that voice (Qwen3-TTS recommended; XTTS v2 fallback). The web page and profiles work out of the box; the multi-GB voice engine is a one-time optional install (see `docs/extras.md`).
*   **🎚️ VoiceStudio** — the full desktop voice studio by debpalash: voice cloning and design, video dubbing, dictation, transcription and audiobooks in 646 languages. **Start** opens the desktop app in its own window.
*   **🔊 ffmpeg** — a bundled static ffmpeg/ffprobe (`extras/ffmpeg/`) so Local Voice Studio can process uploaded clips with no system install.

On a new computer, run `scripts\setup\setup-extras.ps1` once — it installs anything missing (and is safe to re-run). The portable Windows zip already contains all of it. Details: [`docs/extras.md`](docs/extras.md).

---

## <a id="workspace-architecture"></a>⚙️ Workspace & Engine Architecture

To avoid exhausting system RAM or VRAM, text and image engines are mutually exclusive by default. You can switch between workspaces inside the UI:

*   **Image Generation Workspace:** Uses a dedicated `stable-diffusion.cpp` backend node. Model weights are stored in `app/models/`.
*   **Text Chat Workspace:** Uses a portable `llama.cpp` server backend. Model weights (.gguf) are stored in `app/llm-models/`. A small Qwen2.5 Coder starter model can be downloaded directly from the Text Chat panel.
*   **Speech Worker (Whisper):** Runs a localized `whisper-cli` process to convert your vocal input to text.
*   **Audio Output (Kokoro TTS):** Uses `kokoro-js` locally on the server side, in the Voice and Audiobook screens, to read text in natural voices.
*   **Spanish Voices:** Kokoro voice packs (`ef_dora`, `em_alex`, `em_santa`) live in `app/tts-models/voices/` and are loaded by the TTS worker.

---

## <a id="supported-models"></a>Supported Models

The app is designed around single-file local models that can be loaded directly by the bundled backend engines.

### Image generation

| Model type | Supported | Put files in | Notes |
| :--- | :--- | :--- | :--- |
| Stable Diffusion 1.5 checkpoints | Yes | `app/models/` | Best compatibility. Use `.safetensors` or `.ckpt` files. |
| SDXL checkpoints | Yes | `app/models/` | Supported as single-file checkpoints. Requires more RAM/VRAM than SD 1.5. |
| Single-file SD/SDXL GGUF checkpoints | Limited | `app/models/` | Only complete single-file checkpoints are supported. |
| OpenVINO image model folders | Intel NPU only | `app/openvino-models/` | Download from the Model Manager after running the OpenVINO setup. |
| CoreML image models | Apple Silicon only | `app/models/` | Requires macOS on Apple Silicon and the CoreML setup path. |
| Flux, HiDream, Hunyuan, Wan, Qwen Image, Z-Image workflows | No | N/A | These usually require separate diffusion, VAE, and text encoder files and are not one-click checkpoint loads in this app. |
| LoRA, ControlNet, VAE-only, text-encoder-only, or diffusion-only files | No | N/A | Companion files are not loaded as standalone image models. |

Known-good image models available from the Model Manager:

| Name | Filename | Type | Approx. size | Recommended use |
| :--- | :--- | :--- | :--- | :--- |
| Juggernaut XL v9 Lightning | `Juggernaut_RunDiffusionPhoto2_Lightning_4Steps.safetensors` | SDXL | 7.1 GB | High-quality photorealism on mid/high tier machines. |
| DreamShaper XL Lightning | `DreamShaperXL_Lightning.safetensors` | SDXL | 6.9 GB | General SDXL images, fantasy, renders, and illustration. |
| DreamShaper 8 | `DreamShaper_8_pruned.safetensors` | SD 1.5 | 2.1 GB | Faster, lower-memory image generation. |
| CyberRealistic V8 | `CyberRealistic_V8_FP16.safetensors` | SD 1.5 | 2.0 GB | Realistic SD 1.5 images and lower-memory systems. |
| Rev Animated | `rev-animated-v1-2-2.safetensors` | SD 1.5 | 2.0 GB | Stylized/anime SD 1.5 images. |
| LCM DreamShaper OpenVINO | `OpenVINO/LCM_Dreamshaper_v7-fp16-ov` | OpenVINO | 2.7 GB | Intel Core Ultra NPU test model. |

### Text, speech, and TTS

| Workspace | Supported model files | Put files in | Notes |
| :--- | :--- | :--- | :--- |
| Text Chat | `.gguf` llama.cpp models | `app/llm-models/` | Use single-file GGUF chat/instruct models. Vision models may also require a matching `mmproj` file. |
| Speech-to-Text | whisper.cpp `.bin` models | `app/speech-models/` | Use Whisper GGML/whisper.cpp model files. |
| Text-to-Speech | Kokoro `.json` manifests and model assets | `app/tts-models/` / `app/tts-runtime/` | Use the built-in Kokoro setup and Model Manager entries. |
| Spanish voices | Kokoro `.bin` voice style vectors | `app/tts-models/voices/` | `ef_dora`, `em_alex`, `em_santa` ship with the project. |

> [!NOTE]
> Linux release binaries are built for Ubuntu 24.04-era systems and require `glibc 2.38+` plus `GLIBCXX_3.4.32+`. On older Ubuntu/Debian VMs, a model such as CyberRealistic may be valid but the backend can still fail before loading it. Upgrade the VM OS or build the backend from source.

---

## <a id="folder-architecture"></a>📁 Folder Architecture

```
havoK-LLM/
├── windows.bat                # Windows Launcher (browser UI)
├── linux.sh                   # Linux Launcher (Terminal entrypoint)
├── mac.sh                     # macOS Launcher (Terminal entrypoint)
├── LICENSE                    # MIT Open Source License
├── .gitignore                 # Excludes models and output images from version control
├── README.md                  # Detailed system documentation
├── extras/                    # Studio Extras payloads (separate programs, fetched by setup-extras.ps1)
│   ├── comfyui/               #   ComfyUI portable (its own Python + models folders)
│   ├── local-voice-studio/    #   Voice-cloning web app (React + FastAPI)
│   ├── voicestudio/           #   VoiceStudio source clone
│   ├── voicestudio-app/       #   VoiceStudio official Windows build (installed)
│   └── ffmpeg/                #   Static ffmpeg/ffprobe for clip uploads
├── assets/
│   └── branding/logo/         # havoK skull mark and app icon
├── installer/                 # Inno Setup script + portable Linux/macOS packaging
├── scripts/
│   ├── setup/                 # Platform setup and backend installers
│   ├── reset/                 # Clean install & environment repair
│   ├── server/                # UI web server and backend lifecycle manager
│   ├── workers/               # Local worker processes (incl. tts-kokoro-worker)
│   ├── build/                 # Optional source build helpers
│   └── config/                # Runtime configuration catalogs
└── app/
    ├── frontend/              # UI source code (Vite + React)
    ├── models/                # Place image weights here (.safetensors, .gguf, .ckpt)
    ├── llm-models/            # Place text GGUF weights here
    ├── tts-models/            # Kokoro manifests + voices/ Spanish voice packs
    ├── tts-outputs/           # Saved speech clips and audiobooks (WAV + JSON)
    └── outputs/               # Saved images and parameters metadata
```

---

## <a id="getting-started"></a>🚀 Getting Started

Ensure you have a modern web browser installed. Follow the quick guide below for your platform:

### Windows Setup

1. **Launch:** Double-click **`windows.bat`**.
   > [!NOTE]
   > On the first run, the script will automatically download a portable Node.js runtime and configure pre-compiled GPU/CPU backend binaries.
2. **Add Models:** Drop `.safetensors`, `.gguf`, or `.ckpt` weights into `app/models/` (or download them via the **Model Manager** tab in the UI).
3. **Generate:** Open `http://localhost:1420` in your browser, select your model, and write a prompt.

> [!TIP]
> This build ships only with lightweight models (nothing over 3 GB). Larger weights are intentionally left out so the folder stays easy to copy between machines - download them in the app or from Hugging Face when you need them.

### Installing on another computer

Build (or grab) **`installer/dist/havoK-LLM-Setup-<version>.exe`** and run it on the target machine:

- Installs per-user into `%LOCALAPPDATA%\havoK LLM` - **no administrator rights needed**
- Adds Start Menu and (optionally) desktop shortcuts that start the local server and open the web UI in your browser
- Ships **without** models over 1 GB, generated outputs or caches. Open **Models** in the app to download what you need on that machine
- Uninstalls cleanly from Windows Settings → Apps

The installer is built with Inno Setup from `installer/havoK-LLM.iss`. It deliberately leaves the multi-GB Studio Extras payloads out — after installing, run `scripts\setup\setup-extras.ps1` once to fetch them into `extras\` (the **Extras** screen shows exactly what is installed).

### Moving everything to another computer (Windows zip)

Build **`installer/dist/havoK-LLM-<version>-windows.zip`** with `node installer/portable/make-windows-zip.mjs`. Unzip it anywhere, run `windows.bat`, and open the **Extras** screen. The zip contains havoK plus all of `extras/` (ComfyUI's Python, both voice studios, ffmpeg), but — like the installer — no model weights and no generated outputs, so it stays as small as possible: copy or download your models on the new machine (`app/models/`, `extras/comfyui/ComfyUI/models/checkpoints/`, …).

### Linux & macOS (portable package)

There is no native `.exe`-style installer on these platforms. Instead, build a portable package:

```bash
node installer/portable/make-package.mjs
# -> installer/dist/havoK-LLM-<version>-portable.tar.gz
```

- **Linux:** `tar -xzf havoK-LLM-<version>-portable.tar.gz && bash havoK-LLM/install-linux.sh`
  Installs to `~/.local/share/havoK-LLM`, adds a `havok-llm` launcher and an app-menu entry. The first launch runs `linux.sh`, which downloads the portable Node.js runtime and GPU backends.
- **macOS:** extract the archive and double-click **`install-mac.command`**
  Installs to `~/Applications/havoK-LLM` and creates `~/Applications/havoK LLM.command`. The first launch runs `mac.sh`.

> [!IMPORTANT]
> The bundled macOS backend targets **Apple Silicon (Metal)**. Intel Macs can run the server and UI, but the accelerated image/LLM backends are not provided for them.
> The install scripts are plain shell scripts and have not been tested on every distribution; they only copy files and create shortcuts, so they are easy to inspect.

### Linux Setup

1. **Make executable:** Open a terminal in the project folder and make the script executable:
   ```bash
   chmod +x linux.sh
   ```
2. **Launch:** Run **`./linux.sh`**.
   - **NVIDIA GPU Users:** You will be prompted to set up the high-performance **CUDA** backend (downloads prebuilt or automatically compiles from source as a fallback).
   - **AMD Radeon Performance:** Run with **`./linux.sh --max-perf`** to add the ROCm backend (~1.3 GB download).
   - **Intel Core Ultra NPU:** Run with **`./linux.sh --setup-openvino`** to configure Intel NPU support (requires Intel Linux NPU driver).
3. **Add Models:** Drop your weights into `app/models/` or download them via the **Model Manager** tab.
4. **Generate:** Open `http://localhost:1420` in your browser.

### macOS Setup

1. **Make executable:** Open a terminal in the project folder and make the script executable:
   ```bash
   chmod +x mac.sh
   ```
2. **Launch:** Run **`./mac.sh`**.
   > [!IMPORTANT]
   > The prebuilt macOS backend is optimized for **Apple Silicon (M1 or newer)** and uses **Metal** GPU acceleration. *(macOS Intel hardware is completely unsupported)*.
3. **Add Models:** Drop your weights into `app/models/` or download them via the **Model Manager** tab.
4. **Generate:** Open `http://localhost:1420` in your browser.

---

## <a id="hardware-compatibility-acceleration"></a>🖥️ Hardware Compatibility & Acceleration

### Windows

| GPU Vendor | Tech | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Nvidia** | CUDA | ✅ Native | Maps `sd-cuda.exe` with Nvidia SDK 12 optimizations. |
| **AMD Radeon** | Vulkan | ✅ Native | Maps `sd-vulkan.exe` with Vulkan API acceleration. |
| **Intel Arc** | Vulkan | ✅ Native | Maps `sd-vulkan.exe` for Intel hardware. |
| **Integrated / None** | CPU | ⚠️ Fallback | Runs on logical CPU threads (slow). |

### Linux

| GPU Vendor | Primary | Fallback | Notes |
| :--- | :--- | :--- | :--- |
| **NVIDIA** | CUDA / Vulkan | Vulkan / CPU | Auto-detects NVIDIA. Prompt-driven CUDA setup downloads prebuilt or compiles from source. Falls back to Vulkan for GTX. |
| **AMD Radeon** | ROCm | Vulkan | ROCm provides best AMD performance when host ROCm drivers are available. |
| **Intel Arc / integrated** | Vulkan | CPU | Cross-vendor Vulkan support. |
| **Intel Core Ultra NPU** | OpenVINO NPU | CPU | Requires the Intel Linux NPU driver, kernel 6.6+, Python 3, and `./linux.sh --setup-openvino`. |
| **Integrated / None** | CPU | — | Runs on logical CPU threads (slow). |

### macOS

| Hardware | Primary | Fallback | Notes |
| :--- | :--- | :--- | :--- |
| **Apple Silicon (M1 or newer)** | Metal | CPU | Uses the official Darwin arm64 stable-diffusion.cpp backend. |

> [!IMPORTANT]
> **System Requirements & Notes:**
> - **64-bit Windows 10 or Windows 11** is required for the portable Node.js 22 runtime used by the Windows launcher.
> - **glibc 2.38 or newer** is required for the prebuilt Linux backends (Ubuntu 24.04, Fedora 40+, etc.). The setup script will warn you if your glibc is older.
> - **Linux runtime libraries:** The prebuilt backends require `libgomp.so.1`; Vulkan additionally requires `libvulkan.so.1` and a working GPU driver. The setup script checks these before installing a backend and prints the exact distro package command when one is missing.
> - **Linux OpenVINO NPU:** Intel Core Ultra, x86_64 Linux, kernel 6.6+, a working `/dev/accel/accel0` device, Python 3 with `venv`, and the Intel Linux NPU driver are required.

---

## <a id="troubleshooting-faq"></a>🛠️ Troubleshooting & FAQ

<details>
  <summary><strong> Reset Environment: If a build fails or you want to clear dependencies</strong></summary>
  <p>Run <code>scripts/reset/reset.ps1</code> (Windows) or <code>scripts/reset/reset.sh</code> (Linux/macOS). This will clear temporary compilation and package caches to repair your environment. <em>(Note: This preserves your model weights and generated output images).</em></p>
</details>

<details>
  <summary><strong> Spanish narration fails with "voice pack is missing"</strong></summary>
  <p>Spanish voices live in <code>app/tts-models/voices/</code> (<code>ef_dora.bin</code>, <code>em_alex.bin</code>, <code>em_santa.bin</code>). Restore the missing file from a backup or the original project archive, then try again.</p>
</details>

<details>
  <summary><strong> Audiobook generation seems stuck</strong></summary>
  <p>Long books are narrated part by part on the CPU, so a full novel can take a while. The progress bar shows the current part and percentage. Press the stop button to cancel: it stops the worker on the server, not just the browser.</p>
</details>

<details>
  <summary><strong> Linux backends fail to start with <code>GLIBC_2.38 not found</code></strong></summary>
  <p>The prebuilt binaries require glibc 2.38+ (e.g. Ubuntu 24.04). If your distribution uses an older glibc version, you can upgrade your operating system or compile the backend from source (see the <a href="#building-from-source">Building From Source</a> guide below).</p>
</details>

<details>
  <summary><strong> Port Conflicts: Default port address already busy</strong></summary>
  <p>The web user interface runs on port <code>1420</code> by default. The GPU backend manager attempts to bind to port <code>8080</code> first, then automatically detects and falls back to a free system port if <code>8080</code> is already occupied.</p>
</details>

<details>
  <summary><strong> Opening the studio from another device on your network</strong></summary>
  <p>The web interface only accepts connections from the computer it runs on, because it has no login. To reach it from another device on purpose, start it with <code>HAVOK_HOST=0.0.0.0</code> (for example <code>HAVOK_HOST=0.0.0.0 ./linux.sh</code>, or <code>set HAVOK_HOST=0.0.0.0</code> before running <code>windows.bat</code>). Anyone on that network can then use it. The older <code>UAIS_HOST</code> variable still works.</p>
</details>

<details>
  <summary><strong> Linux ROCm not loading for AMD Radeon GPUs</strong></summary>
  <p>Ensure your AMD GPU hardware and host kernel are fully compatible with ROCm 7.13. If ROCm fails to initialize correctly, the application will automatically fall back to Vulkan acceleration.</p>
</details>

<details>
  <summary><strong> Linux uses the integrated GPU instead of the discrete GPU</strong></summary>
  <p>On dual-GPU Linux systems, Vulkan device order can put the integrated Intel GPU at <code>vulkan0</code> and the discrete AMD/NVIDIA GPU at <code>vulkan1</code>. The launcher tries to prefer a discrete Vulkan device when <code>vulkaninfo --summary</code> is available. To force a device manually, start the app with <code>SD_VULKAN_DEVICE=vulkan1 ./linux.sh</code> or use another index such as <code>vulkan0</code>/<code>vulkan2</code>.</p>
</details>

<details>
  <summary><strong> Windows exits with code <code>3221225781</code> (0xC0000135)</strong></summary>
  <p>This code means Windows could not locate a required backend DLL:</p>
  <ul>
    <li><strong>For AMD/Intel Vulkan:</strong> Rerun <code>scripts/setup/setup.ps1</code>. Setup installs the required Microsoft Visual C++ x64 runtime and replaces stale Vulkan binaries with the compatible pinned build. Approve the Windows administrator prompt when it appears.</li>
    <li><strong>For NVIDIA CUDA:</strong> Install or update your NVIDIA graphics driver, then rerun the setup script to restore the CUDA runtime DLLs.</li>
  </ul>
  <p>If setup cannot install the runtime, install Microsoft's official <a href="https://aka.ms/vc14/vc_redist.x64.exe">Visual C++ Redistributable for x64</a> manually, restart Windows, and rerun setup. A custom Vulkan build is not the first fix for this exit code.</p>
</details>

<details>
  <summary><strong> Windows exits with code <code>3221225501</code> (0xC000001D)</strong></summary>
  <p>This is an illegal CPU instruction from an older machine-specific Windows backend build; it is not evidence that the model or RTX GPU is unsupported. Rerun <code>scripts/setup/setup.ps1</code> to replace the CPU/CUDA binaries with runtime-dispatched builds and install the matching CUDA 12.8 runtime. The corrected CUDA package includes Blackwell targets for RTX 50-series GPUs.</p>
</details>

<details>
  <summary><strong> Generation shows "server is not responding or crashed"</strong></summary>
  <p>This indicates that the local backend engine process terminated. Check your launch terminal (where you executed <code>windows.bat</code>, <code>./linux.sh</code>, or <code>./mac.sh</code>) for the exact console error. Common causes include glibc version mismatches, missing Vulkan drivers, or system out-of-memory (OOM) issues.</p>
</details>

---

## <a id="building-from-source"></a>🔨 Building From Source

The setup script (`scripts/setup/setup.sh`) automates building and setting up the CUDA backend from source when selected. If you want to manually build all backends (CPU, Vulkan, and CUDA) at once, you can run the included `scripts/build/build_from_source.sh` script.

For macOS, the included `scripts/build/build_from_source.sh` builds the Metal backend and copies it to `app/backend/mac/sd`.

### Requirements
- `git`, `cmake`, `make` (or `ninja`), and a C++17 compiler (`g++` / `clang++`).
- For **CUDA**: the NVIDIA CUDA toolkit (`nvcc`) must be on your `PATH`.
- For **Vulkan**: the Vulkan SDK / loader, a compatible driver, and `glslc` (Ubuntu/Debian package: `glslc`).
- For **ROCm**: AMD ROCm development libraries.
- For **macOS Metal**: Apple Command Line Tools or Xcode.

### Build commands

```bash
# 1. Clone upstream
git clone https://github.com/leejet/stable-diffusion.cpp.git
cd stable-diffusion.cpp
mkdir build && cd build

# 2. Configure for your backend (pick ONE)
# CPU only
cmake .. -DSD_BUILD_SHARED_LIBS=ON -DCMAKE_BUILD_TYPE=Release

# CUDA
cmake .. -DSD_CUDA=ON -DSD_BUILD_SHARED_LIBS=ON -DCMAKE_BUILD_TYPE=Release

# Vulkan
cmake .. -DSD_VULKAN=ON -DSD_BUILD_SHARED_LIBS=ON -DCMAKE_BUILD_TYPE=Release

# ROCm
cmake .. -DSD_HIPBLAS=ON -DSD_BUILD_SHARED_LIBS=ON -DCMAKE_BUILD_TYPE=Release

# macOS Metal
cmake .. -DSD_METAL=ON -DSD_BUILD_SHARED_LIBS=ON -DCMAKE_BUILD_TYPE=Release

# 3. Build
cmake --build . --config Release -j$(getconf _NPROCESSORS_ONLN 2>/dev/null || sysctl -n hw.ncpu)

# 4. Copy the binaries into this project
cp bin/sd* /path/to/havoK-LLM/app/backend/linux/<backend>/
```

After copying, rename the server binary to match what `scripts/server/serve.cjs` expects:
- Vulkan: `sd` → `sd-vulkan`
- ROCm: `sd` → `sd-rocm`

Then restart the app with `./linux.sh` (Linux) or `./mac.sh` (macOS).

---

## <a id="licensing"></a>📝 Credits & License

**Application by Kevin L.**

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file.

havoK LLM is built on open-source foundations (MIT License), and bundles [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) (MIT License), [llama.cpp](https://github.com/ggml-org/llama.cpp), [whisper.cpp](https://github.com/ggml-org/whisper.cpp), [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and [phonemizer](https://github.com/xenova/phonemizer.js) (eSpeak NG). Model weights are subject to their respective creators' licenses.

The Studio Extras tools are separate programs launched by havoK, each under its own license (kept in their folders): [ComfyUI](https://github.com/comfyanonymous/ComfyUI) (GPL-3.0), [Local Voice Studio](https://github.com/JordiCorbilla/local-voice-studio) (MIT), [VoiceStudio](https://github.com/debpalash/voicestudio) (AGPL-3.0), plus static ffmpeg builds (BtbN). See [`docs/extras.md`](docs/extras.md).
