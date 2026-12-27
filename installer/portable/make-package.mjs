// Builds the portable Linux/macOS package: the app source, the built web UI,
// the voice models and the install scripts, packed as a tar.gz.
// Run from anywhere with: node installer/portable/make-package.mjs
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
const staging = fs.mkdtempSync(path.join(os.tmpdir(), "havok-package-"));
const payload = path.join(staging, payloadName);
fs.mkdirSync(payload, { recursive: true });

const copy = (relative, filter) => {
  const from = path.join(root, relative);
  if (!fs.existsSync(from)) {
    console.warn(`  skip (missing): ${relative}`);
    return;
  }
  fs.cpSync(from, path.join(payload, relative), { recursive: true, filter });
};

const skipFrontend = (source) => !/[\\/](node_modules|\.agents)([\\/]|$)/.test(source) && !source.endsWith(".active_modules_os");

for (const file of ["README.md", "LICENSE", "linux.sh", "mac.sh", "windows.bat"]) copy(file);
copy("assets");
copy("docs");
copy("scripts");
copy("app/dist");
copy("app/frontend", skipFrontend);
copy("app/tts-models");

// Install scripts live at the top of the package.
fs.copyFileSync(path.join(here, "install-linux.sh"), path.join(payload, "install-linux.sh"));
fs.copyFileSync(path.join(here, "install-mac.command"), path.join(payload, "install-mac.command"));

const outDir = path.join(root, "installer", "dist");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `havoK-LLM-${version}-portable.tar.gz`);
fs.rmSync(outFile, { force: true });

const tar = spawnSync("tar", ["-czf", outFile, "-C", staging, payloadName], { stdio: "inherit" });
fs.rmSync(staging, { recursive: true, force: true });
if (tar.status !== 0) {
  console.error("tar failed");
  process.exit(tar.status || 1);
}

const size = fs.statSync(outFile).size;
console.log(`\nBuilt ${outFile} (${(size / 1024 / 1024).toFixed(1)} MB)`);
console.log("Install on Linux:  tar -xzf havoK-LLM portable.tar.gz && bash havoK-LLM/install-linux.sh");
console.log("Install on macOS:  unzip the archive, then double-click install-mac.command");
