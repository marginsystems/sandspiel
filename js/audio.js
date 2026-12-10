import { getElementMeta } from "./elements";

const STORAGE_KEY = "sandspiel_owa_muted_v1";

let ctx = null;
let masterGain = null;
let noiseBuffer = null;

let userMuted = false;
let owaMuted = false;
let owaLevel = 0.8;
let lastPaintSoundAt = 0;
let listeners = [];

try {
  userMuted = localStorage.getItem(STORAGE_KEY) === "1";
} catch (_) {
  userMuted = false;
}

// Read initial OWA host volume seed if present in window.name
try {
  if (typeof window !== "undefined" && window.name) {
    const parsed = JSON.parse(window.name);
    if (parsed && typeof parsed === "object") {
      if (typeof parsed.owaVolume === "number") {
        owaLevel = Math.max(0, Math.min(1, parsed.owaVolume));
      }
      if (typeof parsed.owaMuted === "boolean") {
        owaMuted = parsed.owaMuted;
      }
    }
  }
} catch (_) {}

function effectiveGain() {
  if (userMuted || owaMuted) return 0;
  return Math.max(0, Math.min(1, owaLevel)) * 0.32;
}

function applyGain() {
  if (!ctx || !masterGain) return;
  const now = ctx.currentTime;
  try {
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(effectiveGain(), now, 0.02);
  } catch (_) {
    masterGain.gain.value = effectiveGain();
  }
}

function notify() {
  const muted = isMuted();
  listeners.forEach((fn) => {
    try {
      fn(muted);
    } catch (_) {}
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("message", (event) => {
    const data = event && event.data;
    if (!data || data.owa !== "volume") return;
    if (typeof data.level === "number") {
      owaLevel = Math.max(0, Math.min(1, data.level));
    }
    if (typeof data.muted === "boolean") {
      owaMuted = data.muted;
    }
    applyGain();
    notify();
  });
}

function ensureContext() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = effectiveGain();
      masterGain.connect(ctx.destination);

      // Build 0.8s white noise buffer once for granular / wind / crackle foley
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.8);
      noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch (_) {
      ctx = null;
      return null;
    }
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  applyGain();
  return ctx;
}

function unlockAudio() {
  ensureContext();
}

function isMuted() {
  return userMuted || owaMuted;
}

function setMuted(muted) {
  userMuted = !!muted;
  try {
    localStorage.setItem(STORAGE_KEY, userMuted ? "1" : "0");
  } catch (_) {}
  applyGain();
  notify();
}

function toggleMuted() {
  if (!userMuted && owaMuted) {
    // Allow local override if user explicitly clicks unmute inside game
    owaMuted = false;
    setMuted(false);
  } else {
    setMuted(!userMuted);
  }
  if (!isMuted()) {
    ensureContext();
    playClick();
  }
  return isMuted();
}

function onMuteChange(fn) {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}

function playNoiseBurst({ freq, q, dur, vol, type = "bandpass", freqEnd }) {
  const c = ensureContext();
  if (!c || !noiseBuffer || effectiveGain() <= 0) return;

  const now = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const offset = Math.random() * Math.max(0.01, noiseBuffer.duration - dur - 0.02);

  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, now);
  if (freqEnd) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
  }
  filter.Q.value = q || 1.2;

  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + Math.min(0.012, dur * 0.25));
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  src.connect(filter);
  filter.connect(env);
  env.connect(masterGain);

  src.start(now, offset, dur + 0.01);
}

function playTone({ freq, freqEnd, dur, vol, wave = "sine", delay = 0 }) {
  const c = ensureContext();
  if (!c || effectiveGain() <= 0) return;

  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
  }

  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + Math.min(0.01, dur * 0.2));
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(env);
  env.connect(masterGain);

  osc.start(now);
  osc.stop(now + dur + 0.02);
}

const PENTATONIC = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

