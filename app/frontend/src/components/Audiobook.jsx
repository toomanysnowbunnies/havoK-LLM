import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Download,
  Gauge,
  LoaderCircle,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  cancelTts,
  getTtsStatus,
  listTtsModels,
  speakAudiobook,
} from "../services/api";
import "../styles/voice.css";
import "../styles/book.css";

const MAX_BOOK_CHARS = 500000;

const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "es", label: "Spanish" },
];

const FALLBACK_VOICES = [
  { id: "af_heart", name: "Heart", language: "en-us", gender: "Female" },
  { id: "af_bella", name: "Bella", language: "en-us", gender: "Female" },
  { id: "am_michael", name: "Michael", language: "en-us", gender: "Male" },
  { id: "bf_emma", name: "Emma", language: "en-gb", gender: "Female" },
  { id: "bm_george", name: "George", language: "en-gb", gender: "Male" },
  { id: "ef_dora", name: "Dora", language: "es", gender: "Female" },
  { id: "em_alex", name: "Alex", language: "es", gender: "Male" },
  { id: "em_santa", name: "Santa", language: "es", gender: "Male" },
];

const SETTINGS_KEY = "bookSettings";

// Character presets: a base voice plus speed and pitch shaping. They are impressions,
// not clones - pitch is applied by speaking slower/faster in Kokoro and resampling.
const VOICE_PRESETS = [
  { id: "natural", label: "Natural", speed: 1, pitch: 1, voice: null },
  { id: "morgan", label: "Deep narrator (Morgan Freeman-ish)", speed: 0.9, pitch: 0.86, voice: { en: "am_onyx", es: "em_alex" } },
  { id: "spongebob", label: "SpongeBob-ish", speed: 1.18, pitch: 1.42, voice: { en: "am_puck", es: "em_santa" } },
  { id: "patrick", label: "Patrick Star-ish", speed: 0.85, pitch: 0.9, voice: { en: "am_echo", es: "em_santa" } },
];

function readBookSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return {
      language: saved.language === "es" ? "es" : "en",
      speed: Math.min(2, Math.max(0.5, Number(saved.speed) || 1)),
      preset: VOICE_PRESETS.some((preset) => preset.id === saved.preset) ? saved.preset : "natural",
      voiceByLanguage: {
        en: saved.voiceByLanguage?.en || "af_heart",
        es: saved.voiceByLanguage?.es || "ef_dora",
      },
    };
  } catch (_) {
    return { language: "en", speed: 1, preset: "natural", voiceByLanguage: { en: "af_heart", es: "ef_dora" } };
  }
}

function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

function formatDuration(ms) {
  const total = Math.round(Number(ms) / 1000);
  if (!Number.isFinite(total) || total <= 0) return "";
  return formatClock(total);
}

const clipId = (clip) => clip && (clip.filename || clip.metadata || clip.audioFile || clip.url);

const voiceLanguage = (voice) => (voice?.language === "es" ? "es" : "en");

// Rough listening time: Kokoro speaks about 150 words a minute at 1x.
function estimateSeconds(text, speed) {
  const words = (String(text).match(/\S+/g) || []).length;
  return Math.round((words / 150) * 60 / (Number(speed) || 1));
}

function downloadUrl(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// Same in-browser extraction the chat uses, minus the page markers: nobody wants
// "[Page 12]" read aloud in an audiobook.
async function extractPdfText(file) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const text = textContent.items.map((item) => (item.str || "") + (item.hasEOL ? "\n" : " ")).join("").trim();
    if (text) pages.push(text);
  }
  await pdf.destroy();
  return pages.join("\n\n");
}

async function readImportedFile(file) {
  const name = String(file?.name || "");
  if (/\.pdf$/i.test(name) || file.type === "application/pdf") {
    return extractPdfText(file);
  }
  if (/\.(txt|md|markdown|text|csv|json|log)$/i.test(name) || file.type.startsWith("text/")) {
    return file.text();
  }
  throw new Error("Unsupported file. Drop a PDF, TXT or MD file, or paste the text.");
}

