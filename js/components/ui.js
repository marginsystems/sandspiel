import React from "react";
import ReactDOM from "react-dom";
import { Species } from "../../crate/pkg/sandtable";
import {
  universe,
  reset,
  setCanvasTheme,
  loadWorldPreset,
  discoveryEngine,
} from "../index.js";
import {
  ELEMENTS,
  ELEMENT_GROUPS,
  WIND_ID,
  getElementMeta,
} from "../elements";
import { PRESETS } from "../presets";
import {
  unlockAudio,
  isMuted,
  toggleMuted,
  onMuteChange,
  playClick,
  playUndo,
  playReset,
  playPreset,
  playTutorialStep,
} from "../audio";
import AlchemyGuide from "./guide";

const TUTORIAL_KEY = "sandspiel_owa_tutorial_done_v1";
const sizeMap = [2, 5, 11, 22, 38];
const sizeLabels = ["XS", "S", "M", "L", "XL"];

function readTutorialDone() {
  try {
    return localStorage.getItem(TUTORIAL_KEY) === "1";
  } catch (_) {
    return false;
  }
}

function saveTutorialDone() {
  try {
    localStorage.setItem(TUTORIAL_KEY, "1");
  } catch (_) {}
}

class Index extends React.Component {
  constructor(props) {
    super(props);

    const initialAlchemy = discoveryEngine.getSnapshot();

    this.state = {
      paused: false,
      size: 2,
      selectedElement: Species.Sand,
      hoveredElement: null,
      showMenu: true,
      hasStarted: false,
      activePreset: "garden",
      darkMode: !!window.sandDarkMode,
      muted: isMuted(),
      isFullscreen: false,
      guideOpen: false,
      guideTab: "discoveries",
      tutorialStep: readTutorialDone() ? -1 : 0,
      tutorialPaintedElements: {},
      alchemy: initialAlchemy,
      toast: null,
    };

    window.UI = this;
    window.species = Species;
    this.toastTimer = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleFullscreenChange = this.handleFullscreenChange.bind(this);
  }

  componentDidMount() {
    window.addEventListener("keydown", this.handleKeyDown);
    document.addEventListener("fullscreenchange", this.handleFullscreenChange);
    this.unsubMute = onMuteChange((muted) => {
      this.setState({ muted });
    });
  }

