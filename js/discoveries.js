import * as wasm from "../crate/pkg/sandtable_bg.wasm";
import { Species } from "../crate/pkg/sandtable";
import { WIND_ID } from "./elements";

const STORAGE_KEY = "sandspiel_owa_alchemy_v1";

const DISCOVERIES = [
  {
    id: "first_stroke",
    name: "First Creation",
    points: 50,
    hint: "Paint any element onto the canvas.",
    recipe: "Drag on canvas",
  },
  {
    id: "wildflower",
    name: "Wildflower Bloom",
    points: 150,
    hint: "Drop Seeds onto Sand and watch flowers sprout!",
    recipe: "Seed + Sand",
  },
  {
    id: "obsidian_forge",
    name: "Obsidian Forge",
    points: 200,
    hint: "Pour Water onto Lava to cool it into Stone.",
    recipe: "Lava + Water -> Stone",
  },
  {
    id: "oil_inferno",
    name: "Oil Inferno",
    points: 175,
    hint: "Ignite Oil with Fire or Lava for billowing smoke.",
    recipe: "Oil + Fire",
  },
  {
    id: "flash_freeze",
    name: "Flash Freeze",
    points: 150,
    hint: "Chill a pool of Water with Ice to watch it freeze.",
    recipe: "Ice + Water",
  },
  {
    id: "acid_melt",
    name: "Acid Bath",
    points: 175,
    hint: "Drip Acid onto Stone, Wood, or Sand to dissolve it.",
    recipe: "Acid + Matter",
  },
  {
    id: "powder_keg",
    name: "Powder Keg",
    points: 200,
    hint: "Spark explosive Dust or Gas with Fire or Lava.",
    recipe: "Dust / Gas + Fire",
  },
  {
    id: "cloner_fountain",
    name: "Infinite Fountain",
    points: 175,
    hint: "Touch any falling element to a Cloner to duplicate it forever.",
    recipe: "Cloner + Element",
  },
  {
    id: "rocket_launch",
    name: "Elemental Fireworks",
    points: 200,
    hint: "Drop a Rocket onto another element to launch a trail!",
    recipe: "Rocket + Element",
  },
  {
    id: "mite_feast",
    name: "Mite Colony",
    points: 150,
    hint: "Feed Mites with Dust, Plant, or Wood.",
    recipe: "Mite + Dust / Plant",
  },
  {
    id: "fungal_bloom",
    name: "Fungal Spread",
    points: 150,
    hint: "Grow Fungus over Wood, Sand, or Stone.",
    recipe: "Fungus + Surface",
  },
  {
    id: "wind_sculptor",
    name: "Wind Sculptor",
    points: 125,
    hint: "Use the Wind tool to sweep particles through the air.",
    recipe: "Wind tool",
  },
  {
    id: "elemental_palette",
    name: "Elemental Explorer",
    points: 200,
    hint: "Experiment with 8 or more different elements.",
    recipe: "8+ elements used",
  },
  {
    id: "living_ecosystem",
    name: "Master Alchemist",
    points: 350,
    hint: "Have 6+ distinct elements active together on the canvas.",
    recipe: "6+ active elements",
  },
];

const DISCOVERY_MAP = {};
DISCOVERIES.forEach((d) => {
  DISCOVERY_MAP[d.id] = d;
});

