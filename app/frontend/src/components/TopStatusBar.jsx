import React, { memo, useState, useRef, useEffect, useCallback } from "react";
import { Sun, Moon, Palette, Check, PanelLeft, Power, Loader2, Clock } from "lucide-react";
import { THEMES } from "../themes";
import { getBackendStatus, getLlmStatus, stopServer, stopLlm, getSystemTime } from "../services/api";

// "models/Gemma-4-E4B-Q5_K_M.gguf" -> "Gemma-4-E4B-Q5_K_M"
const cleanModelName = (name) => String(name || "").split(/[\\/]/).pop().replace(/\.(safetensors|gguf|ckpt|bin)$/i, "");

const RUNTIME_LABELS = { image: "Image", text: "Chat" };

function TopStatusBar({
  theme,
  setTheme,
  sidebarVisible,
  onToggleSidebar,
  onImageUnloaded,
  onTextUnloaded,
}) {
  // What the server actually has loaded, polled; the screens' own state only knows what was picked
  const [loaded, setLoaded] = useState({ image: null, text: null });
  const [unloading, setUnloading] = useState(null);

  const refreshLoaded = useCallback(async () => {
    const [image, text] = await Promise.all([
      getBackendStatus().catch(() => null),
      getLlmStatus().catch(() => null),
    ]);
    setLoaded({
      image: image?.ready ? cleanModelName(image.settings?.model) || "Image model" : null,
      text: text?.ready ? cleanModelName(text.settings?.model) || "Chat model" : null,
    });
  }, []);

  useEffect(() => {
    refreshLoaded();
    const timer = setInterval(refreshLoaded, 3000);
    return () => clearInterval(timer);
  }, [refreshLoaded]);

  const unload = async (kind) => {
    setUnloading(kind);
    try {
      if (kind === "image") {
        await stopServer();
        onImageUnloaded?.();
      } else {
        await stopLlm();
        onTextUnloaded?.();
      }
    } catch (err) {
      console.error(`Failed to unload the ${kind} model:`, err);
    } finally {
      await refreshLoaded();
      setUnloading(null);
    }
  };

  const loadedKinds = ["image", "text"].filter((kind) => loaded[kind]);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const menuRef = useRef(null);

  // Clock: the server's system time is the source of truth, ticked locally between syncs.
  const clockOffsetRef = useRef(0);
  const [clock, setClock] = useState({ display: "", zone: "" });

  useEffect(() => {
    let alive = true;
    const tick = () => {
      const now = new Date(Date.now() + clockOffsetRef.current);
      setClock((prev) => {
        const display = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        return prev.display === display ? prev : { ...prev, display };
      });
    };
    const sync = async () => {
      const info = await getSystemTime().catch(() => null);
      if (!alive || !info) return;
      clockOffsetRef.current = Number(info.epochMs) - Date.now();
      setClock((prev) => ({ ...prev, zone: info.timeZone || "" }));
      tick();
    };
    sync();
    tick();
    const syncTimer = setInterval(sync, 60000);
    const tickTimer = setInterval(tick, 10000);
    return () => {
      alive = false;
      clearInterval(syncTimer);
      clearInterval(tickTimer);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowThemeMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isDark = (theme || "dark").startsWith("dark");

  return (
    <div className="top-status-bar">
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        {!sidebarVisible && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="sidebar-toggle-btn"
            aria-label="Open sidebar"
            title="Open sidebar"
          >
            <PanelLeft size={18} />
          </button>
        )}

        {loadedKinds.length === 0 ? (
          <div className="current-model-info status-pill">
            <div className="status-indicator offline" />
            <span>No model loaded</span>
          </div>
        ) : (
          loadedKinds.map((kind) => (
            <div key={kind} className="current-model-info status-pill status-pill-loaded">
              <div className="status-indicator" />
              <span>{RUNTIME_LABELS[kind]}</span>
              <span className="status-pill-model" title={loaded[kind]}>{loaded[kind]}</span>
              <button
                type="button"
                className="status-pill-unload"
                onClick={() => unload(kind)}
                disabled={unloading !== null}
                aria-label={`Unload ${loaded[kind]}`}
                title="Unload to free memory"
              >
                {unloading === kind ? <Loader2 size={13} className="status-pill-spin" aria-hidden="true" /> : <Power size={13} aria-hidden="true" />}
              </button>
            </div>
          ))
        )}
      </div>

      <div className="telemetry-group" style={{ position: "relative" }}>
        <span className="system-clock" title={`System time${clock.zone ? ` · ${clock.zone}` : ""}`}>
          <Clock size={13} aria-hidden="true" />
          {clock.display}
        </span>

        <div className="theme-switch" role="group" aria-label="Appearance">
          <button
            type="button"
            className={`theme-switch-option ${!isDark ? "is-active" : ""}`}
            onClick={() => setTheme("light")}
            aria-pressed={!isDark}
            aria-label="Light mode"
            title="Light mode"
          >
            <Sun size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`theme-switch-option ${isDark ? "is-active" : ""}`}
            onClick={() => setTheme("dark")}
            aria-pressed={isDark}
            aria-label="Dark mode"
            title="Dark mode"
          >
            <Moon size={15} aria-hidden="true" />
          </button>
        </div>

        <div ref={menuRef} style={{ position: "relative", display: "inline-block" }}>
          <button
            type="button"
            aria-label="Choose a color theme"
            aria-expanded={showThemeMenu}
            className={`theme-toggle-btn ${showThemeMenu ? "active" : ""}`}
            onClick={() => setShowThemeMenu(!showThemeMenu)}
            title="Choose a custom color theme"
          >
            <Palette size={18} />
          </button>
          
          {showThemeMenu && (
            <div className="theme-dropdown-menu">
              <div className="theme-dropdown-header">Select Theme</div>
              <div className="theme-dropdown-divider"></div>
              {THEMES.map((t) => {
                const isActive = theme === t.id;
                return (
                  <button
                    key={t.id}
                    className={`theme-dropdown-item ${isActive ? "active" : ""}`}
                    onClick={() => {
                      setTheme(t.id);
                      setShowThemeMenu(false);
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%" }}>
                      <div style={{ display: "flex", gap: "2px" }}>
                        <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: t.primary }} />
                        <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: t.secondary }} />
                      </div>
                      <span className="theme-name-text">{t.name}</span>
                      {isActive && <Check size={12} style={{ marginLeft: "auto", color: "var(--md-sys-color-primary)" }} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>


      </div>
    </div>
  );
}

export default memo(TopStatusBar);
