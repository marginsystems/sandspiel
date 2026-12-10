import { width, height } from "./index";

function updateCanvasLayout() {
  const stageWrap = document.getElementById("stage-wrap");
  const frame = document.getElementById("canvas-frame");
  if (!stageWrap || !frame || !width || !height) return;

  const rect = stageWrap.getBoundingClientRect();
  const isCompact = window.innerWidth <= 820 || window.innerHeight > window.innerWidth;
  const pad = isCompact ? 10 : 18;
  const availW = Math.max(120, rect.width - pad);
  const availH = Math.max(120, rect.height - pad);

  const aspect = width / height;
  let targetW = availW;
  let targetH = targetW / aspect;

  if (targetH > availH) {
    targetH = availH;
    targetW = targetH * aspect;
  }

  frame.style.width = `${Math.floor(targetW)}px`;
  frame.style.height = `${Math.floor(targetH)}px`;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", updateCanvasLayout);
} else {
  requestAnimationFrame(updateCanvasLayout);
}

window.addEventListener("resize", updateCanvasLayout);
document.addEventListener("fullscreenchange", () => {
  setTimeout(updateCanvasLayout, 40);
});

if (typeof ResizeObserver !== "undefined") {
  const observe = () => {
    const stageWrap = document.getElementById("stage-wrap");
    if (!stageWrap) return;
    const ro = new ResizeObserver(updateCanvasLayout);
    ro.observe(stageWrap);
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observe);
  } else {
    observe();
  }
}

export { updateCanvasLayout };
