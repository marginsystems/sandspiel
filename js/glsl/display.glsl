precision highp float;
precision mediump sampler2D;
varying vec2 vUv;
uniform sampler2D uTexture;
uniform float uDarkMode;
void main() {
  vec3 raw = texture2D(uTexture, vec2(1.0 - vUv.y, vUv.x)).rgb;
  if (uDarkMode > 0.5) {
    vec3 smoke = min(raw * 0.055, vec3(0.85));
    vec3 base = vec3(0.082, 0.098, 0.138);
    // Smooth radial studio vignette
    vec2 centered = vUv - vec2(0.5);
    float vig = 1.0 - 0.22 * dot(centered, centered);
    vec3 color = base * vig + smoke * vec3(0.48, 0.58, 0.78);
    gl_FragColor = vec4(color, 1.0);
  } else {
    vec3 color = raw * 0.05;
    color = min(color, vec3(0.9));
    color = vec3(1.0) - color;
    color *= vec3(0.95, 0.91, 0.90);
    gl_FragColor = vec4(color, 1.0);
  }
}
