import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  askSecurity,
  getSecurityCve,
  getSecurityFeed,
  getSecuritySystem,
  speakTts,
} from "../services/api";
import "../styles/voice.css";
import "../styles/sentinel.css";

const BRIEFING_VOICE = "af_heart";
const MAX_SPEECH_CHARS = 4800;

function timeAgo(value) {
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return "";
  const minutes = Math.max(1, Math.round((Date.now() - time) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function severityClass(severity) {
  const value = String(severity || "").toLowerCase();
  if (value.includes("exploited")) return "is-kev";
  if (value.includes("critical")) return "is-critical";
  if (value.includes("high")) return "is-high";
  if (value.includes("medium")) return "is-medium";
  if (value.includes("low")) return "is-low";
  return "";
}

function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch (_) {
    return url;
  }
}

function itemSpeech(item) {
  return `${item.title}. ${item.summary || ""}`.trim();
}

function briefingSpeech(items) {
  const header = `Security briefing. The top ${items.length} items right now. `;
  const body = items
    .map((item, index) => `Number ${index + 1}. ${item.title}. ${String(item.summary || "").slice(0, 220)}`)
    .join(" ");
  return (header + body).slice(0, MAX_SPEECH_CHARS);
}

export default function Sentinel({ showAlert }) {
  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [system, setSystem] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [readingId, setReadingId] = useState(null);
  const [audio, setAudio] = useState(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [thread, setThread] = useState([]);
  const threadEndRef = useRef(null);
  const detailCache = useRef(new Map());

  const loadFeed = async (refresh = false) => {
    setLoading(true);
    setError("");
    try {
      const data = await getSecurityFeed(refresh);
      setFeed(data);
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(false);
    getSecuritySystem()
      .then((data) => setSystem(data.system))
      .catch(() => setSystem(null));
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [thread.length, asking]);

  const items = feed?.items || [];
  const selected = useMemo(() => items.find((item) => item.id === selectedId) || null, [items, selectedId]);

  const openDetails = async (item) => {
    if (selectedId === item.id) {
      setSelectedId(null);
      setDetail(null);
      setDetailError("");
      return;
    }
    setSelectedId(item.id);
    setDetail(null);
    setDetailError("");
    if (!item.cve) return;
    if (detailCache.current.has(item.cve)) {
      setDetail(detailCache.current.get(item.cve));
      return;
    }
    setDetailLoading(true);
    try {
      const data = await getSecurityCve(item.cve);
      detailCache.current.set(item.cve, data);
      setDetail(data);
    } catch (err) {
      setDetailError(err.message || String(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRead = async (text, id) => {
    if (readingId) return;
    setReadingId(id);
    try {
      const output = await speakTts(text, { voice: BRIEFING_VOICE, speed: 1 });
      setAudio({ url: output.url, title: output.displayName || "Sentinel briefing", filename: output.audioFile || "sentinel.wav" });
    } catch (err) {
      showAlert?.({ title: "Couldn't read that aloud", message: err.message || String(err), danger: true });
    } finally {
      setReadingId(null);
    }
  };

  const ask = async () => {
    const cleaned = question.trim();
    if (!cleaned || asking) return;
    const context = selected ? [selected] : items.slice(0, 10);
    setThread((prev) => [...prev, { role: "user", text: cleaned }]);
    setQuestion("");
    setAsking(true);
    try {
      const data = await askSecurity(cleaned, context);
      setThread((prev) => [...prev, { role: "assistant", text: data.answer || "(empty answer)" }]);
    } catch (err) {
      setThread((prev) => [...prev, { role: "error", text: err.message || String(err) }]);
    } finally {
      setAsking(false);
    }
  };

  const sourcesOk = (feed?.sources || []).filter((source) => source.ok).length;
  const sourcesTotal = (feed?.sources || []).length;

  return (
    <div className="page sentinel-page">
      <div className="page-scroll">
        <div className="page-column">
          <header className="page-header sentinel-header">
            <div>
              <h2 className="page-title">Sentinel</h2>
              <p className="sentinel-subtitle">Live vulnerability news, patch links and answers about your system.</p>
            </div>
            <div className="sentinel-header-actions">
              {system && (
                <span className="sentinel-system" title="Detected on the machine running havoK LLM">
                  <ShieldCheck size={14} aria-hidden="true" />
                  {system.pretty || system.name}
                </span>
              )}
              <button type="button" className="btn" onClick={() => loadFeed(true)} disabled={loading}>
                {loading ? <LoaderCircle size={15} className="voice-spin" aria-hidden="true" /> : <RefreshCw size={15} aria-hidden="true" />}
                <span>Refresh</span>
              </button>
              <button
                type="button"
                className="btn sentinel-read-btn"
                onClick={() => handleRead(briefingSpeech(items), "top-10")}
                disabled={!items.length || Boolean(readingId)}
              >
                {readingId === "top-10" ? <LoaderCircle size={15} className="voice-spin" aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
                <span>{readingId === "top-10" ? "Preparing audio" : "Read top 10"}</span>
              </button>
            </div>
          </header>

          {audio && (
            <div className="sentinel-audio-bar">
              <Volume2 size={16} aria-hidden="true" />
              <span className="sentinel-audio-title">{audio.title}</span>
              <audio controls autoPlay src={audio.url} className="sentinel-audio" />
              <button type="button" className="icon-btn" onClick={() => setAudio(null)} aria-label="Close audio player">
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {error && (
            <p className="voice-notice voice-notice-error" role="alert">
              {error}
            </p>
          )}

          {loading && !feed && (
            <div className="empty-state sentinel-empty">
              <LoaderCircle size={22} className="voice-spin" aria-hidden="true" />
              <p>Fetching the latest from {["NVD", "CISA KEV", "Hacker News", "Cybersecurity News"].join(", ")}...</p>
            </div>
          )}

          {feed && (
            <>
              <div className="sentinel-meta">
                <span>{feed.fetchedAt ? `Updated ${timeAgo(feed.fetchedAt)}` : ""}</span>
                {feed.windowDays && <span>Last {Math.max(feed.windowDays.cve, feed.windowDays.news)} days</span>}
                <span>{sourcesTotal ? `${sourcesOk}/${sourcesTotal} sources online` : ""}</span>
                {feed.stale && <span className="sentinel-stale">Showing cached results</span>}
              </div>

              <ul className="row-list sentinel-list">
                {items.map((item) => {
                  const isSelected = selectedId === item.id;
                  return (
                    <li key={item.id} className={`row-item sentinel-item ${isSelected ? "is-active" : ""}`}>
                      <span className="sentinel-rank" aria-hidden="true">{item.rank}</span>
                      <div className="row-item-main sentinel-main">
                        <div className="sentinel-tags">
                          <span className={`sentinel-source source-${item.source}`}>{item.sourceName}</span>
                          {item.severity && <span className={`tag sentinel-sev ${severityClass(item.severity)}`}>{item.severity}</span>}
                          {item.cve && <span className="tag sentinel-cve">{item.cve}</span>}
                          <span className="sentinel-time">{timeAgo(item.published)}</span>
                        </div>
                        <span className="sentinel-title">{item.title}</span>
                        {item.summary && <p className="sentinel-summary">{item.summary}</p>}
                        <div className="sentinel-actions">
                          <button
                            type="button"
                            className="sentinel-action"
                            onClick={() => handleRead(itemSpeech(item), item.id)}
                            disabled={Boolean(readingId)}
                          >
                            {readingId === item.id ? <LoaderCircle size={14} className="voice-spin" aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
                            <span>Read</span>
                          </button>
                          <button type="button" className="sentinel-action" onClick={() => openDetails(item)} aria-expanded={isSelected}>
                            {detailLoading && isSelected ? <LoaderCircle size={14} className="voice-spin" aria-hidden="true" /> : <ChevronDown size={14} className={isSelected ? "sentinel-chevron-open" : ""} aria-hidden="true" />}
                            <span>Details</span>
                          </button>
                          <a className="sentinel-action" href={item.url} target="_blank" rel="noreferrer">
                            <ExternalLink size={14} aria-hidden="true" />
                            <span>Open</span>
                          </a>
                        </div>

                        {isSelected && (
                          <div className="sentinel-detail">
                            {detailError && <p className="sentinel-detail-error">{detailError}</p>}
                            {!item.cve && <p className="sentinel-detail-text">{item.summary || "No extra details for this item."}</p>}
                            {detail && (
                              <>
                                <div className="sentinel-detail-head">
                                  <span className="sentinel-detail-id">{detail.id}</span>
                                  {detail.severity && <span className={`tag sentinel-sev ${severityClass(detail.severity)}`}>{detail.severity}{detail.score != null ? ` · ${detail.score}` : ""}</span>}
                                  <span className="sentinel-time">{detail.published ? timeAgo(detail.published) : ""}</span>
                                </div>
                                <p className="sentinel-detail-text">{detail.description}</p>

                                <h3 className="sentinel-section-title">
                                  <ShieldAlert size={15} aria-hidden="true" />
                                  Patch &amp; vendor links
                                </h3>
                                {(detail.patchLinks.length ? detail.patchLinks : detail.references).length === 0 && (
                                  <p className="sentinel-detail-text">No references were published for this CVE yet.</p>
                                )}
                                <ul className="sentinel-links">
                                  {(detail.patchLinks.length ? detail.patchLinks : detail.references).slice(0, 12).map((reference) => (
                                    <li key={reference.url}>
                                      <a href={reference.url} target="_blank" rel="noreferrer">
                                        <ExternalLink size={13} aria-hidden="true" />
                                        <span>{domainOf(reference.url)}</span>
                                        {reference.patch && <span className="tag sentinel-patch-tag">patch</span>}
                                      </a>
                                    </li>
                                  ))}
                                </ul>

                                <h3 className="sentinel-section-title">
                                  <Sparkles size={15} aria-hidden="true" />
                                  For your system
                                </h3>
                                <ul className="sentinel-links">
                                  {(detail.advisories || []).slice(0, 8).map((link) => (
                                    <li key={link.id}>
                                      <a href={link.url} target="_blank" rel="noreferrer" className={link.relevant ? "is-relevant" : ""}>
                                        <ExternalLink size={13} aria-hidden="true" />
                                        <span>{link.label}</span>
                                        {link.relevant && <span className="tag sentinel-patch-tag">your OS</span>}
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {!items.length && !loading && (
                <div className="empty-state sentinel-empty">
                  <ShieldAlert size={22} aria-hidden="true" />
                  <p>No items right now. Try Refresh in a minute.</p>
                </div>
              )}

              <div className="sentinel-ask">
                <div className="sentinel-ask-head">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>
                    Ask Sentinel
                    {selected ? ` about ${selected.cve || selected.title.slice(0, 40)}` : " about the top 10"}
                  </span>
                </div>
                {thread.length > 0 && (
                  <div className="sentinel-thread">
                    {thread.map((message, index) => (
                      <div key={index} className={`sentinel-message is-${message.role}`}>
                        {message.role === "error" ? <AlertTriangle size={14} aria-hidden="true" /> : null}
                        <span>{message.text}</span>
                      </div>
                    ))}
                    {asking && (
                      <div className="sentinel-message is-assistant">
                        <LoaderCircle size={14} className="voice-spin" aria-hidden="true" />
                        <span>Reading the advisories…</span>
                      </div>
                    )}
                    <div ref={threadEndRef} />
                  </div>
                )}
                <div className="sentinel-ask-row">
                  <input
                    className="sentinel-ask-input"
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        ask();
                      }
                    }}
                    placeholder={selected ? "Does my system already have the fix for this?" : "Which versions of Ubuntu or Debian already have the fix?"}
                    aria-label="Ask Sentinel a question"
                    disabled={asking}
                  />
                  <button type="button" className="chat-composer-send-btn" onClick={ask} disabled={asking || !question.trim()} aria-label="Ask">
                    {asking ? <LoaderCircle size={15} className="voice-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
                  </button>
                </div>
                <p className="sentinel-ask-hint">
                  Answers use your loaded local chat model and only the selected item or top 10 as sources. Patch links are official trackers — always verify before updating.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
