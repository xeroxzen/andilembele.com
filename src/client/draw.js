// Drawing kit for card images: a two-layer grid of cells and the shapes painted into it. Coordinates are in units of
// the grid's height, so y runs 0 to 1 and x runs 0 to the aspect ratio. Painting after `onHover(b)` goes into the
// hover layer. Values are flat on purpose: MID (0.5) is solid muted and FULL (1) is solid ink.

export const EMPTY = 0;
export const MUTED = 1;
export const INK = 2;
export const ACCENT = 3;
const MAX_CELLS = 200_000;

export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function makeBuffer(w, h) {
  if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w * h <= MAX_CELLS)) throw new RangeError(`motif: bad grid ${w}x${h}`);
  const layer = () => ({ value: new Float32Array(w * h), accent: new Uint8Array(w * h) });
  const base = layer();
  return { w, h, aspect: w / h, base, hover: layer(), ...base };
}

// Painting after `onHover(b)` goes into the hover layer: cells that appear, or change colour, only on hover.
export function onHover(b) {
  Object.assign(b, b.hover);
}

export function setCell(b, i, j, value, accent) {
  if (i < 0 || j < 0 || i >= b.w || j >= b.h) return;
  const k = j * b.w + i;
  if (value > b.value[k]) b.value[k] = value;
  if (accent) b.accent[k] = 1;
}

/** Fill every cell with fn(x, y), which returns an intensity or [intensity, accent]. */
export function paint(b, fn) {
  for (let j = 0; j < b.h; j += 1) {
    for (let i = 0; i < b.w; i += 1) {
      const out = fn((i + 0.5) / b.h, (j + 0.5) / b.h);
      const [value, accent] = Array.isArray(out) ? out : [out, false];
      if (value > 0 || accent) setCell(b, i, j, value, accent);
    }
  }
}

export function dot(b, x, y, r, value, accent = false) {
  const reach = Math.ceil(r * b.h);
  const [ci, cj] = [Math.floor(x * b.h), Math.floor(y * b.h)];
  for (let dj = -reach; dj <= reach; dj += 1) {
    for (let di = -reach; di <= reach; di += 1) {
      if ((di * di + dj * dj) / (b.h * b.h) <= r * r + 0.25 / (b.h * b.h)) setCell(b, ci + di, cj + dj, value, accent);
    }
  }
}

export function line(b, x0, y0, x1, y1, value, accent = false, r = 0) {
  const steps = Math.min(4096, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * b.h * 2) + 1);
  for (let s = 0; s <= steps; s += 1) {
    const t = s / steps;
    const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    if (r > 0) dot(b, x, y, r, value, accent); else setCell(b, Math.floor(x * b.h), Math.floor(y * b.h), value, accent);
  }
}

// `thin` is about one cell, so lines are one cell wide at any size.
export const MID = 0.5;
export const FULL = 1;
export const thin = (b) => 0.75 / b.h;

export function rect(b, x, y, size, value, accent = false) {
  const [i0, j0] = [Math.round(x * b.h - size / 2), Math.round(y * b.h - size / 2)];
  for (let j = 0; j < size; j += 1) for (let i = 0; i < size; i += 1) setCell(b, i0 + i, j0 + j, value, accent);
}

export function frame(b, x, y, size, value, accent = false) {
  const [i0, j0] = [Math.round(x * b.h - size / 2), Math.round(y * b.h - size / 2)];
  for (let n = 0; n < size; n += 1) {
    for (const [i, j] of [[i0 + n, j0], [i0 + n, j0 + size - 1], [i0, j0 + n], [i0 + size - 1, j0 + n]]) setCell(b, i, j, value, accent);
  }
}

export function box(b, x0, y0, x1, y1, value, accent = false) {
  line(b, x0, y0, x1, y0, value, accent);
  line(b, x1, y0, x1, y1, value, accent);
  line(b, x1, y1, x0, y1, value, accent);
  line(b, x0, y1, x0, y0, value, accent);
}

export function fill(b, x0, y0, x1, y1, value, accent = false) {
  for (let j = Math.round(y0 * b.h); j <= Math.round(y1 * b.h); j += 1) {
    for (let i = Math.round(x0 * b.h); i <= Math.round(x1 * b.h); i += 1) setCell(b, i, j, value, accent);
  }
}

export function ring(b, cx, cy, r, value, accent = false) {
  const steps = Math.min(4096, Math.ceil(2 * Math.PI * r * b.h * 2));
  for (let s = 0; s < steps; s += 1) {
    const a = (2 * Math.PI * s) / steps;
    setCell(b, Math.floor((cx + r * Math.cos(a)) * b.h), Math.floor((cy + r * Math.sin(a)) * b.h), value, accent);
  }
}
