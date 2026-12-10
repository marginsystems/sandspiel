import { Species } from "../crate/pkg/sandtable";

const PRESETS = [
  {
    id: "garden",
    name: "Wildflower Garden",
    tagline: "Golden dunes, twin ponds & blooming flowers",
    accent: "#4ade80",
  },
  {
    id: "volcano",
    name: "Volcano Caldera",
    tagline: "Molten crater & water basins ready to forge stone",
    accent: "#ff6b4a",
  },
  {
    id: "waterfall",
    name: "Cloner Waterfall",
    tagline: "Endless mountain spring, wooden bridge & hanging vines",
    accent: "#4da3ff",
  },
  {
    id: "fireworks",
    name: "Alchemy Lab",
    tagline: "Rockets, rainbow dust & fuel chambers primed for a spark",
    accent: "#f472b6",
  },
  {
    id: "blank",
    name: "Blank Canvas",
    tagline: "Clean empty studio for pure freehand creation",
    accent: "#94a3b8",
  },
];

function paintLine(u, x0, y0, x1, y1, size, species) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, size * 0.45)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    u.paint(
      Math.round(x0 + (x1 - x0) * t),
      Math.round(y0 + (y1 - y0) * t),
      size,
      species
    );
  }
}

let activePresetToken = 0;

