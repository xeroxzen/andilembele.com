// Ordered dithering and value noise, shared by the footer's Earth and the role-card images.

// 8x8 Bayer matrix: ordered-dither thresholds in (0, 1), indexed [(y % 8) * 8 + (x % 8)].
export const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((v) => (v + 0.5) / 64);

// Integer hash to [0, 1).
export function hash(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Value noise on a lattice, smoothly interpolated.
export function noise(x, y, z) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - ix, y - iy, z - iz].map((f) => f * f * (3 - 2 * f));
  const mix = (a, b, t) => a + (b - a) * t;
  const corner = (dx, dy, dz) => hash(ix + dx, iy + dy, iz + dz);
  const face = (dz) => mix(mix(corner(0, 0, dz), corner(1, 0, dz), fx), mix(corner(0, 1, dz), corner(1, 1, dz), fx), fy);
  return mix(face(0), face(1), fz);
}

// Continents, sampled on the unit sphere.
export function isLand(x, y, z) {
  return noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.65 + noise(x * 5.3, y * 5.3 + 3, z * 5.3) * 0.35 > 0.52;
}

/** Pick the dither level for intensity `value` in [0, 1] across `levels` steps at cell (x, y). */
export function ditherLevel(value, levels, x, y) {
  const scaled = Math.max(0, Math.min(1, value)) * (levels - 1);
  const base = Math.floor(scaled);
  return Math.min(levels - 1, base + (scaled - base > BAYER[(y % 8) * 8 + (x % 8)] ? 1 : 0));
}
