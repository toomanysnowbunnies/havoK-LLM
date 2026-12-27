// extras.cjs — manager for the optional bundled tools in extras/.
//
// Three independent local programs live side-by-side with havoK LLM and are
// launched as their own processes (never merged into the havoK codebase, so
// each keeps its own license):
//   comfyui            extras/comfyui/                 (GPL-3.0, node image/video workflows)
//   local-voice-studio extras/local-voice-studio/      (MIT, profile voice cloning)
//   voicestudio        extras/voicestudio/ (source) + extras/voicestudio-app/ (official build, AGPL-3.0)
//
// The web UI polls GET /api/extras/status and calls start/stop here.

const fs = require("fs");
const path = require("path");
const { spawn, execSync } = require("child_process");

const ROOT = path.join(__dirname, "..", "..");
const EXTRAS_DIR = path.join(ROOT, "extras");
const COMFY_DIR = path.join(EXTRAS_DIR, "comfyui");
const LVS_DIR = path.join(EXTRAS_DIR, "local-voice-studio");
const VS_SRC_DIR = path.join(EXTRAS_DIR, "voicestudio");
const VS_APP_DIR = path.join(EXTRAS_DIR, "voicestudio-app");

const COMFY_PORT = 8188;
const LVS_BACKEND_PORT = 8010;
const LVS_FRONTEND_PORT = 5173;

const MODEL_EXTS = /\.(safetensors|ckpt|pt|pth|bin|gguf)$/i;

// toolId -> { procs: Set<ChildProcess>, log: string[], error: string, startedAt: number|null }
const state = new Map();

function toolState(id) {
  if (!state.has(id)) state.set(id, { procs: new Set(), log: [], error: "", startedAt: null });
  return state.get(id);
}

function pushLog(id, chunk) {
  const s = toolState(id);
  for (const line of String(chunk).split(/\r?\n/)) {
    if (line.trim()) s.log.push(line.slice(0, 300));
  }
  if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
}

function spawnTracked(id, command, args, options) {
  const child = spawn(command, args, { windowsHide: true, ...options });
  const s = toolState(id);
  s.procs.add(child);
  s.startedAt = s.startedAt || Date.now();
  child.stdout.on("data", (d) => pushLog(id, d));
  child.stderr.on("data", (d) => pushLog(id, d));
  child.on("error", (err) => {
    s.error = `${path.basename(command)} could not start: ${err.message}`;
    pushLog(id, s.error);
  });
  child.on("exit", (code, signal) => {
    s.procs.delete(child);
    if (s.procs.size === 0) s.startedAt = null;
    pushLog(id, `[${path.basename(command)} exited${code != null ? ` code ${code}` : ""}${signal ? ` (${signal})` : ""}]`);
  });
  return child;
}

function isAlive(id) {
  const s = toolState(id);
  return [...s.procs].some((p) => p.exitCode === null && !p.killed);
}

function killTool(id) {
  const s = toolState(id);
  for (const child of [...s.procs]) {
    try {
      if (process.platform === "win32" && child.pid) {
        execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: "ignore" });
      } else {
        child.kill("SIGTERM");
      }
    } catch (_) {
      try { child.kill("SIGKILL"); } catch (_) {}
    }
  }
  s.procs.clear();
  s.startedAt = null;
}

function listModelFiles(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && MODEL_EXTS.test(e.name))
      .map((e) => e.name);
  } catch (_) {
    return [];
  }
}

let nvidiaProbe = null;
function hasNvidia() {
  // The UI polls status every few seconds; probe once and cache.
  if (nvidiaProbe !== null) return nvidiaProbe;
  try {
    execSync("nvidia-smi", { stdio: "ignore", timeout: 5000 });
    nvidiaProbe = true;
  } catch (_) {
    nvidiaProbe = false;
  }
  return nvidiaProbe;
}

// Locate the installed VoiceStudio desktop build (official release installer
// extracted under extras/voicestudio-app). Returns the exe path or "".
function findVoiceStudioExe() {
  const candidates = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isFile() && /^voicestudio\.exe$/i.test(e.name)) candidates.push(full);
      else if (e.isDirectory()) walk(full, depth + 1);
    }
  };
  walk(VS_APP_DIR, 0);
  candidates.sort((a, b) => a.length - b.length);
  return candidates[0] || "";
}

function comfyPython() {
  const win = path.join(COMFY_DIR, "python_embeded", "python.exe");
  if (fs.existsSync(win)) return win;
  return path.join(COMFY_DIR, "python_embeded", "bin", "python3") || "";
}