function cancelPresetAnimation() {
  activePresetToken++;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadPreset(presetId, { universe, width, height, resetFn, animated = false }) {
  window.stopboot = true;
  resetFn();
  const token = ++activePresetToken;
  universe.flush_undos();

  if (presetId === "blank") {
    universe.push_undo();
    return;
  }

  if (presetId === "garden") {
    // Rolling sand hills across the full widescreen floor
    for (let x = 6; x <= width - 6; x += 8) {
      if (token !== activePresetToken) return;
      const hill =
        Math.sin(x / (width * 0.085)) * 12 + Math.cos(x / (width * 0.04)) * 5;
      universe.paint(
        x,
        Math.floor(height - 26 + hill),
        15 + (x % 7),
        Species.Sand
      );
      if (animated) await sleep(6);
    }
    // Gentle side pools of water
    for (let i = 0; i < 6; i++) {
      universe.paint(Math.floor(width * 0.14) + i * 7, height - 52, 12, Species.Water);
      universe.paint(Math.floor(width * 0.86) - i * 7, height - 52, 12, Species.Water);
    }
    // Scatter flower seeds right above the dunes so colorful blooms sprout fast
    const seedCount = Math.max(7, Math.floor(width / 46));
    for (let i = 0; i < seedCount; i++) {
      if (token !== activePresetToken) return;
      const sx = Math.floor(
        width * 0.12 + (i / (seedCount - 1)) * width * 0.76
      );
      const sy = Math.floor(height - 54 - (i % 3) * 14);
      universe.paint(sx, sy, 6, Species.Seed);
      if (animated) await sleep(45);
    }
    // Gently pre-settle a few ticks so flowers begin sprouting right away
    for (let t = 0; t < 28; t++) {
      if (token !== activePresetToken) return;
      universe.tick();
    }
    universe.push_undo();
    return;
  }

  if (presetId === "volcano") {
    const cx = Math.floor(width * 0.5);
    const baseY = height - 6;
    const peakY = Math.floor(height * 0.38);
    const halfBase = Math.floor(width * 0.25);

    // Sculpt volcanic cone out of Wall & Stone
    for (let y = peakY; y <= baseY; y += 3) {
      const p = (y - peakY) / (baseY - peakY);
      const spread = Math.floor(14 + p * halfBase);
      universe.paint(cx - spread, y, 12, Species.Wall);
      universe.paint(cx + spread, y, 12, Species.Wall);
      if (p > 0.25) {
        universe.paint(cx - spread - 9, y + 2, 10, Species.Stone);
        universe.paint(cx + spread + 9, y + 2, 10, Species.Stone);
      }
    }
    // Inner magma basin floor
    paintLine(universe, cx - halfBase + 8, baseY - 12, cx + halfBase - 8, baseY - 12, 12, Species.Wall);

    // Fill crater with bubbling Lava + a small Lava Cloner at the core
    for (let y = peakY + 26; y <= baseY - 26; y += 12) {
      const p = (y - peakY) / (baseY - peakY);
      const inner = Math.max(6, Math.floor(p * halfBase * 0.55));
      paintLine(universe, cx - inner, y, cx + inner, y, 14, Species.Lava);
    }
    universe.paint(cx, baseY - 34, 6, Species.Cloner);
    universe.paint(cx, baseY - 42, 8, Species.Lava);

    // Side water basins so lava overflow forges obsidian Stone!
    paintLine(universe, 12, baseY - 4, Math.floor(width * 0.2), baseY - 4, 10, Species.Sand);
    paintLine(universe, Math.floor(width * 0.8), baseY - 4, width - 12, baseY - 4, 10, Species.Sand);
    for (let x = 22; x < width * 0.21; x += 10) {
      universe.paint(x, baseY - 24, 14, Species.Water);
    }
    for (let x = Math.floor(width * 0.79); x < width - 22; x += 10) {
      universe.paint(x, baseY - 24, 14, Species.Water);
    }
    // A few lush trees on the far edges
    universe.paint(Math.floor(width * 0.08), baseY - 34, 6, Species.Seed);
    universe.paint(Math.floor(width * 0.92), baseY - 34, 6, Species.Seed);
    universe.push_undo();
    return;
  }

  if (presetId === "waterfall") {
    // High cliff ledge on left with infinite Water Cloner spring (water drops directly onto Cloner to activate it!)
    paintLine(universe, 6, Math.floor(height * 0.28), Math.floor(width * 0.26), Math.floor(height * 0.32), 10, Species.Wall);
    universe.paint(Math.floor(width * 0.11), Math.floor(height * 0.19), 9, Species.Cloner);
    universe.paint(Math.floor(width * 0.11), Math.floor(height * 0.12), 12, Species.Water);
    universe.paint(Math.floor(width * 0.11), Math.floor(height * 0.17), 10, Species.Water);

    // Mid cascade ledges
    paintLine(universe, Math.floor(width * 0.26), Math.floor(height * 0.52), Math.floor(width * 0.48), Math.floor(height * 0.56), 9, Species.Wall);
    paintLine(universe, Math.floor(width * 0.52), Math.floor(height * 0.68), Math.floor(width * 0.76), Math.floor(height * 0.64), 9, Species.Wood);

    // Lush hanging greenery along the ledges
    paintLine(universe, Math.floor(width * 0.28), Math.floor(height * 0.48), Math.floor(width * 0.44), Math.floor(height * 0.52), 7, Species.Plant);
    paintLine(universe, Math.floor(width * 0.56), Math.floor(height * 0.62), Math.floor(width * 0.72), Math.floor(height * 0.59), 7, Species.Plant);

    // Sandy riverbed & right island with seeds
    paintLine(universe, 6, height - 14, width - 6, height - 14, 18, Species.Sand);
    paintLine(universe, Math.floor(width * 0.76), height - 30, width - 12, height - 42, 16, Species.Sand);
    universe.paint(Math.floor(width * 0.84), height - 70, 6, Species.Seed);
    universe.paint(Math.floor(width * 0.91), height - 76, 6, Species.Seed);
    universe.push_undo();
    return;
  }

  if (presetId === "fireworks") {
    // Three Alchemy launch silos across the bottom
    const bays = [0.22, 0.5, 0.78];
    const floorY = height - 14;
    const siloH = Math.floor(height * 0.26);

    bays.forEach((ratio, idx) => {
      const bx = Math.floor(width * ratio);
      const hw = Math.floor(width * 0.085);
      // Wall U-shaped launcher bay
      paintLine(universe, bx - hw, floorY - siloH, bx - hw, floorY, 7, Species.Wall);
      paintLine(universe, bx + hw, floorY - siloH, bx + hw, floorY, 7, Species.Wall);
      paintLine(universe, bx - hw, floorY, bx + hw, floorY, 8, Species.Wall);

      if (idx === 0) {
        // Bay 1: Rainbow Dust + Oil fuse
        paintLine(universe, bx - hw + 10, floorY - 22, bx + hw - 10, floorY - 22, 16, Species.Dust);
        paintLine(universe, bx - hw + 10, floorY - 40, bx + hw - 10, floorY - 40, 12, Species.Oil);
      } else if (idx === 1) {
        // Bay 2: Rockets resting on Dust + Sand
        paintLine(universe, bx - hw + 10, floorY - 18, bx + hw - 10, floorY - 18, 14, Species.Dust);
        universe.paint(bx - 12, floorY - 46, 5, Species.Rocket);
        universe.paint(bx, floorY - 52, 5, Species.Rocket);
        universe.paint(bx + 12, floorY - 46, 5, Species.Rocket);
      } else {
        // Bay 3: Explosive Gas pocket capped by Wood
        paintLine(universe, bx - hw + 10, floorY - 26, bx + hw - 10, floorY - 26, 18, Species.Gas);
        paintLine(universe, bx - hw + 4, floorY - siloH + 4, bx + hw - 4, floorY - siloH + 4, 6, Species.Wood);
      }
    });

    // Overhead rainbow dust clouds ready for ignition
    paintLine(universe, Math.floor(width * 0.32), Math.floor(height * 0.24), Math.floor(width * 0.68), Math.floor(height * 0.24), 7, Species.Wood);
    paintLine(universe, Math.floor(width * 0.36), Math.floor(height * 0.17), Math.floor(width * 0.64), Math.floor(height * 0.17), 12, Species.Dust);
    universe.push_undo();
  }
}

export { PRESETS, loadPreset, cancelPresetAnimation };
