// Role-card images. Each shows its key lines at rest and fills in on hover; see motifs.js.
import { FULL, MID, dot, line, paint, rect, seeded, setCell, smoothstep, thin } from './draw.js';
import { noise } from './dither.js';

// Software: an exploded stack of service layers as an isometric line drawing, the top layer outlined in the accent.
function software(b) {
  const [cx, W, H, T] = [b.aspect / 2, 0.5, 0.13, 0.05];
  const layers = [0.76, 0.58, 0.4, 0.22];
  const band = 1.2 / (b.h * H);
  paint(b, (x, y) => {
    for (let k = layers.length - 1; k >= 0; k -= 1) {
      const [dx, dy] = [x - cx, y - layers[k]];
      const d = Math.abs(dx) / W + Math.abs(dy) / H;
      if (d <= 1) return d > 1 - band ? [FULL, k === layers.length - 1] : 0;
      const lower = layers[k] + H * (1 - Math.abs(dx) / W);
      if (Math.abs(dx) <= W && y > lower && y <= lower + T) return y > lower + T - thin(b) * 1.5 ? FULL : MID;
    }
    return 0;
  });
}

// Data: streams of records converge through a funnel and leave as an orderly grid, one row in the accent.
function data(b) {
  const [left, right] = [0.03 * b.aspect, 0.97 * b.aspect];
  const along = (s) => smoothstep(0.25, 0.68, s);
  const top = (s) => 0.06 + 0.26 * along(s);
  const bottom = (s) => 0.94 - 0.26 * along(s);
  for (let s = 0; s <= 0.72; s += 0.5 / b.w) {
    const x = left + s * (right - left);
    setCell(b, Math.floor(x * b.h), Math.floor(top(s) * b.h), FULL);
    setCell(b, Math.floor(x * b.h), Math.floor(bottom(s) * b.h), FULL);
  }
  const random = seeded(7);
  for (let stream = 0; stream < 9; stream += 1) {
    const y0 = 0.14 + (stream * 0.72) / 8;
    for (let s = 0.02 + random() * 0.03; s < 0.6; s += 0.045 + random() * 0.03) {
      const y = y0 + (0.5 - y0) * along(s) + (random() - 0.5) * 0.03 * (1 - along(s));
      rect(b, left + s * (right - left), Math.min(bottom(s) - 0.05, Math.max(top(s) + 0.05, y)), 2, MID);
    }
  }
  for (let lane = 0; lane < 5; lane += 1) {
    for (let x = 0.77 * b.aspect; x < right; x += 0.065) rect(b, x, 0.34 + lane * 0.08, 3, FULL, lane === 2);
  }
}

function sphereToScreen([x, y, z], tilt) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  return [x, c * y - s * z, s * y + c * z];
}

// DevOps: a wireframe globe with four regions in the accent and the links between them.
function devops(b) {
  const [cx, cy, R, tilt, lon0] = [b.aspect / 2, 0.5, 0.42, 0.4, 0.45];
  const place = (lat, lon) => {
    const [la, lo] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180 - lon0];
    return sphereToScreen([Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)], tilt);
  };
  const plot = ([x, y, z], value, r = 1) => { if (z > 0) setCell(b, Math.floor((cx + R * r * x) * b.h), Math.floor((cy - R * r * y) * b.h), value); };
  for (let lat = -60; lat <= 60; lat += 30) for (let lon = 0; lon < 360; lon += 0.5) plot(place(lat, lon), MID);
  for (let lon = 0; lon < 360; lon += 30) for (let lat = -90; lat <= 90; lat += 0.5) plot(place(lat, lon), MID);
  paint(b, (x, y) => (Math.abs(Math.hypot(x - cx, y - cy) - R) < thin(b) ? FULL : 0));
  const regions = [[53, -8], [50, 9], [-34, 18], [19, 73]].map(([lat, lon]) => place(lat, lon));
  for (let k = 0; k < regions.length; k += 1) {
    const [a, c] = [regions[k], regions[(k + 1) % regions.length]];
    for (let t = 0; t <= 1; t += 0.004) {
      const p = [0, 1, 2].map((i) => a[i] + (c[i] - a[i]) * t);
      const len = Math.hypot(...p);
      plot(p.map((v) => v / len), FULL, 1 + 0.16 * Math.sin(Math.PI * t));
    }
  }
  for (const [x, y, z] of regions) if (z > 0) rect(b, cx + R * x, cy - R * y, 5, FULL, true);
}

