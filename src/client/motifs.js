// The role-card images, drawn from code. Each motif paints intensities into a grid of cells; `renderMotif` dithers
// them into colour indices: 0 empty, 1 muted, 2 ink, 3 accent. Coordinates are in units of the grid's height, so
// y runs 0 to 1 and x runs 0 to the aspect ratio. Everything is seeded, so an image is the same on every visit.
import { ditherLevel, isLand, noise } from './dither.js';

export const EMPTY = 0;
export const MUTED = 1;
export const INK = 2;
export const ACCENT = 3;
const MAX_CELLS = 200_000;

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function makeBuffer(w, h) {
  if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w * h <= MAX_CELLS)) throw new RangeError(`motif: bad grid ${w}x${h}`);
  return { w, h, aspect: w / h, value: new Float32Array(w * h), accent: new Uint8Array(w * h) };
}

function setCell(b, i, j, value, accent) {
  if (i < 0 || j < 0 || i >= b.w || j >= b.h) return;
  const k = j * b.w + i;
  if (value > b.value[k]) b.value[k] = value;
  if (accent) b.accent[k] = 1;
}

/** Fill every cell with fn(x, y), which returns an intensity or [intensity, accent]. */
function paint(b, fn) {
  for (let j = 0; j < b.h; j += 1) {
    for (let i = 0; i < b.w; i += 1) {
      const out = fn((i + 0.5) / b.h, (j + 0.5) / b.h);
      const [value, accent] = Array.isArray(out) ? out : [out, false];
      if (value > 0 || accent) setCell(b, i, j, value, accent);
    }
  }
}

function dot(b, x, y, r, value, accent = false) {
  const reach = Math.ceil(r * b.h);
  const [ci, cj] = [Math.floor(x * b.h), Math.floor(y * b.h)];
  for (let dj = -reach; dj <= reach; dj += 1) {
    for (let di = -reach; di <= reach; di += 1) {
      if ((di * di + dj * dj) / (b.h * b.h) <= r * r + 0.25 / (b.h * b.h)) setCell(b, ci + di, cj + dj, value, accent);
    }
  }
}

function line(b, x0, y0, x1, y1, value, accent = false, r = 0) {
  const steps = Math.min(4096, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * b.h * 2) + 1);
  for (let s = 0; s <= steps; s += 1) {
    const t = s / steps;
    const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    if (r > 0) dot(b, x, y, r, value, accent); else setCell(b, Math.floor(x * b.h), Math.floor(y * b.h), value, accent);
  }
}

// Software: an exploded stack of service layers in isometric view, the top layer outlined in the accent.
function software(b) {
  const [cx, W, H, T] = [b.aspect / 2, 0.56, 0.15, 0.05];
  const layers = [0.78, 0.6, 0.42, 0.24];
  paint(b, (x, y) => {
    for (let k = layers.length - 1; k >= 0; k -= 1) {
      const [dx, dy] = [x - cx, y - layers[k]];
      const edge = Math.abs(dx) / W + Math.abs(dy) / H;
      if (edge <= 1) {
        if (edge > 0.9) return [0.95, k === layers.length - 1];
        return 0.3 + 0.3 * (1 - (dy / H + 1) / 2);
      }
      const lower = layers[k] + H * (1 - Math.abs(dx) / W);
      if (Math.abs(dx) <= W && y > lower && y <= lower + T) return dx < 0 ? 0.42 : 0.62;
    }
    return 0;
  });
}

