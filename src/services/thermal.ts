import type { Hex, RGB } from '../types';

/**
 * Thermal contour fields: banded "heat map" blobs drawn from an aura's own colors.
 * One fragment shader renders them at low resolution; the page upscales the canvas,
 * which costs nothing visually because the bands are soft by design.
 */

export const GROUND: RGB = [20, 20, 20];

/**
 * The brand ramp, edge to core, taken from the orb logo: deep violet, periwinkle,
 * coral, peach and a pale core. Used for the page backdrop.
 */
/** Spotify Wrapped 2026's thermal ramp, edge to core: maroon, rust, green, blue, pale ice. Used for the example aura. */
export const WRAPPED_STOPS: RGB[] = [GROUND, [92, 36, 36], [196, 82, 72], [47, 210, 124], [79, 128, 227], [196, 232, 245]];

export const BRAND_STOPS: RGB[] = [GROUND, [59, 47, 138], [124, 141, 240], [248, 113, 99], [255, 178, 107], [255, 236, 214]];
const WHITE: RGB = [255, 255, 255];

export type ThermalLayout = 'card' | 'backdrop';

export interface ThermalOptions {
  /** Band colors from ground to core, as produced by buildThermalStops. */
  stops: RGB[];
  /** Varies the field's shape so different auras don't share one silhouette. */
  seed: number;
  /** card: blobs anchored to the top and bottom-right, leaving a dark text zone. backdrop: a band across the top that fades out. */
  layout: ThermalLayout;
  /** Ground opacity; 0 lets the page show through outside the field. */
  groundAlpha: number;
}

const hexToRgb = (hex: Hex): RGB | null => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const mixRgb = (a: RGB, b: RGB, amount: number): RGB =>
  [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * amount)) as RGB;