export default function Audiobook({
  showAlert,
  outputs,
  onOutputsChanged,
  onDeleteOutput,
  ttsSettings,
}) {
  const [status, setStatus] = useState({ ready: false, runtimeInstalled: false, voices: [] });
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [savedSettings, setSavedSettings] = useState(readBookSettings);
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(null);
  const [sessionClips, setSessionClips] = useState([]);
  const [deletedIds, setDeletedIds] = useState(() => new Set());
  const [loadedId, setLoadedId] = useState(null);
  const [playingId, setPlayingId] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);

  const audioRef = useRef(null);
  const loadedIdRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  const language = savedSettings.language;
  const speed = savedSettings.speed;
  const voices = status.voices?.length ? status.voices : FALLBACK_VOICES;
  const languageVoices = useMemo(
    () => voices.filter((voice) => voiceLanguage(voice) === language),
    [voices, language],
  );
  const selectedVoice = languageVoices.some((voice) => voice.id === savedSettings.voiceByLanguage[language])
    ? savedSettings.voiceByLanguage[language]
    : languageVoices.find((voice) => voice.recommended)?.id || languageVoices[0]?.id || "";

  const updateSettings = (patch) => {
    setSavedSettings((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch (_) {}
      return next;
    });
  };

  const pickVoice = (voiceId) => {
    updateSettings({ voiceByLanguage: { ...savedSettings.voiceByLanguage, [language]: voiceId } });
  };

  const activePreset = VOICE_PRESETS.find((preset) => preset.id === savedSettings.preset) || VOICE_PRESETS[0];
  const pitch = activePreset.pitch;

  const applyPreset = (presetId) => {
    const preset = VOICE_PRESETS.find((item) => item.id === presetId) || VOICE_PRESETS[0];
    updateSettings({
      preset: preset.id,
      speed: preset.speed,
      ...(preset.voice
        ? { voiceByLanguage: { ...savedSettings.voiceByLanguage, [language]: preset.voice[language] } }
        : {}),
    });
  };

  const refresh = useCallback(async () => {
    const [nextStatus, nextModels] = await Promise.all([getTtsStatus(), listTtsModels()]);
    setStatus(nextStatus);
    setModels(nextModels);
    setSelectedModel((current) => {
      const installed = nextModels.filter((model) => model.installed);
      if (current && installed.some((model) => model.filename === current || model.id === current)) return current;
      const preferred = ttsSettings?.model;
      if (preferred && installed.some((model) => model.filename === preferred)) return preferred;
      return installed.find((model) => model.recommended)?.filename || installed[0]?.filename || "";
    });
  }, [ttsSettings?.model]);

  useEffect(() => {
    refresh().catch((err) => showAlert?.({ title: "Couldn't read voice status", message: err.message || String(err), danger: true }));
  }, [refresh, showAlert]);

  const installedModels = useMemo(() => models.filter((model) => model.installed), [models]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const importFiles = async (fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const content = (await readImportedFile(file)).trim();
      if (!content) throw new Error("No text was found in that file.");
      setText((prev) => (prev.trim() ? `${prev.replace(/\s+$/, "")}\n\n${content}` : content));
      setTitle((prev) => prev || String(file.name || "").replace(/\.[^.]+$/, ""));
      textareaRef.current?.focus();
    } catch (err) {
      showAlert?.({ title: "Couldn't import that file", message: err.message || String(err), danger: true });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Poll the server while a book is being narrated so the bar reflects real parts.
  useEffect(() => {
    if (!generating) {
      setProgress(null);
      return undefined;
    }
    setProgress({ phase: "Starting", done: 0, total: 0 });
    let cancelled = false;
    const poll = async () => {
      const next = await getTtsStatus().catch(() => null);
      const generation = next?.generation;
      if (cancelled || !generation?.active) return;
      setProgress({
        phase: generation.phase,
        done: Number(generation.done) || 0,
        total: Number(generation.total) || 0,
        percent: Number(generation.progress) >= 0 ? Number(generation.progress) : null,
      });
    };
    poll();
    const timer = setInterval(poll, 700);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [generating]);

  const handleGenerate = async () => {
    if (generating) return;
    const cleaned = text.trim();
    if (!cleaned) {
      showAlert?.({ title: "Nothing to read", message: "Paste or import some text first." });
      return;
    }
    if (!installedModels.length || !selectedModel) {
      showAlert?.({ title: "No voice model", message: "Download a Kokoro TTS model in Models first.", danger: true });
      return;
    }
    setGenerating(true);
    try {
      const output = await speakAudiobook(cleaned, {
        title: title.trim(),
        language,
        voice: selectedVoice,
        speed,
        pitch,
        model: selectedModel,
      });
      setSessionClips((prev) => [output, ...prev]);
      await onOutputsChanged?.();
      playClip(output, { restart: true });
    } catch (err) {
      const message = err.message || String(err);
      if (!/cancelled/i.test(message)) {
        showAlert?.({ title: "Couldn't narrate that book", message, danger: true });
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleCancel = async () => {
    try {
      await cancelTts();
    } catch (_) {}
    setGenerating(false);
  };

  const playClip = (clip, { restart = false } = {}) => {
    const audio = audioRef.current;
    const id = clipId(clip);
    if (!audio || !clip?.url) return;
    if (loadedIdRef.current !== id) {
      audio.pause();
      audio.src = clip.url;
      loadedIdRef.current = id;
      setLoadedId(id);
      setCurrentTime(0);
      setMediaDuration(0);
    } else if (restart || audio.ended) {
      audio.currentTime = 0;
    }
    audio.play().catch((err) => {
      setPlayingId(null);
      if (err.name !== "AbortError") {
        showAlert?.({ title: "Couldn't play the audio", message: err.message || String(err), danger: true });
      }
    });
  };

  const togglePlay = (clip) => {
    if (playingId === clipId(clip)) {
      audioRef.current?.pause();
      return;
    }
    playClip(clip);
  };

  const seekTo = (seconds) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(audio.duration, Math.max(0, seconds));
    setCurrentTime(audio.currentTime);
  };

  const closePlayer = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    loadedIdRef.current = null;
    setLoadedId(null);
    setPlayingId(null);
    setCurrentTime(0);
    setMediaDuration(0);
  };

  const handleDelete = async (clip, event) => {
    event?.stopPropagation();
    const id = clipId(clip);
    if (loadedId === id) closePlayer();
    if (onDeleteOutput) {
      await onDeleteOutput(clip, event);
      return;
    }
    setDeletedIds((prev) => new Set(prev).add(id));
    setSessionClips((prev) => prev.filter((item) => clipId(item) !== id));
  };

  const clips = useMemo(() => {
    const seen = new Set();
    const list = [];
    const add = (clip) => {
      const id = clipId(clip);
      if (!clip || !id || seen.has(id) || deletedIds.has(id)) return;
      // Only narrated books belong here; short voice clips live on the Voice screen.
      if (clip.kind !== "audiobook") return;
      seen.add(id);
      list.push(clip);
    };
    if (Array.isArray(outputs)) {
      outputs.forEach(add);
    } else {
      sessionClips.forEach(add);
    }
    return list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }, [outputs, sessionClips, deletedIds]);

  const loadedClip = clips.find((clip) => clipId(clip) === loadedId) || null;
  const playerDuration = mediaDuration || (loadedClip?.durationMs ? loadedClip.durationMs / 1000 : 0);
  const words = (text.match(/\S+/g) || []).length;
  const charCount = text.length;
  const tooLong = charCount > MAX_BOOK_CHARS;
  const canGenerate = Boolean(text.trim()) && Boolean(selectedModel) && status.runtimeInstalled && !tooLong && !generating;
  const estimate = useMemo(() => estimateSeconds(text, speed), [text, speed]);

  const notice = installedModels.length === 0
    ? "Download a Kokoro model in Models, under TTS models, to start narrating."
    : !status.runtimeInstalled
      ? "The voice runtime isn't installed. Run the TTS setup script for this platform."
      : "";

  return (
    <div className="page voice-page book-page">
      <audio
        ref={audioRef}
        className="voice-audio"
        preload="metadata"
        onPlay={() => setPlayingId(loadedIdRef.current)}
        onPause={() => setPlayingId(null)}
        onEnded={() => setPlayingId(null)}
        onTimeUpdate={(event) => {
          if (event.currentTarget.paused) setCurrentTime(event.currentTarget.currentTime);
        }}
        onLoadedMetadata={(event) => {
          setMediaDuration(event.currentTarget.duration || 0);
        }}
        onDurationChange={(event) => setMediaDuration(event.currentTarget.duration || 0)}
      />

      <div className="page-scroll">
        <div className="page-column">
          <header className="page-header">
            <div>
              <h2 className="page-title">Audiobook</h2>
              <p className="book-subtitle">Drop a book or article, pick a language, and listen.</p>
            </div>
            <div className="segmented" role="tablist" aria-label="Language">
              {LANGUAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={language === item.id}
                  className="segmented-item"
                  onClick={() => updateSettings({ language: item.id })}
                  disabled={generating}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </header>

          {notice && <p className="voice-notice" role="status">{notice}</p>}
          {status.error && !notice && <p className="voice-notice voice-notice-error" role="alert">{status.error}</p>}

          <div
            className={`book-drop ${dragOver ? "is-over" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              importFiles(event.dataTransfer?.files);
            }}
          >
            <div className="book-drop-head">
              <div className="book-drop-title">
                <BookOpen size={18} aria-hidden="true" />
                <span>Your text</span>
              </div>
              <div className="book-drop-actions">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.markdown,.text,.csv,.json,.log,application/pdf,text/*"
                  className="book-file-input"
                  onChange={(event) => importFiles(event.target.files)}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={importing || generating}
                >
                  {importing ? <LoaderCircle size={15} className="voice-spin" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
                  <span>{importing ? "Reading file" : "Import PDF / TXT"}</span>
                </button>
                {text && (
                  <button type="button" className="icon-btn" onClick={() => setText("")} disabled={generating} aria-label="Clear text" title="Clear text">
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <textarea
              ref={textareaRef}
              className="book-textarea"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste a chapter, an article or a whole book here, or drop a PDF / TXT file…"
              aria-label="Text to narrate"
              rows={12}
              disabled={generating}
            />

            <div className="book-meta">
              <span className={tooLong ? "book-meta-danger" : ""}>
                {charCount.toLocaleString()} / {MAX_BOOK_CHARS.toLocaleString()} characters
                {words ? ` · ${words.toLocaleString()} words` : ""}
              </span>
              <span>{estimate ? `≈ ${formatClock(estimate)} of audio at ${Number(speed.toFixed(2))}×` : ""}</span>
            </div>
          </div>

          {generating && progress && (
            <div className="voice-progress" role="status" aria-live="polite">
              <div className="voice-progress-head">
                <LoaderCircle size={16} className="voice-spin" aria-hidden="true" />
                <span className="voice-progress-label">
                  {progress.phase === "Loading voice model"
                    ? "Loading voice model"
                    : progress.total > 0
                      ? `Narrating · part ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`
                      : "Narrating"}
                </span>
                <span className="voice-progress-percent">{progress.percent != null ? `${progress.percent}%` : ""}</span>
              </div>
              <div className={`voice-progress-bar ${progress.percent == null ? "is-indeterminate" : ""}`} aria-hidden="true">
                <div className="voice-progress-fill" style={progress.percent != null ? { width: `${progress.percent}%` } : undefined} />
              </div>
            </div>
          )}

          {clips.length === 0 && !generating ? (
            <div className="empty-state voice-empty">
              <div className="empty-state-title">Your audiobooks will show up here</div>
              <p>Import a book above, choose English or Spanish, then press Narrate.</p>
            </div>
          ) : (
            <ul className="row-list voice-clip-list">
              {clips.map((clip) => {
                const id = clipId(clip);
                const isPlaying = id === playingId;
                const meta = [
                  clip.title || "",
                  clip.language ? (clip.language === "es" ? "Spanish" : "English") : "",
                  clip.voiceName || clip.voice,
                  clip.pitch && Number(clip.pitch) !== 1 ? `pitch ${clip.pitch}×` : "",
                  formatDuration(clip.durationMs),
                ].filter(Boolean).join(" · ");
                return (
                  <li key={id} className={`row-item voice-clip ${id === loadedId ? "is-loaded" : ""}`}>
                    <button
                      type="button"
                      className="voice-play-btn"
                      onClick={() => togglePlay(clip)}
                      disabled={!clip.url}
                      aria-label={isPlaying ? "Pause" : "Play"}
                      title={isPlaying ? "Pause" : "Play"}
                    >
                      {isPlaying ? <Pause size={15} fill="currentColor" aria-hidden="true" /> : <Play size={15} fill="currentColor" className="voice-play-icon" aria-hidden="true" />}
                    </button>
                    <div className="row-item-main voice-clip-main">
                      <span className="row-item-title voice-clip-text is-clamped">
                        {clip.title || clip.displayName || clip.audioFile || "Audiobook"}
                      </span>
                      {meta && <span className="row-item-meta voice-clip-meta">{meta}</span>}
                    </div>
                    <div className="row-item-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => clip.url && downloadUrl(clip.url, clip.audioFile || "audiobook.wav")}
                        disabled={!clip.url}
                        aria-label="Download WAV"
                        title="Download WAV"
                      >
                        <Download size={16} aria-hidden="true" />
                      </button>
                      {(clip.filename || clip.metadata) && (
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={(event) => handleDelete(clip, event)}
                          aria-label="Delete audiobook"
                          title="Delete audiobook"
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="page-dock">
        {loadedClip && (
          <div className="voice-player" role="region" aria-label="Audio player">
            <div className="voice-player-top">
              <div className="voice-player-controls">
                <button
                  type="button"
                  className="voice-player-play"
                  onClick={() => togglePlay(loadedClip)}
                  aria-label={playingId === loadedId ? "Pause" : "Play"}
                >
                  {playingId === loadedId ? <Pause size={17} fill="currentColor" aria-hidden="true" /> : <Play size={17} fill="currentColor" className="voice-play-icon" aria-hidden="true" />}
                </button>
              </div>
              <div className="voice-player-info">
                <span className="voice-player-title">{loadedClip.title || loadedClip.displayName || "Audiobook"}</span>
                <span className="voice-player-sub">{loadedClip.voiceName || loadedClip.voice}</span>
              </div>
              <div className="voice-player-tools">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => downloadUrl(loadedClip.url, loadedClip.audioFile || "audiobook.wav")}
                  aria-label="Download WAV"
                  title="Download WAV"
                >
                  <Download size={17} aria-hidden="true" />
                </button>
                <button type="button" className="icon-btn" onClick={closePlayer} aria-label="Close player" title="Close player">
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="voice-player-seek">
              <span className="voice-player-time">{formatClock(currentTime)}</span>
              <input
                type="range"
                className="voice-player-range"
                min="0"
                max={playerDuration || 0}
                step="0.1"
                value={Math.min(currentTime, playerDuration || 0)}
                onChange={(event) => seekTo(Number(event.target.value))}
                style={{ "--fill": `${playerDuration ? (currentTime / playerDuration) * 100 : 0}%` }}
                aria-label="Seek"
              />
              <span className="voice-player-time">{formatClock(playerDuration)}</span>
            </div>
          </div>
        )}

        <div className="chat-composer book-composer">
          <div className="chat-composer-inner">
            <input
              className="book-title-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Title (optional)"
              aria-label="Audiobook title"
              disabled={generating}
            />
            <div className="chat-composer-toolbar">
              <div className="chat-composer-toolbar-left book-options">
                <label className="book-select-wrap" title="Character preset">
                  <Sparkles size={15} aria-hidden="true" />
                  <select
                    className="book-select"
                    value={activePreset.id}
                    onChange={(event) => applyPreset(event.target.value)}
                    disabled={generating}
                    aria-label="Character preset"
                  >
                    {VOICE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>{preset.label}</option>
                    ))}
                  </select>
                </label>
                <label className="book-select-wrap" title="Voice">
                  <User size={15} aria-hidden="true" />
                  <select
                    className="book-select"
                    value={selectedVoice}
                    onChange={(event) => pickVoice(event.target.value)}
                    disabled={generating}
                    aria-label="Voice"
                  >
                    {languageVoices.map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.name} ({voice.gender || "voice"})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="book-select-wrap" title="Speed">
                  <Gauge size={15} aria-hidden="true" />
                  <input
                    className="book-speed"
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.05"
                    value={speed}
                    onChange={(event) => updateSettings({ speed: Math.max(0.5, Math.min(2, Number(event.target.value) || 1)) })}
                    disabled={generating}
                    aria-label="Speed"
                  />
                  <span className="book-speed-value">{Number(speed.toFixed(2))}×</span>
                </label>
              </div>
              <div className="chat-composer-toolbar-right">
                {generating ? (
                  <button type="button" className="chat-composer-stop-btn" onClick={handleCancel} aria-label="Cancel narration" title="Cancel narration">
                    <Square size={14} fill="currentColor" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="chat-composer-send-btn voice-speak-btn"
                    onClick={handleGenerate}
                    disabled={!canGenerate}
                    aria-label="Narrate"
                    title={!text.trim() ? "Add some text first" : !selectedModel ? "Download a voice model first" : "Narrate"}
                  >
                    <Play size={16} aria-hidden="true" />
                    <span>Narrate</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
