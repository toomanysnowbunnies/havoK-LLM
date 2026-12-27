import React, { useCallback, useEffect, useState } from "react";
import {
  AudioLines,
  Check,
  ExternalLink,
  LoaderCircle,
  MonitorPlay,
  Play,
  RefreshCw,
  Square,
  Workflow,
} from "lucide-react";
import { getExtrasStatus, startExtraTool, stopExtraTool } from "../services/api";
import "../styles/extras.css";

const TOOL_ICONS = {
  comfyui: Workflow,
  "local-voice-studio": AudioLines,
  voicestudio: MonitorPlay,
};

// Short, plain-English "how to use" steps for new users, per tool.
const HOW_TO = {
  comfyui: [
    "Press Start, wait about 30 seconds, then Open ComfyUI.",
    "Drag in a workflow (or use the default one) and pick a checkpoint model.",
    "Models live in extras/comfyui/ComfyUI/models/checkpoints/ — drop new .safetensors files there.",
  ],
  "local-voice-studio": [
    "Create a voice profile, then upload or record one clean reference clip.",
    "Mark that clip as Primary and paste the exact words spoken in it as the Reference transcript.",
    "Open Generate, type your text, and press Generate audio.",
  ],
  voicestudio: [
    "Press Start — the VoiceStudio desktop app opens in its own window.",
    "First launch only: accept the one-time model download it offers.",
    "Clone a voice, design one from a description, dub video, or narrate a book — all inside that app.",
  ],
};

function statusPill(tool) {
  if (tool.running) return { label: "Running", className: "is-running" };
  if (!tool.installed) return { label: "Not installed", className: "is-missing" };
  if (!tool.runnable) return { label: "Setup needed", className: "is-setup" };
  return { label: "Ready to start", className: "is-ready" };
}

function detailLines(tool) {
  const d = tool.details || {};
  const lines = [];
  if (tool.id === "comfyui") {
    lines.push(d.hasGpu ? "Graphics card (GPU) detected — GPU start is fastest." : "No NVIDIA graphics card detected — CPU start will be used.");
    lines.push(
      d.checkpointCount > 0
        ? `${d.checkpointCount} checkpoint model${d.checkpointCount === 1 ? "" : "s"} found${d.checkpoints?.length ? `: ${d.checkpoints.join(", ")}` : ""}.`
        : "No checkpoint models found yet — add .safetensors files to the checkpoints folder (see below).",
    );
  }
  if (tool.id === "local-voice-studio") {
    lines.push(`Backend libraries: ${d.backendReady ? "installed" : "missing"} · Web page: ${d.frontendReady ? "installed" : "missing"} · Shared Python: ${d.pythonReady ? "found" : "missing"}.`);
    lines.push("Voice engines (Qwen3-TTS / XTTS) are an optional extra download — the page, profiles and recordings work without them.");
  }
  if (tool.id === "voicestudio") {
    lines.push(d.exePath ? `Desktop build found: ${d.exePath.split(/[\\/]/).pop()}` : "Desktop build not installed yet.");
    if (d.sourcePresent) lines.push("Full source code is also kept in extras/voicestudio/ for rebuilding.");
  }
  return lines;
}