function comfyStatus() {
  const mainPy = path.join(COMFY_DIR, "ComfyUI", "main.py");
  const python = comfyPython();
  const installed = fs.existsSync(mainPy);
  const checkpointsDir = path.join(COMFY_DIR, "ComfyUI", "models", "checkpoints");
  const checkpoints = listModelFiles(checkpointsDir);
  const s = toolState("comfyui");
  return {
    id: "comfyui",
    name: "ComfyUI",
    tagline: "Node-based image & video workflows",
    description: "Build custom generation pipelines node by node — great for ControlNet, upscaling, inpainting and animation. Runs here from the bundled portable copy.",
    installed,
    runnable: installed && fs.existsSync(python),
    running: isAlive("comfyui"),
    pid: [...s.procs][0]?.pid || null,
    port: COMFY_PORT,
    url: `http://127.0.0.1:${COMFY_PORT}`,
    startedAt: s.startedAt,
    error: s.error,
    logTail: s.log.slice(-15),
    setupHint: installed
      ? ""
      : "ComfyUI is not in extras/comfyui/. Copy the ComfyUI_windows_portable folder contents there, then press Refresh.",
    details: {
      path: COMFY_DIR,
      pythonReady: fs.existsSync(python),
      hasGpu: hasNvidia(),
      checkpointCount: checkpoints.length,
      checkpoints: checkpoints.slice(0, 8),
    },
  };
}

function lvsStatus() {
  const backendDir = path.join(LVS_DIR, "backend");
  const installed = fs.existsSync(path.join(backendDir, "app", "main.py"));
  const libsDir = path.join(LVS_DIR, ".havok-libs");
  const backendReady = fs.existsSync(path.join(libsDir, "fastapi")) || fs.existsSync(path.join(LVS_DIR, ".venv", "Scripts", "python.exe"));
  const viteJs = path.join(LVS_DIR, "frontend", "node_modules", "vite", "bin", "vite.js");
  const frontendReady = fs.existsSync(viteJs);
  const python = comfyPython();
  const s = toolState("local-voice-studio");
  return {
    id: "local-voice-studio",
    name: "Local Voice Studio",
    tagline: "Clone a voice from a short recording",
    description: "Create a voice profile from a clean reference clip, add its exact transcript, then type any text to hear it spoken in that voice (Qwen3-TTS or XTTS v2).",
    installed,
    runnable: installed && backendReady && frontendReady && fs.existsSync(python),
    running: isAlive("local-voice-studio"),
    pid: [...s.procs][0]?.pid || null,
    port: LVS_FRONTEND_PORT,
    url: `http://127.0.0.1:${LVS_FRONTEND_PORT}`,
    startedAt: s.startedAt,
    error: s.error,
    logTail: s.log.slice(-15),
    setupHint: !installed
      ? "Source is not in extras/local-voice-studio/. Run scripts/setup/setup-extras.ps1 once, then Refresh."
      : !backendReady || !frontendReady
        ? "One-time setup needed: run scripts/setup/setup-extras.ps1 in the havoK folder, then Refresh. (Installing the Qwen3/XTTS voice engines is optional and downloads several GB.)"
        : "",
    details: {
      path: LVS_DIR,
      backendReady,
      frontendReady,
      backendPort: LVS_BACKEND_PORT,
      pythonReady: fs.existsSync(python),
    },
  };
}

function voiceStudioStatus() {
  const exe = findVoiceStudioExe();
  const sourceOnly = fs.existsSync(path.join(VS_SRC_DIR, "package.json"));
  const s = toolState("voicestudio");
  return {
    id: "voicestudio",
    name: "VoiceStudio",
    tagline: "Full local voice studio — clone, design, dub",
    description: "The complete open-source voice studio: voice cloning and design, video dubbing, dictation, transcription and audiobooks in 646 languages. Opens as its own desktop app.",
    installed: Boolean(exe) || sourceOnly,
    runnable: Boolean(exe),
    running: isAlive("voicestudio"),
    pid: [...s.procs][0]?.pid || null,
    port: null,
    url: "",
    startedAt: s.startedAt,
    error: s.error,
    logTail: s.log.slice(-15),
    setupHint: exe
      ? ""
      : "The desktop build is not installed yet. Run scripts/setup/setup-extras.ps1 once — it downloads the official VoiceStudio Windows build into extras/voicestudio-app/.",
    details: {
      path: VS_APP_DIR,
      exePath: exe,
      sourcePresent: sourceOnly,
    },
  };
}

function getExtrasStatus() {
  return {
    ok: true,
    tools: [comfyStatus(), lvsStatus(), voiceStudioStatus()],
  };
}

function startComfyui(options = {}) {
  const st = comfyStatus();
  if (!st.installed) throw new Error(st.setupHint);
  if (!st.details.pythonReady) throw new Error("ComfyUI's embedded Python was not found (python_embeded/python.exe).");
  if (isAlive("comfyui")) return st;
  toolState("comfyui").error = "";
  const useCpu = options.mode === "cpu" || !hasNvidia();
  const args = ["-s", path.join(COMFY_DIR, "ComfyUI", "main.py"), "--listen", "127.0.0.1", "--port", String(COMFY_PORT)];
  if (useCpu) args.push("--cpu");
  spawnTracked("comfyui", comfyPython(), args, { cwd: COMFY_DIR });
  pushLog("comfyui", `Starting ComfyUI (${useCpu ? "CPU" : "GPU"}) on port ${COMFY_PORT}…`);
  return comfyStatus();
}

