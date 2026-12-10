import { height, universe, width, notifyPaintAction } from "./index.js";
import { sizeMap } from "./components/ui";
import { getElementMeta } from "./elements";
import { unlockAudio, playPaintSound } from "./audio";

const canvas = document.getElementById("sand-canvas");
const cursorEl = document.getElementById("brush-cursor");

const eventDistance = (a, b) =>
  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

const norm = (a) => {
  const mag = Math.hypot(a.clientX, a.clientY) || 1;
  return { clientX: a.clientX / mag, clientY: a.clientY / mag };
};

const scale = (a, s) => ({
  clientX: a.clientX * s,
  clientY: a.clientY * s,
});

const add = (a, b) => ({
  clientX: a.clientX + b.clientX,
  clientY: a.clientY + b.clientY,
});

const sub = (a, b) => ({
  clientX: a.clientX - b.clientX,
  clientY: a.clientY - b.clientY,
});

let painting = false;
let lastPaint = null;
let repeat = null;
let lastHover = null;

function updateBrushCursor(clientX, clientY) {
  if (!cursorEl || !canvas || !window.UI || !window.UI.state) return;
  const rect = canvas.getBoundingClientRect();
  if (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  ) {
    cursorEl.style.opacity = "0";
    return;
  }

  const sizeIdx = window.UI.state.size;
  const brushUnits = sizeMap[sizeIdx] || 7;
  const pxScale = rect.width / width;
  const diameter = Math.max(8, brushUnits * pxScale);

  const meta = getElementMeta(window.UI.state.selectedElement);
  const borderCol = meta.color === "rainbow" ? "#f472b6" : meta.color;

  cursorEl.style.opacity = "1";
  cursorEl.style.width = `${diameter}px`;
  cursorEl.style.height = `${diameter}px`;
  cursorEl.style.transform = `translate3d(${clientX - rect.left - diameter / 2}px, ${
    clientY - rect.top - diameter / 2
  }px, 0)`;
  cursorEl.style.borderColor = borderCol;
}

function refreshBrushCursor() {
  if (lastHover) {
    updateBrushCursor(lastHover.clientX, lastHover.clientY);
  }
}

window.refreshBrushCursor = refreshBrushCursor;

canvas.addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  unlockAudio();
  window.stopboot = true;
  universe.push_undo();
  painting = true;
  clearInterval(repeat);
  repeat = window.setInterval(() => paint(event), 75);
  paint(event);
  lastPaint = { clientX: event.clientX, clientY: event.clientY };
  lastHover = { clientX: event.clientX, clientY: event.clientY };
  updateBrushCursor(event.clientX, event.clientY);
});

window.addEventListener("mouseup", () => {
  clearInterval(repeat);
  if (painting) {
    lastPaint = null;
    painting = false;
  }
});

canvas.addEventListener("mousemove", (event) => {
  lastHover = { clientX: event.clientX, clientY: event.clientY };
  updateBrushCursor(event.clientX, event.clientY);
  if (!painting) return;
  clearInterval(repeat);
  smoothPaint(event);
});

canvas.addEventListener("mouseleave", () => {
  clearInterval(repeat);
  lastPaint = null;
  lastHover = null;
  if (cursorEl) cursorEl.style.opacity = "0";
});

canvas.addEventListener(
  "wheel",
  (event) => {
    if (!window.UI || typeof window.UI.stepBrushSize !== "function") return;
    event.preventDefault();
    window.UI.stepBrushSize(event.deltaY < 0 ? 1 : -1);
    refreshBrushCursor();
  },
  { passive: false }
);

canvas.addEventListener(
  "touchstart",
  (event) => {
    unlockAudio();
    window.stopboot = true;
    universe.push_undo();
    if (event.cancelable) {
      event.preventDefault();
    }
    painting = true;
    const t0 = event.touches[0];
    lastPaint = t0 ? { clientX: t0.clientX, clientY: t0.clientY } : null;
    handleTouches(event);
  },
  { passive: false }
);

canvas.addEventListener(
  "touchend",
  (event) => {
    if (event.cancelable) {
      event.preventDefault();
    }
    lastPaint = null;
    painting = false;
    clearInterval(repeat);
  },
  { passive: false }
);

canvas.addEventListener(
  "touchmove",
  (event) => {
    if (!window.paused && event.cancelable) {
      event.preventDefault();
    }
    clearInterval(repeat);
    handleTouches(event);
  },
  { passive: false }
);

function smoothPaint(event) {
  clearInterval(repeat);
  const point = { clientX: event.clientX, clientY: event.clientY };
  repeat = window.setInterval(() => paint(point), 75);
  if (!painting || !window.UI || !window.UI.state) {
    return;
  }
  const size = sizeMap[window.UI.state.size] || 7;
  let i = 0;
  const step = Math.max(size / 5, 1.5);
  if (lastPaint) {
    while (eventDistance(point, lastPaint) > step) {
      const d = eventDistance(point, lastPaint);
      lastPaint = add(
        lastPaint,
        scale(norm(sub(lastPaint, point)), -Math.min(step, d))
      );
      i++;
      if (i > 400) break;
      paint(lastPaint);
    }
  }
  paint(point);
  lastPaint = point;
}

const handleTouches = (event) => {
  const touches = Array.from(event.touches);
  if (touches.length === 1) {
    smoothPaint(touches[0]);
  } else {
    touches.forEach(paint);
  }
};

const paint = (event) => {
  if (!painting || !window.UI || !window.UI.state) {
    return;
  }
  const boundingRect = canvas.getBoundingClientRect();
  if (boundingRect.width <= 0 || boundingRect.height <= 0) return;

  const x = Math.max(
    0,
    Math.min(
      Math.floor(((event.clientX - boundingRect.left) / boundingRect.width) * width),
      width - 1
    )
  );
  const y = Math.max(
    0,
    Math.min(
      Math.floor(((event.clientY - boundingRect.top) / boundingRect.height) * height),
      height - 1
    )
  );

  const selectedElement = window.UI.state.selectedElement;
  const sizeIdx = window.UI.state.size;

  playPaintSound(selectedElement, sizeIdx);
  notifyPaintAction(selectedElement);

  if (selectedElement < 0) return;
  universe.paint(x, y, sizeMap[sizeIdx], selectedElement);
};