export default function ExtrasStudio({ showAlert }) {
  const [tools, setTools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyTool, setBusyTool] = useState("");

  const refresh = useCallback(async () => {
    try {
      const data = await getExtrasStatus();
      setTools(data.tools || []);
      setError("");
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 3000);
    return () => clearInterval(timer);
  }, [refresh]);

  const act = async (tool, action, options = {}) => {
    setBusyTool(tool.id);
    try {
      if (action === "start") await startExtraTool(tool.id, options);
      else await stopExtraTool(tool.id);
      await refresh();
    } catch (err) {
      if (showAlert) {
        showAlert({ title: "Could not start tool", message: err.message || String(err), danger: true });
      } else {
        setError(err.message || String(err));
      }
      await refresh();
    } finally {
      setBusyTool("");
    }
  };

  return (
    <div className="extras-page">
      <header className="extras-header">
        <div>
          <h2>Studio Extras</h2>
          <p>
            Three extra local tools, bundled in the <code>extras/</code> folder and launched from here.
            Each one is a complete app of its own — havoK just starts and stops them for you.
          </p>
        </div>
        <button type="button" className="m3-btn m3-btn-outlined" onClick={refresh} disabled={loading}>
          <RefreshCw size={16} aria-hidden="true" /> Refresh status
        </button>
      </header>

      {error && <p className="extras-error" role="alert">{error}</p>}
      {loading && tools.length === 0 && (
        <p className="extras-loading"><LoaderCircle size={18} className="voice-spin" aria-hidden="true" /> Checking which tools are installed…</p>
      )}

      <div className="extras-grid">
        {tools.map((tool) => {
          const Icon = TOOL_ICONS[tool.id] || MonitorPlay;
          const pill = statusPill(tool);
          const busy = busyTool === tool.id;
          return (
            <article key={tool.id} className="extras-card">
              <div className="extras-card-head">
                <span className="extras-icon" aria-hidden="true"><Icon size={22} /></span>
                <div>
                  <h3>{tool.name}</h3>
                  <p className="extras-tagline">{tool.tagline}</p>
                </div>
                <span className={`extras-pill ${pill.className}`}>{pill.label}</span>
              </div>

              <p className="extras-desc">{tool.description}</p>

              <ol className="extras-steps">
                {(HOW_TO[tool.id] || []).map((step) => <li key={step}>{step}</li>)}
              </ol>

              <ul className="extras-details">
                {detailLines(tool).map((line) => <li key={line}>{line}</li>)}
              </ul>

              {!tool.installed && tool.setupHint && <p className="extras-hint">{tool.setupHint}</p>}
              {tool.installed && !tool.runnable && tool.setupHint && <p className="extras-hint">{tool.setupHint}</p>}
              {tool.error && <p className="extras-hint extras-hint-error">{tool.error}</p>}

              <div className="extras-actions">
                {!tool.running && tool.id === "comfyui" && (
                  <>
                    <button type="button" className="m3-btn m3-btn-filled" disabled={!tool.runnable || busy} onClick={() => act(tool, "start", { mode: "gpu" })}>
                      {busy ? <LoaderCircle size={16} className="voice-spin" aria-hidden="true" /> : <Play size={16} aria-hidden="true" />} Start (GPU)
                    </button>
                    <button type="button" className="m3-btn m3-btn-outlined" disabled={!tool.runnable || busy} onClick={() => act(tool, "start", { mode: "cpu" })}>
                      Start (CPU)
                    </button>
                  </>
                )}
                {!tool.running && tool.id !== "comfyui" && (
                  <button type="button" className="m3-btn m3-btn-filled" disabled={!tool.runnable || busy} onClick={() => act(tool, "start")}>
                    {busy ? <LoaderCircle size={16} className="voice-spin" aria-hidden="true" /> : <Play size={16} aria-hidden="true" />} Start
                  </button>
                )}
                {tool.running && tool.url && (
                  <a className="m3-btn m3-btn-filled" href={tool.url} target="_blank" rel="noreferrer">
                    <ExternalLink size={16} aria-hidden="true" /> Open {tool.id === "comfyui" ? "ComfyUI" : "Local Voice Studio"}
                  </a>
                )}
                {tool.running && (
                  <button type="button" className="m3-btn m3-btn-outlined" disabled={busy} onClick={() => act(tool, "stop")}>
                    <Square size={15} aria-hidden="true" /> Stop
                  </button>
                )}
                {tool.running && tool.startedAt && (
                  <span className="extras-running-note"><Check size={14} aria-hidden="true" /> Running since {new Date(tool.startedAt).toLocaleTimeString()}</span>
                )}
              </div>

              {tool.logTail?.length > 0 && (
                <details className="extras-log">
                  <summary>Startup log</summary>
                  <pre>{tool.logTail.join("\n")}</pre>
                </details>
              )}
            </article>
          );
        })}
      </div>

      <footer className="extras-footer">
        <p>
          Licenses: ComfyUI (GPL-3.0), Local Voice Studio (MIT) and VoiceStudio (AGPL-3.0) each keep their own
          license file in their folder — they are separate programs launched by havoK, not merged into it.
          Application by Kevin L.
        </p>
      </footer>
    </div>
  );
}