// Threat intelligence: a radar sweep over scattered contacts, two of them flagged.
function threat(b) {
  const [cx, cy, R, sweep] = [b.aspect / 2, 0.5, 0.44, -0.7];
  const TAU = 2 * Math.PI;
  const behind = (x, y) => ((sweep - Math.atan2(cy - y, x - cx)) % TAU + TAU) % TAU;
  paint(b, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    if (Math.abs(d - R) < thin(b)) return FULL;
    if (d > R) return 0;
    const delta = behind(x, y);
    if (delta * d < thin(b) && delta < 1) return FULL;
    // A fan of trailing lines behind the sweep, each further back fainter by being shorter.
    for (let n = 1; n <= 4; n += 1) if (Math.abs(delta - n * 0.16) * d < thin(b) * 0.7 && d < R * (1 - n * 0.16)) return MID;
    if ([R / 3, (2 * R) / 3].some((ring) => Math.abs(d - ring) < thin(b) * 0.7)) return MID;
    if (Math.abs(x - cx) < thin(b) * 0.7 || Math.abs(y - cy) < thin(b) * 0.7) return MID;
    return 0;
  });
  const random = seeded(19);
  for (let n = 0; n < 9; n += 1) {
    const [r, a] = [0.2 + random() * 0.7, random() * TAU];
    rect(b, cx + R * r * Math.cos(a), cy - R * r * Math.sin(a), n < 2 ? 5 : 3, FULL, n < 2);
  }
}

// AI systems: a small network with one path lit through it.
function ai(b) {
  const sizes = [3, 4, 4, 2];
  const path = [1, 2, 1, 0];
  const nodes = sizes.map((count, layer) => Array.from({ length: count }, (_, k) => [b.aspect * (0.18 + (0.64 * layer) / (sizes.length - 1)), 0.5 + (k - (count - 1) / 2) * 0.22]));
  for (let layer = 0; layer < nodes.length - 1; layer += 1) {
    for (const a of nodes[layer]) {
      const nearest = [...nodes[layer + 1]].sort((p, q) => Math.abs(p[1] - a[1]) - Math.abs(q[1] - a[1])).slice(0, 2);
      for (const c of nearest) line(b, a[0], a[1], c[0], c[1], MID);
    }
  }
  for (let layer = 0; layer < nodes.length - 1; layer += 1) {
    const [a, c] = [nodes[layer][path[layer]], nodes[layer + 1][path[layer + 1]]];
    line(b, a[0], a[1], c[0], c[1], FULL, true, thin(b));
  }
  nodes.forEach((column, layer) => column.forEach(([x, y], k) => dot(b, x, y, 0.045, FULL, path[layer] === k)));
}

// Founding engineer: a rocket on the pad beside its tower, steam at the base, engines just lit.
function founding(b) {
  const cx = b.aspect / 2;
  const half = 0.04;
  paint(b, (x, y) => {
    const dx = x - cx;
    if (Math.abs(y - 0.9) < thin(b)) return FULL;
    if (y > 0.9) return 0;
    if (y >= 0.05 && y < 0.18 && Math.abs(dx) <= (half * (y - 0.05)) / 0.13) return FULL;
    if (y >= 0.18 && y <= 0.76 && Math.abs(dx) <= half) return y >= 0.42 && y <= 0.46 ? [FULL, true] : dx < 0 || Math.abs(dx) > half - thin(b) * 1.5 ? FULL : MID;
    if (y >= 0.62 && y <= 0.78 && Math.abs(dx) > half && Math.abs(dx) <= half + (0.05 * (y - 0.62)) / 0.16) return FULL;
    if (y > 0.76 && y < 0.84 && Math.abs(dx) < 0.024 * (1 - (y - 0.76) / 0.08)) return [FULL, true];
    const steam = y > 0.7 ? noise(x * 8, y * 8, 1.3) * (1 - Math.min(1, Math.abs(dx) / 0.42)) * smoothstep(0.7, 0.9, y) * 1.7 : 0;
    return steam > 0.42 ? MID : 0;
  });
  const tower = cx + 0.18;
  for (const rail of [tower - 0.03, tower + 0.03]) line(b, rail, 0.1, rail, 0.9, FULL);
  for (let y = 0.16; y < 0.88; y += 0.09) line(b, tower - 0.03, y, tower + 0.03, y, MID);
  for (const y of [0.28, 0.54]) line(b, cx + half, y, tower - 0.03, y, FULL);
}

export const ROLES = { software, data, devops, threat, ai, founding };