function createDiscoveryEngine({ universe, width, height, onUpdate, onUnlock }) {
  let unlocked = {};
  let bestScore = 0;
  let usedElements = {};
  let maxEcosystemVariety = 0;
  let active = false; // stays false until user starts playing / painting
  let prevCounts = null;
  let lastReportedScore = -1;

  // Load saved progress (synced across sessions via OWA save shim)
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (parsed.unlocked && typeof parsed.unlocked === "object") {
          unlocked = parsed.unlocked;
        }
        if (typeof parsed.bestScore === "number") {
          bestScore = parsed.bestScore;
        }
        if (parsed.usedElements && typeof parsed.usedElements === "object") {
          usedElements = parsed.usedElements;
        }
        if (typeof parsed.maxEcosystemVariety === "number") {
          maxEcosystemVariety = parsed.maxEcosystemVariety;
        }
      }
    }
  } catch (_) {}

  function computeScore() {
    let total = 0;
    DISCOVERIES.forEach((d) => {
      if (unlocked[d.id]) total += d.points;
    });
    const usedCount = Object.keys(usedElements).length;
    total += Math.min(19, usedCount) * 15;
    total += Math.min(12, maxEcosystemVariety) * 25;
    return total;
  }

  function persist() {
    const score = computeScore();
    if (score > bestScore) bestScore = score;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          unlocked,
          bestScore,
          usedElements,
          maxEcosystemVariety,
        })
      );
    } catch (_) {}
  }

  function submitScore(checkpoint) {
    const score = computeScore();
    if (score <= 0) return;
    if (checkpoint && score === lastReportedScore) return;
    lastReportedScore = score;
    if (typeof window !== "undefined" && window.OWA && typeof window.OWA.score === "function") {
      try {
        window.OWA.score(score, { unit: "pts", checkpoint: !!checkpoint });
      } catch (_) {}
    }
  }

  function getSnapshot() {
    const score = computeScore();
    if (score > bestScore) bestScore = score;
    return {
      score,
      bestScore,
      unlockedCount: Object.keys(unlocked).filter((k) => unlocked[k]).length,
      totalCount: DISCOVERIES.length,
      unlocked: Object.assign({}, unlocked),
      usedCount: Object.keys(usedElements).length,
    };
  }

  function unlock(id) {
    if (!active) return false;
    if (unlocked[id] || !DISCOVERY_MAP[id]) return false;
    unlocked[id] = true;
    persist();
    submitScore(true);
    const disc = DISCOVERY_MAP[id];
    if (onUnlock) onUnlock(disc, getSnapshot());
    if (onUpdate) onUpdate(getSnapshot());
    return true;
  }

  function setActive(val) {
    active = !!val;
    if (active) {
      prevCounts = null;
    }
  }

  function recordPaint(elementId) {
    active = true;
    let changed = false;

    if (!usedElements[elementId]) {
      usedElements[elementId] = true;
      changed = true;
    }

    unlock("first_stroke");

    if (elementId === WIND_ID) {
      unlock("wind_sculptor");
    }

    if (Object.keys(usedElements).length >= 8) {
      unlock("elemental_palette");
    }

    if (changed) {
      persist();
      submitScore(true);
      if (onUpdate) onUpdate(getSnapshot());
    }
  }

  function sampleUniverse() {
    if (!active || window.paused) return;

    const ptr = universe.cells();
    const cells = new Uint8Array(wasm.memory.buffer, ptr, width * height * 4);
    const counts = new Uint32Array(22);

    let burningOil = 0;
    let activeCloner = 0;
    let activeRocket = 0;
    let corrodingAcid = 0;
    let bloomingSeed = 0;

    // Stride by 2 in both x & y (25% of cells — ~33k reads, <0.25ms!)
    for (let x = 0; x < width; x += 2) {
      const colOffset = x * height;
      for (let y = 0; y < height; y += 2) {
        const idx = (colOffset + y) * 4;
        const sp = cells[idx];
        if (sp === 0) continue;
        if (sp < 22) counts[sp]++;

        const ra = cells[idx + 1];
        const rb = cells[idx + 2];

        if (sp === Species.Oil && rb > 1) burningOil++;
        else if (sp === Species.Cloner && rb > 0) activeCloner++;
        else if (sp === Species.Rocket && ra >= 1) activeRocket++;
        else if (sp === Species.Acid && ra < 140) corrodingAcid++;
        else if (sp === Species.Seed && rb > 0) bloomingSeed++;
      }
    }

    // Count distinct non-empty non-wall elements actively present
    let activeSpecies = 0;
    for (let s = 2; s < 20; s++) {
      if (counts[s] >= 4) activeSpecies++;
    }

    if (activeSpecies > maxEcosystemVariety && Object.keys(usedElements).length >= 2) {
      maxEcosystemVariety = activeSpecies;
      persist();
      submitScore(true);
      if (onUpdate) onUpdate(getSnapshot());
    }

    // Evaluate emergent reactions (only after player has interacted!)
    const used = usedElements;

    if (
      (used[Species.Seed] || used[Species.Plant] || used[Species.Water]) &&
      bloomingSeed >= 1 &&
      counts[Species.Plant] >= 12
    ) {
      unlock("wildflower");
    }

    if (
      prevCounts &&
      (used[Species.Lava] || used[Species.Water]) &&
      counts[Species.Lava] >= 2 &&
      counts[Species.Water] >= 2 &&
      counts[Species.Stone] > prevCounts[Species.Stone]
    ) {
      unlock("obsidian_forge");
    }

    if (burningOil >= 2) {
      unlock("oil_inferno");
    }

    if (
      prevCounts &&
      (used[Species.Ice] || used[Species.Water]) &&
      counts[Species.Ice] > prevCounts[Species.Ice] + 2 &&
      counts[Species.Water] >= 2
    ) {
      unlock("flash_freeze");
    }

    if (
      used[Species.Acid] &&
      (corrodingAcid >= 1 ||
        (prevCounts &&
          counts[Species.Acid] >= 2 &&
          (counts[Species.Sand] < prevCounts[Species.Sand] ||
            counts[Species.Stone] < prevCounts[Species.Stone] ||
            counts[Species.Wood] < prevCounts[Species.Wood] ||
            counts[Species.Plant] < prevCounts[Species.Plant])))
    ) {
      unlock("acid_melt");
    }

    if (
      prevCounts &&
      (used[Species.Dust] || used[Species.Gas] || used[Species.Fire] || used[Species.Lava]) &&
      counts[Species.Fire] >= 4 &&
      ((prevCounts[Species.Dust] > 3 && counts[Species.Dust] < prevCounts[Species.Dust]) ||
        (prevCounts[Species.Gas] > 3 && counts[Species.Gas] < prevCounts[Species.Gas]))
    ) {
      unlock("powder_keg");
    }

    if (activeCloner >= 1 && Object.keys(used).length >= 1) {
      unlock("cloner_fountain");
    }

    if (activeRocket >= 1) {
      unlock("rocket_launch");
    }

    if (
      used[Species.Mite] &&
      counts[Species.Mite] >= 2 &&
      (counts[Species.Dust] >= 2 ||
        counts[Species.Plant] >= 4 ||
        counts[Species.Wood] >= 4)
    ) {
      unlock("mite_feast");
    }

    if (
      prevCounts &&
      used[Species.Fungus] &&
      counts[Species.Fungus] > prevCounts[Species.Fungus] + 3
    ) {
      unlock("fungal_bloom");
    }

    if (activeSpecies >= 6 && Object.keys(used).length >= 3) {
      unlock("living_ecosystem");
    }

    prevCounts = counts;
  }

  const timer = window.setInterval(sampleUniverse, 500);

  return {
    setActive,
    recordPaint,
    submitFinalScore: () => submitScore(false),
    getSnapshot,
    destroy: () => window.clearInterval(timer),
  };
}

export { DISCOVERIES, createDiscoveryEngine };
