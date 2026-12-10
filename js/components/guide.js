import React from "react";
import { ELEMENTS, ELEMENT_GROUPS } from "../elements";
import { DISCOVERIES } from "../discoveries";
import { playClick } from "../audio";

const SHORTCUTS = [
  { keys: "Space", desc: "Pause / resume simulation" },
  { keys: "Z / Cmd+Z", desc: "Undo last brush stroke" },
  { keys: "R", desc: "Clear canvas" },
  { keys: "[  ] / Scroll", desc: "Decrease / increase brush size" },
  { keys: "1 – 9", desc: "Quick-select popular elements" },
  { keys: "E / 0", desc: "Select Eraser / Wind tool" },
  { keys: "M", desc: "Mute / unmute sound effects" },
  { keys: "F", desc: "Toggle fullscreen" },
  { keys: "H / ?", desc: "Open Alchemy Guide" },
  { keys: "Esc", desc: "Open Menu / close panel" },
];

class AlchemyGuide extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      tab: props.initialTab || "discoveries",
    };
  }

  componentDidUpdate(prevProps) {
    if (
      this.props.initialTab &&
      this.props.initialTab !== prevProps.initialTab
    ) {
      this.setState({ tab: this.props.initialTab });
    }
  }

  setTab(tab) {
    playClick();
    this.setState({ tab });
  }

  render() {
    const { alchemy, onClose, onSelectElement, onRestartTutorial } = this.props;
    const { tab } = this.state;
    const unlockedMap = (alchemy && alchemy.unlocked) || {};
    const unlockedCount = (alchemy && alchemy.unlockedCount) || 0;
    const totalCount = DISCOVERIES.length;
    const pct = Math.round((unlockedCount / totalCount) * 100);

    return (
      <div
        className="modal-backdrop"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="guide-modal" role="dialog" aria-label="Alchemy Guide">
          <div className="guide-header">
            <div>
              <div className="guide-eyebrow">SANDSPIEL STUDIO</div>
              <h2 className="guide-title">Alchemy Guide &amp; Recipes</h2>
            </div>
            <button
              type="button"
              className="icon-btn close-btn"
              onClick={onClose}
              aria-label="Close guide"
            >
              ✕
            </button>
          </div>

          <div className="guide-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "discoveries"}
              className={
                tab === "discoveries" ? "guide-tab active" : "guide-tab"
              }
              onClick={() => this.setTab("discoveries")}
            >
              Discoveries{" "}
              <span className="tab-pill">
                {unlockedCount}/{totalCount}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "elements"}
              className={tab === "elements" ? "guide-tab active" : "guide-tab"}
              onClick={() => this.setTab("elements")}
            >
              Elements <span className="tab-pill">{ELEMENTS.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "controls"}
              className={tab === "controls" ? "guide-tab active" : "guide-tab"}
              onClick={() => this.setTab("controls")}
            >
              Controls
            </button>
          </div>

          <div className="guide-body">
            {tab === "discoveries" && (
              <div>
                <div className="guide-progress-bar-wrap">
                  <div className="guide-progress-meta">
                    <span>
                      Alchemy Progress: <strong>{unlockedCount}</strong> of{" "}
                      <strong>{totalCount}</strong> unlocked
                    </span>
                    <span className="mono-num">
                      {(alchemy && alchemy.score) || 0} pts
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="discovery-grid">
                  {DISCOVERIES.map((d) => {
                    const isUnlocked = !!unlockedMap[d.id];
                    return (
                      <div
                        key={d.id}
                        className={
                          isUnlocked
                            ? "discovery-card unlocked"
                            : "discovery-card locked"
                        }
                      >
                        <div className="discovery-card-top">
                          <span className="discovery-badge">
                            {isUnlocked ? "✓" : "?"}
                          </span>
                          <span className="discovery-name">{d.name}</span>
                          <span className="discovery-pts mono-num">
                            +{d.points}
                          </span>
                        </div>
                        <div className="discovery-hint">{d.hint}</div>
                        <div className="discovery-recipe">
                          {isUnlocked ? d.recipe : `Hint: ${d.recipe}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === "elements" && (
              <div className="elements-guide-wrap">
                {ELEMENT_GROUPS.map((group) => {
                  const items = ELEMENTS.filter(
                    (el) => el.category === group.id
                  );
                  return (
                    <div key={group.id} className="guide-group">
                      <div className="guide-group-title">{group.label}</div>
                      <div className="elements-guide-grid">
                        {items.map((el) => (
                          <button
                            type="button"
                            key={el.key}
                            className="element-guide-card"
                            onClick={() => {
                              playClick();
                              onSelectElement(el.id);
                              onClose();
                            }}
                          >
                            <div className="eg-head">
                              <span
                                className={
                                  el.color === "rainbow"
                                    ? "el-dot rainbow-dot"
                                    : "el-dot"
                                }
                                style={
                                  el.color === "rainbow"
                                    ? undefined
                                    : { backgroundColor: el.color }
                                }
                              />
                              <span className="eg-name">{el.name}</span>
                              {el.shortcut && (
                                <kbd className="eg-kbd">{el.shortcut}</kbd>
                              )}
                            </div>
                            <div className="eg-tip">{el.shortTip}</div>
                            <div className="eg-combo">{el.comboHint}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "controls" && (
              <div className="controls-guide-wrap">
                <div className="shortcut-grid">
                  {SHORTCUTS.map((s) => (
                    <div key={s.keys} className="shortcut-row">
                      <kbd className="shortcut-kbd">{s.keys}</kbd>
                      <span className="shortcut-desc">{s.desc}</span>
                    </div>
                  ))}
                </div>

                <div className="guide-actions-bar">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      playClick();
                      onClose();
                      onRestartTutorial();
                    }}
                  >
                    Replay Interactive Tutorial
                  </button>
                </div>

                <div className="guide-credits">
                  <strong>Sandspiel</strong> — Created by Max Bittker (MIT
                  License). Falling-sand cellular automaton in Rust/WebAssembly
                  coupled with WebGL Navier-Stokes fluid dynamics. Polished for
                  Open Web Arcade.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
}

export default AlchemyGuide;
