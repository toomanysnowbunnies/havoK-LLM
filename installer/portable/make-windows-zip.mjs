// Builds the portable Windows zip: havoK LLM (built UI + portable runtimes
// and backends) plus everything in extras/ (ComfyUI, both voice studios,
// ffmpeg), minus model weights and user data - so the archive stays a
// reasonable size and carries no personal files. Unzip anywhere and run
// windows.bat; models are copied/downloaded per machine (same rule as the
// installer: weights over 1 GB are never bundled).
//
// Run from anywhere with: node installer/portable/make-windows-zip.mjs
// Output: installer/dist/havoK-LLM-<version>-windows.zip
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const iss = fs.readFileSync(path.join(root, "installer", "havoK-LLM.iss"), "utf8");
const version = iss.match(/#define AppVersion "([^"]+)"/)?.[1] || "0.0.0";

const payloadName = "havoK-LLM";
const staging = fs.mkdtempSync(path.join(os.tmpdir(), "havok-winzip-"));
const payload = path.join(staging, payloadName);
fs.mkdirSync(payload, { recursive: true });

const MODEL_FILES = /\.(safetensors|ckpt|gguf|pt|pth|bin)$/i;
// Directories whose contents are user data / caches and never ship.
const SKIP_CONTENTS = [
  "app/outputs",
  "app/chat-history",
  "app/transcriptions",
  "app/tts-outputs",
  "app/cache",
  "app/tts-cache",
  "app/config",
  "extras/local-voice-studio/data",
  "extras/comfyui/ComfyUI/output",
  "extras/comfyui/ComfyUI/user",
];
// node_modules is kept only where the copy must run without an install step.
const KEEP_NODE_MODULES = [
  "app/tts-runtime/node_modules",
  "extras/local-voice-studio/frontend/node_modules",
];

function relOf(source) {
  return path.relative(root, source).split(path.sep).join("/");
}

function shouldSkip(source) {
  const rel = relOf(source);
  if (!rel) return false;
  const parts = rel.split("/");
  if (parts.includes(".git") || parts.includes("__pycache__") || parts.includes(".venv")) return true;
  if (rel.startsWith("installer/dist")) return true;
  if (rel === "INSTALL SEPERATE" || rel.startsWith("INSTALL SEPERATE/")) return true;
  if (rel.startsWith(".github")) return true;

  if (parts[parts.length - 1] === "node_modules") {
    return !KEEP_NODE_MODULES.includes(rel);
  }
  if (parts.includes("node_modules") && !KEEP_NODE_MODULES.some((keep) => rel.startsWith(keep))) return true;

  // Model weights never ship (download/copy per machine). Empty dirs remain.
  if (/^(app\/(models|llm-models|speech-models)\/|extras\/comfyui\/ComfyUI\/models\/)/.test(rel) && MODEL_FILES.test(rel)) return true;

  for (const dir of SKIP_CONTENTS) {
    if (rel.startsWith(dir + "/")) return true;
  }

  // The VoiceStudio installer .exe duplicates the installed app next to it.
  if (/^extras\/voicestudio-app\/VoiceStudio-[^/]+\.exe$/.test(rel)) return true;
  // Setup download archives under app/tools.
  if (/^app\/tools\/.*\.(zip|tar\.gz|tar\.xz|7z)$/.test(rel)) return true;
  return false;
}

console.log(`Staging ${payloadName} ${version} (Windows portable zip)…`);
for (const entry of fs.readdirSync(root)) {
  if ([".git", "installer"].includes(entry)) continue;
  const from = path.join(root, entry);
  fs.cpSync(from, path.join(payload, entry), {
    recursive: true,
    filter: (source) => !shouldSkip(source),
  });
}
// Top-level files the launcher/docs need (installer/ itself is excluded above
// only as a payload dir; the .iss is small and useful to keep the set complete).
for (const file of ["installer/havoK-LLM.iss"]) {
  const target = path.join(payload, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, file), target);
}
// The Linux/macOS portable builder artefacts are not needed here, but the
// zip builders themselves are tiny and make the package self-describing.
for (const file of ["installer/portable/make-windows-zip.mjs", "installer/portable/make-package.mjs"]) {
  const target = path.join(payload, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, file), target);
}

const outDir = path.join(root, "installer", "dist");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `havoK-LLM-${version}-windows.zip`);
fs.rmSync(outFile, { force: true });

console.log("Compressing (this takes a few minutes for the ComfyUI + VoiceStudio payloads)…");
const tar = spawnSync("tar", ["-a", "-cf", outFile, "-C", staging, payloadName], { stdio: "inherit" });
fs.rmSync(staging, { recursive: true, force: true });
if (tar.status !== 0) {
  console.error("tar failed");
  process.exit(tar.status || 1);
}

const size = fs.statSync(outFile).size;
console.log(`\nBuilt ${outFile} (${(size / 1024 / 1024).toFixed(0)} MB)`);
console.log("On the new computer: unzip, run windows.bat, open Extras, and copy/download models into app/models/ and extras/comfyui/ComfyUI/models/checkpoints/.");