  componentWillUnmount() {
    window.removeEventListener("keydown", this.handleKeyDown);
    document.removeEventListener(
      "fullscreenchange",
      this.handleFullscreenChange
    );
    if (this.unsubMute) this.unsubMute();
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  handleFullscreenChange() {
    const isFs = !!document.fullscreenElement;
    this.setState({ isFullscreen: isFs });
  }

  handleAlchemyUpdate(snapshot) {
    this.setState({ alchemy: snapshot });
  }

  handleDiscoveryUnlock(discovery, snapshot) {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.setState((prev) => {
      let nextStep = prev.tutorialStep;
      if (prev.tutorialStep === 1 && discovery.id !== "first_stroke") {
        nextStep = 2;
        playTutorialStep();
      }
      return {
        alchemy: snapshot,
        tutorialStep: nextStep,
        toast: {
          id: discovery.id + "_" + Date.now(),
          name: discovery.name,
          points: discovery.points,
        },
      };
    });
    this.toastTimer = window.setTimeout(() => {
      this.setState({ toast: null });
    }, 3800);
  }

  handleUserPainted(elementId) {
    if (this.state.showMenu) {
      this.setState({ showMenu: false, hasStarted: true });
    }
    const { tutorialStep, tutorialPaintedElements } = this.state;
    if (tutorialStep === 0) {
      const nextMap = Object.assign({}, tutorialPaintedElements);
      nextMap[elementId] = true;
      playTutorialStep();
      this.setState({
        tutorialStep: 1,
        tutorialPaintedElements: nextMap,
      });
    } else if (tutorialStep === 1 && !tutorialPaintedElements[elementId]) {
      const nextMap = Object.assign({}, tutorialPaintedElements);
      nextMap[elementId] = true;
      if (Object.keys(nextMap).length >= 2) {
        playTutorialStep();
        this.setState({
          tutorialStep: 2,
          tutorialPaintedElements: nextMap,
        });
      } else {
        this.setState({ tutorialPaintedElements: nextMap });
      }
    }
  }

  handleKeyDown(event) {
    if (
      event.target &&
      (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA")
    ) {
      return;
    }

    const key = event.key;

    // Undo (Cmd/Ctrl+Z or plain Z)
    if (
      ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "z") ||
      (!event.ctrlKey && !event.metaKey && !event.altKey && key.toLowerCase() === "z")
    ) {
      event.preventDefault();
      this.undo();
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (key === "Escape") {
      event.preventDefault();
      if (this.state.guideOpen) {
        this.closeGuide();
      } else if (this.state.showMenu && this.state.hasStarted) {
        this.startPlay();
      } else {
        this.openMenu();
      }
      return;
    }

    if (this.state.guideOpen) return;

    if (key === " " || key === "Spacebar") {
      event.preventDefault();
      if (this.state.showMenu) {
        this.startPlay();
      } else {
        this.togglePause();
      }
      return;
    }

    const lower = key.toLowerCase();
    if (lower === "r") {
      event.preventDefault();
      this.clearCanvas();
    } else if (lower === "m") {
      event.preventDefault();
      this.handleToggleMute();
    } else if (lower === "f") {
      event.preventDefault();
      this.toggleFullscreen();
    } else if (lower === "h" || key === "?") {
      event.preventDefault();
      this.openGuide("discoveries");
    } else if (key === "[") {
      event.preventDefault();
      this.stepBrushSize(-1);
    } else if (key === "]") {
      event.preventDefault();
      this.stepBrushSize(1);
    } else {
      // Quick element shortcuts (1-9, 0, E)
      const match = ELEMENTS.find(
        (el) => el.shortcut && el.shortcut.toLowerCase() === lower
      );
      if (match) {
        event.preventDefault();
        this.selectElement(match.id);
      }
    }
  }

  startPlay() {
    unlockAudio();
    playClick();
    window.paused = false;
    discoveryEngine.setActive(true);
    this.setState({
      showMenu: false,
      hasStarted: true,
      paused: false,
    });
  }

  openMenu() {
    playClick();
    discoveryEngine.submitFinalScore();
    this.setState({ showMenu: true, guideOpen: false });
  }

  openGuide(tab) {
    unlockAudio();
    playClick();
    this.setState({
      guideOpen: true,
      guideTab: tab || "discoveries",
    });
  }

  closeGuide() {
    playClick();
    this.setState({ guideOpen: false });
  }

  restartTutorial() {
    unlockAudio();
    window.paused = false;
    discoveryEngine.setActive(true);
    this.setState({
      showMenu: false,
      hasStarted: true,
      paused: false,
      guideOpen: false,
      tutorialStep: 0,
      tutorialPaintedElements: {},
    });
  }

  dismissTutorial() {
    playClick();
    saveTutorialDone();
    this.setState({ tutorialStep: -1 });
  }

  advanceTutorial() {
    playTutorialStep();
    this.setState((prev) => {
      if (prev.tutorialStep >= 2) {
        saveTutorialDone();
        return { tutorialStep: -1 };
      }
      return { tutorialStep: prev.tutorialStep + 1 };
    });
  }

  togglePause() {
    unlockAudio();
    playClick();
    const next = !this.state.paused;
    window.paused = next;
    this.setState({ paused: next });
  }

  undo() {
    unlockAudio();
    playUndo();
    reset();
    universe.pop_undo();
  }

  clearCanvas() {
    unlockAudio();
    playReset();
    discoveryEngine.submitFinalScore();
    window.paused = false;
    reset();
    universe.push_undo();
    this.setState({ paused: false, activePreset: "blank" });
  }

  selectPreset(presetId, closeMenuAfter) {
    unlockAudio();
    playPreset();
    window.paused = false;
    discoveryEngine.setActive(true);
    loadWorldPreset(presetId, presetId === "garden");
    const nextState = {
      activePreset: presetId,
      paused: false,
      hasStarted: true,
    };
    if (closeMenuAfter) nextState.showMenu = false;
    if (presetId === "fireworks") {
      nextState.selectedElement = Species.Fire;
    } else if (presetId === "volcano") {
      nextState.selectedElement = Species.Water;
    } else if (presetId === "garden") {
      nextState.selectedElement = Species.Seed;
    }
    this.setState(nextState);
  }

  selectElement(id) {
    unlockAudio();
    playClick();
    this.setState({ selectedElement: id }, () => {
      if (window.refreshBrushCursor) window.refreshBrushCursor();
    });
  }

  setSize(event, size) {
    if (event && event.preventDefault) event.preventDefault();
    unlockAudio();
    playClick();
    this.setState({ size }, () => {
      if (window.refreshBrushCursor) window.refreshBrushCursor();
    });
  }

  stepBrushSize(delta) {
    this.setState((prev) => {
      const next = Math.max(0, Math.min(sizeMap.length - 1, prev.size + delta));
      if (next === prev.size) return null;
      return { size: next };
    });
  }

  toggleTheme() {
    unlockAudio();
    playClick();
    const nextDark = !this.state.darkMode;
    setCanvasTheme(nextDark);
    this.setState({ darkMode: nextDark });
  }

  handleToggleMute() {
    const muted = toggleMuted();
    this.setState({ muted });
  }

  toggleFullscreen() {
    unlockAudio();
    playClick();
    const doc = document;
    const el = doc.documentElement;
    try {
      if (!doc.fullscreenElement) {
        if (el.requestFullscreen) {
          el.requestFullscreen().catch(() => {});
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        }
      } else {
        if (doc.exitFullscreen) {
          doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        }
      }
    } catch (_) {}
  }

  renderStageOverlays() {
    const {
      showMenu,
      hasStarted,
      paused,
      activePreset,
      darkMode,
      muted,
      isFullscreen,
      guideOpen,
      guideTab,
      tutorialStep,
      alchemy,
      toast,
    } = this.state;

    const overlaysRoot = document.getElementById("stage-overlays");
    if (!overlaysRoot) return null;

    const content = (
      <React.Fragment>
        {/* Discovery Unlock Toast */}
        {toast && (
          <div className="discovery-toast" key={toast.id} role="status">
            <span className="toast-spark">✦</span>
            <div className="toast-text">
              <div className="toast-kicker">ALCHEMY DISCOVERY</div>
              <div className="toast-title">{toast.name}</div>
            </div>
            <span className="toast-pts mono-num">+{toast.points}</span>
          </div>
        )}

        {/* Non-blocking 3-Step Interactive Tutorial */}
        {!showMenu && !guideOpen && tutorialStep >= 0 && (
          <div className="tutorial-coach" role="region" aria-label="Tutorial">
            <div className="tutorial-top">
              <div className="tutorial-steps">
                <span className="tutorial-pill">
                  TUTORIAL {tutorialStep + 1} / 3
                </span>
                <div className="step-dots">
                  {[0, 1, 2].map((idx) => (
                    <span
                      key={idx}
                      className={
                        idx === tutorialStep
                          ? "step-dot active"
                          : idx < tutorialStep
                          ? "step-dot done"
                          : "step-dot"
                      }
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="tutorial-skip"
                onClick={() => this.dismissTutorial()}
                title="Skip tutorial"
              >
                Skip ✕
              </button>
            </div>

            {tutorialStep === 0 && (
              <div className="tutorial-body">
                <div className="tutorial-headline">Paint with Elements</div>
                <p className="tutorial-copy">
                  Click and drag anywhere on the canvas to pour{" "}
                  <strong>Sand</strong>, <strong>Water</strong>, or{" "}
                  <strong>Seeds</strong>. Scroll or press <kbd>[</kbd>{" "}
                  <kbd>]</kbd> to change brush size.
                </p>
                <div className="tutorial-actions">
                  <button
                    type="button"
                    className="tut-chip"
                    onClick={() => this.selectElement(Species.Sand)}
                  >
                    <span
                      className="el-dot"
                      style={{ backgroundColor: "#e6b86a" }}
                    />
                    Select Sand
                  </button>
                  <button
                    type="button"
                    className="tut-chip"
                    onClick={() => this.selectElement(Species.Water)}
                  >
                    <span
                      className="el-dot"
                      style={{ backgroundColor: "#4da3ff" }}
                    />
                    Select Water
                  </button>
                  <button
                    type="button"
                    className="tut-next"
                    onClick={() => this.advanceTutorial()}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}

            {tutorialStep === 1 && (
              <div className="tutorial-body">
                <div className="tutorial-headline">Spark an Alchemy Reaction</div>
                <p className="tutorial-copy">
                  Mix elements to discover hidden reactions! Try{" "}
                  <strong>Seed + Sand</strong> for flowers,{" "}
                  <strong>Lava + Water</strong> to forge Stone, or{" "}
                  <strong>Fire + Oil</strong> for smoke.
                </p>
                <div className="tutorial-actions">
                  <button
                    type="button"
                    className="tut-chip"
                    onClick={() => this.selectElement(Species.Seed)}
                  >
                    <span
                      className="el-dot"
                      style={{ backgroundColor: "#f472b6" }}
                    />
                    Try Seed
                  </button>
                  <button
                    type="button"
                    className="tut-chip"
                    onClick={() => this.selectElement(Species.Lava)}
                  >
                    <span
                      className="el-dot"
                      style={{ backgroundColor: "#ff4d3d" }}
                    />
                    Try Lava
                  </button>
                  <button
                    type="button"
                    className="tut-chip"
                    onClick={() => this.selectElement(Species.Fire)}
                  >
                    <span
                      className="el-dot"
                      style={{ backgroundColor: "#ff8c38" }}
                    />
                    Try Fire
                  </button>
                  <button
                    type="button"
                    className="tut-next"
                    onClick={() => this.advanceTutorial()}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}

            {tutorialStep === 2 && (
              <div className="tutorial-body">
                <div className="tutorial-headline">
                  Unlock All 14 Discoveries
                </div>
                <p className="tutorial-copy">
                  Experiment with <strong>Cloner</strong>,{" "}
                  <strong>Rockets</strong>, <strong>Acid</strong>, and{" "}
                  <strong>Wind</strong> to unlock all 14 alchemy discoveries and
                  climb the leaderboard!
                </p>
                <div className="tutorial-actions">
                  <button
                    type="button"
                    className="tut-chip"
                    onClick={() => this.openGuide("discoveries")}
                  >
                    View Recipes ({alchemy.unlockedCount}/{alchemy.totalCount})
                  </button>
                  <button
                    type="button"
                    className="tut-next primary"
                    onClick={() => this.dismissTutorial()}
                  >
                    Start Creating ✓
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Paused floating pill */}
        {!showMenu && !guideOpen && paused && (
          <button
            type="button"
            className="paused-pill"
            onClick={() => this.togglePause()}
          >
            <span className="paused-dot" />
            PAUSED — Click or press Space to resume
          </button>
        )}

        {/* Start / Pause Menu Overlay */}
        {showMenu && (
          <div className="title-overlay" role="dialog" aria-label="Sandspiel Menu">
            <div className="title-card">
              <div className="title-hero">
                <div className="title-emblem" aria-hidden="true">
                  <span style={{ background: "#e6b86a" }} />
                  <span style={{ background: "#4da3ff" }} />
                  <span style={{ background: "#4ade80" }} />
                  <span style={{ background: "#f472b6" }} />
                </div>
                <h1 className="title-wordmark">SANDSPIEL</h1>
                <p className="title-tagline">
                  Falling-sand physics &amp; elemental alchemy sandbox
                </p>
              </div>

              <div className="title-stats">
                <div className="stat-box">
                  <span className="stat-label">SCORE</span>
                  <span className="stat-val mono-num">{alchemy.score}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">DISCOVERIES</span>
                  <span className="stat-val mono-num">
                    {alchemy.unlockedCount} / {alchemy.totalCount}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">BEST</span>
                  <span className="stat-val mono-num">{alchemy.bestScore}</span>
                </div>
              </div>

              <div className="title-cta-row">
                <button
                  type="button"
                  className="btn-primary-lg"
                  onClick={() => this.startPlay()}
                >
                  {hasStarted ? "Resume Sandbox" : "Play Sandbox"}
                </button>
                <button
                  type="button"
                  className="btn-secondary-lg"
                  onClick={() => this.restartTutorial()}
                >
                  Tutorial
                </button>
                <button
                  type="button"
                  className="btn-secondary-lg"
                  onClick={() => this.openGuide("discoveries")}
                >
                  Recipes
                </button>
              </div>

              <div className="presets-section">
                <div className="presets-header">STARTER WORLDS</div>
                <div className="presets-grid">
                  {PRESETS.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      className={
                        activePreset === p.id
                          ? "preset-card active"
                          : "preset-card"
                      }
                      onClick={() => this.selectPreset(p.id, true)}
                    >
                      <span
                        className="preset-swatch"
                        style={{ backgroundColor: p.accent }}
                      />
                      <span className="preset-text">
                        <span className="preset-name">{p.name}</span>
                        <span className="preset-desc">{p.tagline}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="title-footer-row">
                <button
                  type="button"
                  className="mini-toggle"
                  onClick={() => this.toggleTheme()}
                >
                  {darkMode ? "☾ Midnight Canvas" : "☀ Paper Canvas"}
                </button>
                <button
                  type="button"
                  className="mini-toggle"
                  onClick={() => this.handleToggleMute()}
                >
                  {muted ? "✕ Sound Muted" : "♪ Sound On"}
                </button>
                <button
                  type="button"
                  className="mini-toggle"
                  onClick={() => this.toggleFullscreen()}
                >
                  {isFullscreen ? "⤢ Exit Fullscreen" : "⤢ Fullscreen"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Alchemy Guide Modal */}
        {guideOpen && (
          <AlchemyGuide
            initialTab={guideTab}
            alchemy={alchemy}
            onClose={() => this.closeGuide()}
            onSelectElement={(id) => this.selectElement(id)}
            onRestartTutorial={() => this.restartTutorial()}
          />
        )}
      </React.Fragment>
    );

    return ReactDOM.createPortal(content, overlaysRoot);
  }

  render() {
    const {
      size,
      paused,
      selectedElement,
      hoveredElement,
      darkMode,
      muted,
      isFullscreen,
      alchemy,
    } = this.state;

    const inspectedId =
      hoveredElement !== null ? hoveredElement : selectedElement;
    const inspected = getElementMeta(inspectedId);
    const pct = Math.round(
      (alchemy.unlockedCount / Math.max(1, alchemy.totalCount)) * 100
    );

    return (
      <div className="studio-dock">
        {this.renderStageOverlays()}

        {/* Dock Top Bar */}
        <div className="dock-header">
          <button
            type="button"
            className="dock-brand-btn"
            onClick={() => this.openMenu()}
            title="Open Menu & Starter Worlds (Esc)"
          >
            <span className="brand-gems" aria-hidden="true">
              <i style={{ background: "#e6b86a" }} />
              <i style={{ background: "#4da3ff" }} />
              <i style={{ background: "#4ade80" }} />
            </span>
            <span className="brand-title">SANDSPIEL</span>
          </button>

          <div className="dock-header-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => this.openGuide("discoveries")}
              title="Alchemy Guide & Recipes (H)"
              aria-label="Guide"
            >
              ?
            </button>
            <button
              type="button"
              className={muted ? "icon-btn muted" : "icon-btn"}
              onClick={() => this.handleToggleMute()}
              title={muted ? "Unmute Audio (M)" : "Mute Audio (M)"}
              aria-label="Toggle Sound"
            >
              {muted ? (
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
            <button
              type="button"
              className={isFullscreen ? "icon-btn active" : "icon-btn"}
              onClick={() => this.toggleFullscreen()}
              title="Toggle Fullscreen (F)"
              aria-label="Fullscreen"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => this.openMenu()}
              title="Menu & Starter Worlds (Esc)"
              aria-label="Menu"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>
          </div>
        </div>

        {/* Alchemy Score & Discoveries Card */}
        <button
          type="button"
          className="alchemy-hud-card"
          onClick={() => this.openGuide("discoveries")}
          title="Open Alchemy Discoveries & Recipes"
        >
          <div className="alchemy-hud-row">
            <div>
              <div className="hud-kicker">ALCHEMY SCORE</div>
              <div className="hud-score mono-num">
                {alchemy.score} <span className="hud-unit">pts</span>
              </div>
            </div>
            <div className="hud-disc-right">
              <div className="hud-kicker">DISCOVERIES</div>
              <div className="hud-disc-val mono-num">
                {alchemy.unlockedCount}
                <span className="hud-disc-total">/{alchemy.totalCount}</span>
              </div>
            </div>
          </div>
          <div className="progress-track compact">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </button>

        {/* Playback & Canvas Action Strip */}
        <div className="sim-controls-row">
          <button
            type="button"
            className={paused ? "ctrl-btn active" : "ctrl-btn"}
            onClick={() => this.togglePause()}
            title="Pause / Play (Space)"
          >
            {paused ? "▶ Play" : "❚❚ Pause"}
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => this.undo()}
            title="Undo Last Stroke (Z)"
          >
            ↶ Undo
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => this.clearCanvas()}
            title="Clear Canvas (R)"
          >
            Clear
          </button>
          <button
            type="button"
            className="ctrl-btn icon-only"
            onClick={() => this.toggleTheme()}
            title={
              darkMode
                ? "Switch to Classic Paper Canvas"
                : "Switch to Midnight Canvas"
            }
          >
            {darkMode ? "☾" : "☀"}
          </button>
        </div>

        {/* Brush Size Selector */}
        <div className="brush-bar">
          <span className="brush-label">BRUSH</span>
          <div className="brush-pills">
            {sizeMap.map((v, idx) => (
              <button
                type="button"
                key={idx}
                className={idx === size ? "brush-btn active" : "brush-btn"}
                onClick={(e) => this.setSize(e, idx)}
                title={`Brush ${sizeLabels[idx]} ([ or ])`}
              >
                <span
                  className="brush-dot"
                  style={{
                    width: `${4 + idx * 3}px`,
                    height: `${4 + idx * 3}px`,
                  }}
                />
              </button>
            ))}
          </div>
          <span className="brush-size-tag mono-num">{sizeLabels[size]}</span>
        </div>

        {/* Categorized Elements Palette */}
        <div className="palette-scroll">
          {ELEMENT_GROUPS.map((group) => {
            const items = ELEMENTS.filter((el) => el.category === group.id);
            return (
              <div key={group.id} className="palette-group">
                <div className="palette-group-label">{group.label}</div>
                <div className="palette-grid">
                  {items.map((el) => {
                    const isSelected = el.id === selectedElement;
                    const isRainbow = el.color === "rainbow";
                    return (
                      <button
                        type="button"
                        key={el.key}
                        className={isSelected ? "el-btn selected" : "el-btn"}
                        onClick={() => this.selectElement(el.id)}
                        onMouseEnter={() =>
                          this.setState({ hoveredElement: el.id })
                        }
                        onMouseLeave={() =>
                          this.setState({ hoveredElement: null })
                        }
                        style={
                          isSelected && !isRainbow
                            ? {
                                borderColor: el.color,
                                boxShadow: `0 0 0 1px ${el.color}55, inset 0 0 14px ${el.color}28`,
                              }
                            : undefined
                        }
                        title={`${el.name}: ${el.shortTip}`}
                      >
                        <span
                          className={
                            isRainbow ? "el-dot rainbow-dot" : "el-dot"
                          }
                          style={
                            isRainbow ? undefined : { backgroundColor: el.color }
                          }
                        />
                        <span className="el-name">{el.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Selected/Hovered Element Inspector */}
        <div className="element-inspector">
          <div className="inspector-head">
            <span
              className={
                inspected.color === "rainbow"
                  ? "el-dot rainbow-dot"
                  : "el-dot"
              }
              style={
                inspected.color === "rainbow"
                  ? undefined
                  : { backgroundColor: inspected.color }
              }
            />
            <span className="inspector-name">{inspected.name}</span>
            {inspected.shortcut && (
              <kbd className="inspector-kbd">{inspected.shortcut}</kbd>
            )}
          </div>
          <div className="inspector-tip">{inspected.shortTip}</div>
          <div className="inspector-combo">Tip: {inspected.comboHint}</div>
        </div>
      </div>
    );
  }
}

export { sizeMap, Index };