/** WCAG relative luminance of an sRGB color. */
export const luminance = ([r, g, b]: RGB): number => {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

export const contrastRatio = (a: RGB, b: RGB): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/**
 * Lift a color toward white just until it reads on the ground (4.5:1 by default),
 * so swatch names can be set in their own color without failing contrast.
 */
export const readableOn = (hex: Hex, ground: RGB = GROUND, minimum = 4.5): Hex => {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#f4f1ea';
  let lifted = rgb;
  for (let step = 1; contrastRatio(lifted, ground) < minimum && step <= 20; step += 1) {
    lifted = mixRgb(rgb, WHITE, step * 0.05);
  }
  return `#${lifted.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
};

/**
 * Six band colors from ground to core: ground, a deep ring, the palette from darkest
 * to lightest, then a pale core. This mirrors how a thermal map reads, dark edges
 * warming to a bright center, while every band comes from the listener's colors.
 */
export const buildThermalStops = (colors: readonly Hex[], ground: RGB = GROUND): RGB[] => {
  const parsed = colors.map(hexToRgb).filter((rgb): rgb is RGB => Boolean(rgb));
  const palette = parsed.length ? parsed : [[172, 134, 237] as RGB];
  const ordered = [...palette].sort((a, b) => luminance(a) - luminance(b));
  const pick = (index: number) => ordered[Math.min(index, ordered.length - 1)];
  const darkest = pick(0);
  const lightest = ordered[ordered.length - 1];
  const middle = ordered.length > 2 ? pick(1) : mixRgb(darkest, lightest, 0.5);
  return [
    ground,
    mixRgb(ground, darkest, 0.55),
    darkest,
    middle,
    mixRgb(lightest, WHITE, 0.25),
    mixRgb(lightest, WHITE, 0.78),
  ];
};

/** A stable number per palette, so each aura keeps its own field shape. */
export const seedFromColors = (colors: readonly string[]): number => {
  let hash = 2166136261;
  for (const character of colors.join('|').toLowerCase()) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 1000) / 10;
};

/** Frames per second for animated fields: lower on weak devices, zero for reduced motion. */
export const motionBudget = (): number => {
  if (typeof window === 'undefined') return 0;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return 0;
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return weak ? 12 : 24;
};

export const supportsWebGL = (): boolean =>
  typeof window !== 'undefined' && typeof window.WebGLRenderingContext !== 'undefined';

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_seed;
uniform float u_layout;
uniform float u_ground_alpha;
uniform vec3 u_stops[6];

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    amplitude *= 0.5;
  }
  return value;
}

float blob(vec2 p, vec2 center, vec2 aspect, float size) {
  vec2 d = (p - center) * aspect;
  return exp(-dot(d, d) / size);
}

void main() {
  vec2 uv = v_uv;
  vec2 aspect = vec2(u_res.x / u_res.y, 1.0);
  float t = u_time;

  // Low-frequency domain warp: the blobs keep their concentric bands but their
  // edges wobble and drift, like Wrapped's thermal shapes reacting to sound.
  vec2 n = uv * aspect * 1.4 + u_seed;
  vec2 warp = vec2(fbm(n + vec2(0.0, t * 0.07)), fbm(n + vec2(5.2, 1.3) - t * 0.06)) - 0.5;
  vec2 p = uv + warp * 0.3;
  float s = sin(t * 0.21 + u_seed);
  float c = cos(t * 0.17 + u_seed * 1.3);

  float v;
  if (u_layout < 0.5) {
    // Card: a large field spilling from the top, a smaller one from the bottom-right corner.
    // Sized so the lower part of the card stays dark enough for the aura name.
    v = max(blob(p, vec2(0.34 + 0.07 * s, 1.04 + 0.03 * c), aspect, 0.15),
            blob(p, vec2(1.04 + 0.03 * c, -0.05), aspect, 0.06) * 0.8);
  } else {
    // Backdrop: one field of arcs rising from the top edge, left of center, drawn like
    // the aura card. Narrow (phone) screens shrink it so the headline stays on dark.
    v = blob(p, vec2(0.24 + 0.03 * s, 1.06 + 0.02 * c), aspect, 0.17 * min(aspect.x, 1.0));
  }
  v = clamp(v * 1.08, 0.0, 1.0);

  float x = v * 5.0;
  float band = floor(x);
  float within = fract(x);

  vec3 lower = u_stops[0];
  vec3 upper = u_stops[1];
  for (int i = 0; i < 5; i++) {
    if (float(i) == band) {
      lower = u_stops[i];
      upper = u_stops[i + 1];
    }
  }
  if (band >= 5.0) {
    lower = u_stops[5];
    upper = u_stops[5];
  }

  // Mostly flat bands with soft contour edges, like a thermal print.
  float blend = within * 0.35 + smoothstep(0.55, 1.0, within) * 0.65;
  vec3 color = mix(lower, upper, blend);
  color += (hash(gl_FragCoord.xy + u_seed) - 0.5) * 0.045;

  float alpha = mix(u_ground_alpha, 1.0, smoothstep(0.0, 1.0, x));
  gl_FragColor = vec4(color * alpha, alpha);
}`;

export interface ThermalRenderer {
  draw: (time: number, options: ThermalOptions) => void;
  /** Free GPU resources. The context itself survives so the same canvas can be reused (React remounts effects in strict mode). */
  dispose: (loseContext?: boolean) => void;
}

const compile = (gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

/** Attach a renderer to a canvas, or return null when WebGL is unavailable. */
export const createThermalRenderer = (canvas: HTMLCanvasElement, preserve = false): ThermalRenderer | null => {
  if (!supportsWebGL()) return null;
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: preserve,
    powerPreference: 'low-power',
  });
  if (!gl || gl.isContextLost()) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    res: uniform('u_res'),
    time: uniform('u_time'),
    seed: uniform('u_seed'),
    layout: uniform('u_layout'),
    groundAlpha: uniform('u_ground_alpha'),
    stops: uniform('u_stops'),
  };

  return {
    draw(time, { stops, seed, layout, groundAlpha }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.seed, seed);
      gl.uniform1f(u.layout, layout === 'card' ? 0 : 1);
      gl.uniform1f(u.groundAlpha, groundAlpha);
      gl.uniform3fv(u.stops, new Float32Array(stops.flatMap((rgb) => rgb.map((c) => c / 255))));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose(loseContext = false) {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (loseContext) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
};

const stills = new Map<string, string>();
/** Matches the live card, which draws at half its CSS size. */
const STILL_SCALE = 0.5;

/**
 * A single still frame as a PNG data URL, cached per palette and size. The export card
 * uses this because html2canvas copies images reliably but not live WebGL canvases.
 * Like the live field it renders at low resolution and is smoothly upscaled, at the
 * moment the live field starts from, so the exported card matches the one on screen.
 */
export const renderThermalStill = (colors: readonly Hex[], width: number, height: number, layout: ThermalLayout = 'card', stops?: RGB[]): string | null => {
  const key = `${colors.join(',')}|${width}x${height}|${layout}|${stops?.flat().join(',') ?? ''}`;
  const cached = stills.get(key);
  if (cached) return cached;
  if (!supportsWebGL() || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(width * STILL_SCALE));
  canvas.height = Math.max(2, Math.round(height * STILL_SCALE));
  const renderer = createThermalRenderer(canvas, true);
  if (!renderer) return null;
  const seed = seedFromColors(colors);
  // Backdrops keep a transparent ground so they can sit over the page.
  renderer.draw(seed, { stops: stops ?? buildThermalStops(colors), seed, layout, groundAlpha: layout === 'card' ? 1 : 0 });
  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const context = output.getContext('2d');
  if (context) {
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(canvas, 0, 0, width, height);
  }
  const url = (context ? output : canvas).toDataURL('image/png');
  renderer.dispose(true);
  stills.set(key, url);
  if (stills.size > 12) stills.delete(stills.keys().next().value as string);
  return url;
};
