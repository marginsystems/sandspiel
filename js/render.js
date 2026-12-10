const reglBuilder = require("regl");
import * as wasm from "../crate/pkg/sandtable_bg.wasm";
const memory = wasm.memory;

let fsh = require("./glsl/sand.glsl");
let vsh = require("./glsl/sandVertex.glsl");

let startWebGL = ({ canvas, universe, isSnapshot = false }) => {
  const regl = reglBuilder({
    canvas,
    attributes: {
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: isSnapshot,
    },
  });

  const width = universe.width();
  const height = universe.height();
  let cell_pointer = universe.cells();
  let cells = new Uint8Array(memory.buffer, cell_pointer, width * height * 4);
  // Column-major WASM layout (x * height + y): inner axis (tex width) = height, outer (tex height) = width
  const dataTexture = regl.texture({
    width: height,
    height: width,
    data: cells,
  });

  let drawSand = regl({
    frag: fsh,
    uniforms: {
      t: ({ tick }) => tick,
      data: () => {
        cell_pointer = universe.cells();
        cells = new Uint8Array(memory.buffer, cell_pointer, width * height * 4);
        return dataTexture({ width: height, height: width, data: cells });
      },
      resolution: ({ viewportWidth, viewportHeight }) => [
        viewportWidth,
        viewportHeight,
      ],
      dpi: Math.max(1, window.devicePixelRatio || 1) * 2,
      isSnapshot,
      darkMode: () => (window.sandDarkMode ? 1.0 : 0.0),
    },
    vert: vsh,
    attributes: {
      position: [
        [-1, 4],
        [-1, -1],
        [4, -1],
      ],
    },
    count: 3,
  });

  return () => {
    regl.poll();
    drawSand();
  };
};

let snapshot = (universe) => {
  let canvas = document.createElement("canvas");
  canvas.width = Math.floor(universe.width() / 2);
  canvas.height = Math.floor(universe.height() / 2);
  let render = startWebGL({ universe, canvas, isSnapshot: true });
  render();
  return canvas.toDataURL("image/png");
};

export { startWebGL, snapshot };
