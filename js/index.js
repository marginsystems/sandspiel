import "./api";
import { Universe } from "../crate/pkg";

import { startWebGL } from "./render";
import { startFluid } from "./fluid";
import { loadPreset, cancelPresetAnimation } from "./presets";
import { createDiscoveryEngine } from "./discoveries";
import { unlockAudio, playDiscovery } from "./audio";

// Default canvas lighting: Midnight Studio (darkMode = true), toggleable to Classic Paper
const THEME_STORAGE_KEY = "sandspiel_owa_theme_v1";
let savedDark = true;
try {
  const raw = localStorage.getItem(THEME_STORAGE_KEY);
  if (raw === "paper") savedDark = false;
} catch (_) {}
window.sandDarkMode = savedDark;

// Pick crisp widescreen resolution on desktop/landscape, balanced portrait on phones
const isPortraitPhone =
  window.innerWidth < 720 && window.innerHeight > window.innerWidth;
const width = isPortraitPhone ? 300 : 440;
const height = isPortraitPhone ? 320 : 300;

const universe = Universe.new(width, height);
window.u = universe;

const canvas = document.getElementById("sand-canvas");
const dpr = Math.min(2, Math.max(1, Math.ceil(window.devicePixelRatio || 1)));
canvas.width = width * dpr;
canvas.height = height * dpr;

document.getElementById("background").addEventListener(
  "touchmove",
  (e) => {
    if (!window.paused && e.cancelable && e.target === canvas) {
      e.preventDefault();
    }
  },
  { passive: false }
);

const fluid = startFluid({ universe });
const drawSand = startWebGL({ canvas, universe });

let fpsSamples = [];
let lastFrameTs = performance.now();
window.currentFps = 60;

const renderLoop = () => {
  const now = performance.now();
  const dt = now - lastFrameTs;
  lastFrameTs = now;
  if (dt > 0) {
    fpsSamples.push(1000 / dt);
    if (fpsSamples.length > 24) fpsSamples.shift();
    let sum = 0;
    for (let i = 0; i < fpsSamples.length; i++) sum += fpsSamples[i];
    window.currentFps = Math.round(sum / fpsSamples.length);
  }

  if (!window.paused) {
    universe.tick();
    fluid.update();
  } else {
    fluid.renderDisplay();
  }
  drawSand();

  window.animationId = requestAnimationFrame(renderLoop);
};
renderLoop();

function reset() {
  cancelPresetAnimation();
  universe.reset();
  fluid.reset();
  fluid.update();
  fluid.reset();
  fluid.update();
}

function setCanvasTheme(dark) {
  window.sandDarkMode = !!dark;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, window.sandDarkMode ? "dark" : "paper");
  } catch (_) {}
  fluid.renderDisplay();
  drawSand();
}

function loadWorldPreset(presetId, animated) {
  return loadPreset(presetId, {
    universe,
    width,
    height,
    resetFn: reset,
    animated: !!animated,
  });
}

// Alchemy Discovery & Score Engine wired into window.OWA.score
const discoveryEngine = createDiscoveryEngine({
  universe,
  width,
  height,
  onUpdate: (snapshot) => {
    if (window.UI && typeof window.UI.handleAlchemyUpdate === "function") {
      window.UI.handleAlchemyUpdate(snapshot);
    }
  },
  onUnlock: (discovery, snapshot) => {
    playDiscovery();
    if (window.UI && typeof window.UI.handleDiscoveryUnlock === "function") {
      window.UI.handleDiscoveryUnlock(discovery, snapshot);
    }
  },
});

function notifyPaintAction(elementId) {
  discoveryEngine.recordPaint(elementId);
  if (window.UI && typeof window.UI.handleUserPainted === "function") {
    window.UI.handleUserPainted(elementId);
  }
}

// Boot the live animated garden scene behind the Title Menu
loadWorldPreset("garden", true);

// Unlock audio on first interaction anywhere
window.addEventListener("pointerdown", unlockAudio, { once: true });
window.addEventListener("keydown", unlockAudio, { once: true });

// Import layout, painting, and React UI
import { updateCanvasLayout } from "./layout";
import "./paint";
import { mountApp } from "./app";

mountApp();
requestAnimationFrame(updateCanvasLayout);

export {
  canvas,
  width,
  height,
  universe,
  reset,
  setCanvasTheme,
  loadWorldPreset,
  discoveryEngine,
  notifyPaintAction,
};