// Data: noisy records pour in from the left, narrow through a funnel, and leave as orderly rows.
function data(b) {
  const random = seeded(7);
  const [left, right] = [0.04 * b.aspect, 0.96 * b.aspect];
  const along = (s) => smoothstep(0.28, 0.7, s);
  for (let s = 0; s <= 1; s += 0.004) {
    const x = left + s * (right - left);
    dot(b, x, 0.04 + 0.26 * along(s), 0.006, 0.4);
    dot(b, x, 0.96 - 0.26 * along(s), 0.006, 0.4);
  }
  for (let n = 0; n < 420; n += 1) {
    const [s, y0, lane] = [random(), 0.08 + random() * 0.84, Math.floor(random() * 5)];
    const laneY = 0.34 + lane * 0.08;
    let x = left + s * (right - left);
    const y = y0 + (laneY - y0) * along(s);
    if (s > 0.74) x = Math.round(x / 0.075) * 0.075;
    const clean = s > 0.74;
    dot(b, x, y, clean ? 0.02 : 0.016, clean ? 1 : 0.35 + random() * 0.6, clean && lane === 2);
  }
}

function sphereToScreen([x, y, z], tilt) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  return [x, c * y - s * z, s * y + c * z];
}

// DevOps: a dithered globe with four lit regions and the links between them.
function devops(b) {
  const [cx, cy, R, tilt, lon0] = [b.aspect / 2, 0.52, 0.44, 0.35, 0.45];
  const sun = [-0.45, 0.55, 0.7];
  paint(b, (x, y) => {
    const [u, v] = [(x - cx) / R, (cy - y) / R];
    const rr = u * u + v * v;
    if (rr > 1) return 0;
    const n = [u, v, Math.sqrt(1 - rr)];
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    const world = [n[0], c * n[1] + s * n[2], -s * n[1] + c * n[2]];
    const [cl, sl] = [Math.cos(lon0), Math.sin(lon0)];
    const light = Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]);
    const land = isLand(cl * world[0] + sl * world[2], world[1], -sl * world[0] + cl * world[2]);
    return (land ? 0.95 : 0.4) * (0.25 + 0.75 * light) + (rr > 0.9 ? 0.3 : 0);
  });
  const place = ([lat, lon]) => {
    const [la, lo] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180 - lon0];
    return sphereToScreen([Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)], tilt);
  };
  const regions = [[53, -8], [50, 9], [-34, 18], [19, 73]].map(place);
  for (let k = 0; k < regions.length; k += 1) {
    const [a, c] = [regions[k], regions[(k + 1) % regions.length]];
    for (let t = 0; t <= 1; t += 0.01) {
      const lift = 1 + 0.18 * Math.sin(Math.PI * t);
      const p = [0, 1, 2].map((i) => a[i] + (c[i] - a[i]) * t);
      const len = Math.hypot(...p);
      if (p[2] > 0) dot(b, cx + (R * lift * p[0]) / len, cy - (R * lift * p[1]) / len, 0.008, 1);
    }
  }
  for (const [x, y, z] of regions) if (z > 0) dot(b, cx + R * x, cy - R * y, 0.035, 1, true);
}

// Threat intelligence: a radar sweep over scattered contacts, two of them flagged.
function threat(b) {
  const [cx, cy, R, sweep] = [b.aspect / 2, 0.52, 0.46, -0.7];
  const TAU = 2 * Math.PI;
  const behind = (x, y) => ((sweep - Math.atan2(cy - y, x - cx)) % TAU + TAU) % TAU;
  paint(b, (x, y) => {
    const r = Math.hypot(x - cx, y - cy) / R;
    if (r > 1.02) return 0;
    if (r > 0.97) return 0.75;
    let value = Math.abs(x - cx) < 0.005 || Math.abs(y - cy) < 0.005 ? 0.4 : 0;
    for (const ring of [0.25, 0.5, 0.75]) if (Math.abs(r - ring) < 0.012) value = Math.max(value, 0.5);
    const delta = behind(x, y);
    if (delta < 0.025) return 1;
    if (delta < 1.3) value = Math.max(value, 0.7 * (1 - delta / 1.3));
    return value;
  });
  const random = seeded(19);
  for (let n = 0; n < 11; n += 1) {
    const [r, a] = [0.2 + random() * 0.7, random() * TAU];
    const [x, y] = [cx + R * r * Math.cos(a), cy - R * r * Math.sin(a)];
    dot(b, x, y, 0.025, behind(x, y) < 1.6 ? 1 : 0.5, n < 2);
  }
}

