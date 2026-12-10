precision highp float;
uniform float t;
uniform float dpi;
uniform vec2 resolution;
uniform bool isSnapshot;
uniform float darkMode;
uniform sampler2D data;

varying vec2 uv;

// clang-format off
#pragma glslify: hsv2rgb = require('glsl-hsv2rgb')
#pragma glslify: snoise3 = require(glsl-noise/simplex/3d)
#pragma glslify: snoise2 = require(glsl-noise/simplex/2d)
#pragma glslify: random = require(glsl-random)

// clang-format on

void main() {
  vec3 color;

  vec2 textCoord = ((uv * vec2(0.5, -0.5)) + vec2(0.5)).yx;
  vec4 cellData = texture2D(data, textCoord);
  int type = int((cellData.r * 255.) + 0.1);
  float hue = 0.0;
  float saturation = 0.6;
  float lightness = 0.3 + cellData.g * 0.5;
  float noise = snoise3(vec3(floor(uv * resolution / dpi), t * 0.05));
  float a = 1.0;

  if (type == 0) {
    if (isSnapshot) {
      if (darkMode > 0.5) {
        gl_FragColor = vec4(0.082, 0.098, 0.138, 1.0);
      } else {
        gl_FragColor = vec4(0.95, 0.91, 0.90, 1.0);
      }
      return;
    }
    if (darkMode > 0.5) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
      return;
    }
    hue = 0.0;
    saturation = 0.1;
    lightness = 0.1;
    a = 0.08;
  } else if (type == 1) { // wall
    if (darkMode > 0.5) {
      hue = 0.61;
      saturation = 0.15;
      lightness = 0.48;
    } else {
      hue = 0.1;
      saturation = 0.1;
      lightness = 0.4;
    }
  } else if (type == 2) { // sand
    hue = 0.1;
    saturation = 0.52;
    lightness += 0.32;
  } else if (type == 3) { // water
    hue = 0.59;
    saturation = 0.66;
    lightness = 0.72 + cellData.g * 0.25 + noise * 0.08;
    int polarity = int(mod(cellData.g * 255., 2.) + 0.1);
    if (polarity == 0) {
      lightness += 0.02;
    }
  } else if (type == 4) { // gas
    hue = 0.01;
    lightness += 0.42;
    saturation = 0.24 + (cellData.b * 1.4);
  } else if (type == 5) { // cloner
    hue = 0.87;
    saturation = darkMode > 0.5 ? 0.46 : 0.34;
    lightness = darkMode > 0.5 ? 0.48 + cellData.g * 0.36 : 0.3 + cellData.g * 0.5;
  } else if (type == 6) { // fire
    hue = (cellData.g * 0.11);
    saturation = 0.78;
    lightness = 0.72 + (cellData.g * 0.3) + ((noise + 0.8) * 0.45);
    if (isSnapshot) {
      lightness -= 0.2;
    }
  } else if (type == 7) { // wood
    hue = (cellData.g * 0.08) + (darkMode > 0.5 ? 0.03 : 0.0);
    saturation = darkMode > 0.5 ? 0.44 : 0.32;
    lightness = (darkMode > 0.5 ? 0.40 : 0.30) + cellData.g * 0.30;
  } else if (type == 8) { // lava
    hue = (cellData.g * 0.09);
    saturation = 0.78;
    lightness = 0.74 + cellData.g * 0.25 + noise * 0.09;
  } else if (type == 9) { // ice
    hue = 0.56;
    saturation = 0.42;
    lightness = 0.76 + cellData.g * 0.45;
  } else if (type == 10) { // sink
    hue = 0.9;
    saturation = 0.4;
    lightness = 1.0;
  } else if (type == 11) { // plant
    hue = 0.38;
    saturation = darkMode > 0.5 ? 0.52 : 0.42;
    lightness = (darkMode > 0.5 ? 0.38 : 0.30) + cellData.g * 0.46;
  } else if (type == 12) { // acid
    hue = 0.21;
    saturation = 0.92;
    lightness = 0.82 + cellData.g * 0.2 + noise * 0.05;
  } else if (type == 13) { // stone
    if (darkMode > 0.5) {
      hue = 0.58 + (cellData.g * 0.08);
      saturation = 0.13;
      lightness = 0.44 + cellData.g * 0.34;
    } else {
      hue = -0.4 + (cellData.g * 0.5);
      saturation = 0.1;
    }
  } else if (type == 14) { // dust
    hue = (cellData.g * 2.0) + t * 0.0008;
    saturation = 0.52;
    lightness = 0.86;
  } else if (type == 15) { // mite
    hue = 0.82;
    saturation = 0.88;
    lightness = 0.88;
  } else if (type == 16) { // oil
    hue = (cellData.g * 5.0) + t * 0.008;
    saturation = darkMode > 0.5 ? 0.42 : 0.22;
    lightness = darkMode > 0.5 ? 0.36 : 0.30;
  } else if (type == 17) { // Rocket
    hue = 0.98;
    saturation = 0.45 + cellData.b;
    lightness = 0.94;
  } else if (type == 18) { // fungus
    hue = (cellData.g * 0.15) - 0.08;
    saturation = (cellData.g * 0.72) - 0.04;
    lightness = 1.35 - (cellData.g * 0.2);
  } else if (type == 19) { // seed/flower
    hue = fract(fract(cellData.b * 2.) * 0.5) - 0.3;
    saturation = 0.74 * (cellData.g + 0.4) + cellData.b * 0.2;
    lightness = 0.94 * (cellData.g + 0.9);
  }

  if (isSnapshot == false) {
    lightness *= (0.975 + snoise2(floor(uv * resolution / dpi)) * 0.025);
  }
  color = hsv2rgb(vec3(hue, saturation, lightness));
  gl_FragColor = vec4(color, a);
}