function playPaintSound(elementId, brushIdx) {
  if (effectiveGain() <= 0) return;
  const now = performance.now();
  const meta = getElementMeta(elementId);
  const group = meta.soundGroup || "sand";

  const minGap =
    group === "wind" ? 110 : group === "fire" ? 75 : group === "organic" ? 95 : 65;
  if (now - lastPaintSoundAt < minGap) return;
  lastPaintSoundAt = now;

  const sizeScale = 0.72 + Math.min(4, brushIdx || 2) * 0.1;

  if (group === "sand") {
    playNoiseBurst({
      freq: 2000 + Math.random() * 1400,
      q: 1.8,
      dur: 0.042,
      vol: 0.16 * sizeScale,
    });
  } else if (group === "water") {
    const base = 460 + Math.random() * 380;
    playTone({
      freq: base,
      freqEnd: base * (1.28 + Math.random() * 0.25),
      dur: 0.055,
      vol: 0.13 * sizeScale,
      wave: "sine",
    });
  } else if (group === "acid") {
    playNoiseBurst({
      freq: 3600 + Math.random() * 1800,
      q: 3.2,
      dur: 0.048,
      vol: 0.15 * sizeScale,
    });
    playTone({
      freq: 920 + Math.random() * 480,
      freqEnd: 520,
      dur: 0.04,
      vol: 0.07 * sizeScale,
      wave: "triangle",
    });
  } else if (group === "solid") {
    playTone({
      freq: 175 + Math.random() * 90,
      freqEnd: 95,
      dur: 0.042,
      vol: 0.17 * sizeScale,
      wave: "triangle",
    });
  } else if (group === "ice") {
    const f = 1350 + Math.random() * 750;
    playTone({
      freq: f,
      freqEnd: f * 1.06,
      dur: 0.07,
      vol: 0.09 * sizeScale,
      wave: "sine",
    });
  } else if (group === "organic") {
    const note = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
    playTone({
      freq: note,
      freqEnd: note * 1.02,
      dur: 0.085,
      vol: 0.11 * sizeScale,
      wave: "sine",
    });
  } else if (group === "fire") {
    playNoiseBurst({
      freq: 520 + Math.random() * 680,
      freqEnd: 240,
      q: 1.1,
      dur: 0.068,
      vol: 0.2 * sizeScale,
    });
    if (Math.random() > 0.55) {
      playTone({
        freq: 1600 + Math.random() * 900,
        freqEnd: 700,
        dur: 0.025,
        vol: 0.06,
        wave: "triangle",
      });
    }
  } else if (group === "wind") {
    playNoiseBurst({
      freq: 380 + Math.random() * 320,
      freqEnd: 780 + Math.random() * 240,
      q: 2.0,
      dur: 0.12,
      vol: 0.17 * sizeScale,
    });
  } else if (group === "arcane") {
    const base = 520 + Math.random() * 360;
    playTone({
      freq: base,
      freqEnd: base * 1.5,
      dur: 0.08,
      vol: 0.1 * sizeScale,
      wave: "triangle",
    });
  } else if (group === "erase") {
    playNoiseBurst({
      freq: 900,
      freqEnd: 420,
      q: 0.9,
      dur: 0.04,
      vol: 0.1 * sizeScale,
    });
  }
}

function playClick() {
  playTone({
    freq: 560,
    freqEnd: 380,
    dur: 0.032,
    vol: 0.12,
    wave: "triangle",
  });
}

function playUndo() {
  playTone({
    freq: 440,
    freqEnd: 280,
    dur: 0.085,
    vol: 0.13,
    wave: "sine",
  });
}

function playReset() {
  playNoiseBurst({
    freq: 1400,
    freqEnd: 320,
    q: 1.2,
    dur: 0.16,
    vol: 0.18,
  });
}

function playPreset() {
  playTone({ freq: 392, dur: 0.11, vol: 0.12, wave: "sine", delay: 0 });
  playTone({ freq: 523.25, dur: 0.14, vol: 0.13, wave: "sine", delay: 0.06 });
}

function playTutorialStep() {
  playTone({ freq: 523.25, dur: 0.1, vol: 0.14, wave: "sine", delay: 0 });
  playTone({ freq: 659.25, dur: 0.14, vol: 0.14, wave: "sine", delay: 0.065 });
}

function playDiscovery() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone({
      freq: n,
      dur: idx === notes.length - 1 ? 0.32 : 0.14,
      vol: 0.15,
      wave: "sine",
      delay: idx * 0.065,
    });
  });
}

export {
  unlockAudio,
  isMuted,
  setMuted,
  toggleMuted,
  onMuteChange,
  playPaintSound,
  playClick,
  playUndo,
  playReset,
  playPreset,
  playTutorialStep,
  playDiscovery,
};