// AI systems: a small network with one path lit through it.
function ai(b) {
  const sizes = [3, 5, 5, 2];
  const path = [1, 3, 1, 0];
  const nodes = sizes.map((count, layer) => Array.from({ length: count }, (_, k) => [b.aspect * (0.14 + (0.72 * layer) / (sizes.length - 1)), 0.5 + (k - (count - 1) / 2) * 0.19]));
  for (let layer = 0; layer < nodes.length - 1; layer += 1) {
    for (const a of nodes[layer]) for (const c of nodes[layer + 1]) line(b, a[0], a[1], c[0], c[1], 0.3);
  }
  for (let layer = 0; layer < nodes.length - 1; layer += 1) {
    const [a, c] = [nodes[layer][path[layer]], nodes[layer + 1][path[layer + 1]]];
    line(b, a[0], a[1], c[0], c[1], 1, true, 0.008);
  }
  nodes.forEach((column, layer) => column.forEach(([x, y], k) => dot(b, x, y, 0.045, 1, path[layer] === k)));
}

// Founding engineer: a rocket on the pad beside its tower, steam at the base, engines just lit.
function founding(b) {
  const cx = b.aspect / 2;
  const half = 0.035;
  paint(b, (x, y) => {
    const dx = x - cx;
    if (y > 0.9) return y < 0.915 ? 0.8 : 0.25;
    if (y >= 0.06 && y < 0.18 && Math.abs(dx) <= (half * (y - 0.06)) / 0.12) return 0.85;
    if (y >= 0.18 && y <= 0.78 && Math.abs(dx) <= half) return y >= 0.44 && y <= 0.47 ? [1, true] : 0.55 + 0.4 * ((half - dx) / (2 * half));
    if (y >= 0.66 && y <= 0.8 && Math.abs(dx) > half && Math.abs(dx) <= half + (0.045 * (y - 0.66)) / 0.14) return 0.6;
    if (y > 0.78 && y < 0.85 && Math.abs(dx) < 0.022 * (1 - (y - 0.78) / 0.07)) return [1, true];
    const steam = y > 0.68 ? noise(x * 7, y * 7, 1.3) * (1 - Math.min(1, Math.abs(dx) / 0.42)) * smoothstep(0.68, 0.9, y) * 1.5 : 0;
    return steam > 0.2 ? steam : 0;
  });
  const tower = cx + 0.17;
  for (const rail of [tower - 0.03, tower + 0.03]) line(b, rail, 0.12, rail, 0.9, 0.7);
  for (let y = 0.12; y < 0.88; y += 0.1) {
    line(b, tower - 0.03, y, tower + 0.03, y + 0.1, 0.45);
    line(b, tower + 0.03, y, tower - 0.03, y + 0.1, 0.45);
  }
  for (const y of [0.3, 0.56]) line(b, cx + half, y, tower - 0.03, y, 0.7);
  const random = seeded(3);
  for (let n = 0; n < 16; n += 1) {
    const [x, y] = [random() * b.aspect, random() * 0.6];
    if (Math.abs(x - cx) > 0.3) dot(b, x, y, 0.008, 0.4 + random() * 0.6);
  }
}

export const MOTIFS = { software, data, devops, threat, ai, founding };
export const MOTIF_NAMES = Object.keys(MOTIFS);

/** Colour indices for motif `name` on a w x h grid of cells. */
export function renderMotif(name, w, h) {
  const motif = MOTIFS[name];
  if (!motif) throw new Error('renderMotif: unknown motif ' + name);
  const b = makeBuffer(w, h);
  motif(b);
  const out = new Uint8Array(w * h);
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = j * w + i;
      out[k] = b.accent[k] ? ACCENT : [EMPTY, MUTED, INK][ditherLevel(b.value[k], 3, i, j)];
    }
  }
  return out;
}