function startLocalVoiceStudio() {
  const st = lvsStatus();
  if (!st.installed) throw new Error(st.setupHint);
  if (!st.details.backendReady) throw new Error("Local Voice Studio backend libraries are not installed yet. Run scripts/setup/setup-extras.ps1 once.");
  if (!st.details.frontendReady) throw new Error("Local Voice Studio frontend (node_modules) is not installed yet. Run scripts/setup/setup-extras.ps1 once.");
  if (isAlive("local-voice-studio")) return st;
  toolState("local-voice-studio").error = "";

  const python = comfyPython();
  const libsDir = path.join(LVS_DIR, ".havok-libs");
  const backendDir = path.join(LVS_DIR, "backend");
  const dataDir = path.join(LVS_DIR, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const venvPython = path.join(LVS_DIR, ".venv", "Scripts", "python.exe");
  const usePython = fs.existsSync(venvPython) ? venvPython : python;
  const env = {
    ...process.env,
    PYTHONPATH: fs.existsSync(libsDir) ? `${libsDir}${path.delimiter}${backendDir}` : backendDir,
    LVS_TTS_ENGINE: process.env.LVS_TTS_ENGINE || "qwen3",
    LVS_DATA_DIR: dataDir,
    LVS_DATABASE_PATH: path.join(dataDir, "app.db"),
    LVS_PROFILES_DIR: path.join(dataDir, "profiles"),
    LVS_GENERATED_DIR: path.join(dataDir, "generated"),
    LVS_CACHE_DIR: path.join(dataDir, "cache"),
    LVS_CORS_ORIGIN: `http://127.0.0.1:${LVS_FRONTEND_PORT}`,
    VITE_API_TARGET: `http://127.0.0.1:${LVS_BACKEND_PORT}`,
  };
  // Bundled static ffmpeg/ffprobe (extras/ffmpeg) so clip uploads work without
  // a system-wide ffmpeg install.
  const ffmpegExe = path.join(EXTRAS_DIR, "ffmpeg", "ffmpeg.exe");
  if (fs.existsSync(ffmpegExe)) {
    env.LVS_FFMPEG_BIN = ffmpegExe;
    env.LVS_FFPROBE_BIN = path.join(EXTRAS_DIR, "ffmpeg", "ffprobe.exe");
  }
  // The embedded Python ignores PYTHONPATH, so extras.cjs launches the
  // havok-specific runner that puts .havok-libs + backend/ on sys.path itself.
  spawnTracked("local-voice-studio", usePython,
    [path.join(LVS_DIR, "run-backend-havok.py")],
    { cwd: backendDir, env: { ...env, HAVOK_LVS_PORT: String(LVS_BACKEND_PORT) } });

  const nodeExe = path.join(ROOT, "app", "tools", "node-win", "node.exe");
  const node = fs.existsSync(nodeExe) ? nodeExe : process.execPath;
  const viteJs = path.join(LVS_DIR, "frontend", "node_modules", "vite", "bin", "vite.js");
  spawnTracked("local-voice-studio", node,
    [viteJs, "--port", String(LVS_FRONTEND_PORT), "--host", "127.0.0.1"],
    { cwd: path.join(LVS_DIR, "frontend"), env });

  pushLog("local-voice-studio", `Starting Local Voice Studio (API ${LVS_BACKEND_PORT}, web ${LVS_FRONTEND_PORT})…`);
  return lvsStatus();
}

function startVoiceStudio() {
  const st = voiceStudioStatus();
  if (!st.runnable) throw new Error(st.setupHint);
  if (isAlive("voicestudio")) return st;
  toolState("voicestudio").error = "";
  spawnTracked("voicestudio", st.details.exePath, [], { cwd: path.dirname(st.details.exePath), detached: false });
  pushLog("voicestudio", "Launching the VoiceStudio desktop app…");
  return voiceStudioStatus();
}

function startTool(id, options) {
  if (id === "comfyui") return startComfyui(options);
  if (id === "local-voice-studio") return startLocalVoiceStudio();
  if (id === "voicestudio") return startVoiceStudio();
  throw new Error(`Unknown tool: ${id}`);
}

function stopTool(id) {
  if (!["comfyui", "local-voice-studio", "voicestudio"].includes(id)) throw new Error(`Unknown tool: ${id}`);
  killTool(id);
  return getExtrasStatus().tools.find((t) => t.id === id);
}

function stopAllTools() {
  for (const id of ["comfyui", "local-voice-studio", "voicestudio"]) killTool(id);
}

module.exports = { getExtrasStatus, startTool, stopTool, stopAllTools };
