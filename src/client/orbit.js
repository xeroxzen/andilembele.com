// The footer's mission display: a software-rendered 3D scene on a 2D canvas, no libraries.
// Earth is an ordered-dither sphere lit per cell and spun at the sidereal rate; orbits are projected in perspective and
// hidden behind the planet by ray-sphere tests. Positions come from kepler.js, so the scene is drawn to scale.
// It runs only while the footer is on screen, and draws one still frame for visitors who prefer reduced motion.
import { EARTH_RADIUS, GEO, INCLINATION, SIDEREAL_DAY, buildMission, stateAt } from './kepler.js';

const ORBIT_SAMPLES = 200;
const TRAIL = 80;
const STARS = 260;
const CELL = 2;
const BURN_GLOW = 1.4;
const MAX_STEP = 0.1;
const TELEMETRY_INTERVAL = 0.15;
const STILL_FRAME = 2.4;
const PITCH = 0.62;
const DRIFT = 0.035;
// 8x8 Bayer matrix: the ordered-dither thresholds for the planet.
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((v) => (v + 0.5) / 64);
const SUN = normalize([-0.62, 0.3, -0.72]);
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function normalize([x, y, z]) {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

// A point in the orbital plane, tilted by the inclination about the line of nodes (world x). Earth's axis is world y.
function toWorld(r, angle) {
  const z = r * Math.sin(angle);
  return [r * Math.cos(angle), z * Math.sin(INCLINATION), z * Math.cos(INCLINATION)];
}

function makeCamera(yaw, pitch, width, height) {
  const reach = GEO * 1.02;
  const distance = reach * 3.4;
  const focal = (Math.min(width * 0.38, height * 0.6) * distance) / reach;
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const rotate = ([x, y, z]) => {
    const x1 = cy * x - sy * z;
    const z1 = sy * x + cy * z;
    return [x1, cp * y - sp * z1, sp * y + cp * z1];
  };
  const view = (p) => {
    const [x, y, z] = rotate(p);
    return [x, y, z + distance];
  };
  const project = ([x, y, z]) => [width / 2 + (focal * x) / z, height / 2 - (focal * y) / z];
  // The eye is at the origin of view space and the planet at (0, 0, distance): a point is hidden when the ray to it
  // enters the sphere before reaching it.
  const hidden = ([x, y, z]) => {
    const length = Math.hypot(x, y, z);
    const along = (z * distance) / length;
    const miss = distance * distance - along * along;
    if (miss >= EARTH_RADIUS * EARTH_RADIUS) return false;
    return along - Math.sqrt(EARTH_RADIUS * EARTH_RADIUS - miss) < length;
  };
  const planetRadius = (focal * EARTH_RADIUS) / Math.sqrt(distance * distance - EARTH_RADIUS * EARTH_RADIUS);
  return { yaw, pitch, rotate, view, project, hidden, planetRadius, centre: [width / 2, height / 2] };
}

// Seeded so the sky is the same on every visit.
function seededStars(count) {
  let seed = 0x2f6b9a1d;
  const random = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x297a2d39) >>> 0;
    return seed / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    const u = random() * 2 - 1;
    const t = random() * 2 * Math.PI;
    const s = Math.sqrt(1 - u * u);
    stars.push({ d: [s * Math.cos(t), u, s * Math.sin(t)], bright: random() > 0.84 });
  }
  return stars;
}

// Value noise on a lattice, sampled on the unit sphere: the continents.
function hash(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x, y, z) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - ix, y - iy, z - iz].map((f) => f * f * (3 - 2 * f));
  const mix = (a, b, t) => a + (b - a) * t;
  const corner = (dx, dy, dz) => hash(ix + dx, iy + dy, iz + dz);
  const face = (dz) => mix(mix(corner(0, 0, dz), corner(1, 0, dz), fx), mix(corner(0, 1, dz), corner(1, 1, dz), fx), fy);
  return mix(face(0), face(1), fz);
}

function isLand(x, y, z) {
  return noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.65 + noise(x * 5.3, y * 5.3 + 3, z * 5.3) * 0.35 > 0.52;
}

/**
 * Shade one cell of the planet disc. (u, v) is in [-1, 1]; returns 0 (night), 1 (dusk) or 2 (day).
 * `frame` carries the sun in view space and the sines and cosines of the inverse camera and the spin.
 */
function shadeCell(u, v, i, j, frame) {
  const rr = u * u + v * v;
  const nz = -Math.sqrt(1 - rr);
  // View space back to world space (inverse pitch, then inverse yaw), then into Earth's frame (inverse spin).
  const y1 = frame.cp * v + frame.sp * nz;
  const z1 = -frame.sp * v + frame.cp * nz;
  const wx = frame.cy * u + frame.sy * z1;
  const wz = -frame.sy * u + frame.cy * z1;
  const land = isLand(frame.cs * wx + frame.ss * wz, y1, -frame.ss * wx + frame.cs * wz);
  const light = Math.max(0, u * frame.sun[0] + v * frame.sun[1] + nz * frame.sun[2]);
  const rim = rr > 0.88 ? 0.28 + light * 0.4 : 0;
  const level = Math.min(2, (light * (land ? 1 : 0.42) + rim) * 2.3);
  const base = Math.floor(level);
  return Math.min(2, base + (level - base > BAYER[(j % 8) * 8 + (i % 8)] ? 1 : 0));
}

function renderPlanet(planet, camera, spin, levels) {
  const { image } = planet;
  const n = image.width;
  const frame = { sun: camera.rotate(SUN), cp: Math.cos(camera.pitch), sp: Math.sin(camera.pitch), cy: Math.cos(camera.yaw), sy: Math.sin(camera.yaw), cs: Math.cos(spin), ss: Math.sin(spin) };
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const v = 1 - ((j + 0.5) / n) * 2;
      const k = (j * n + i) * 4;
      if (u * u + v * v > 1) { image.data[k + 3] = 0; continue; }
      const colour = levels[shadeCell(u, v, i, j, frame)];
      image.data.set(colour, k);
      image.data[k + 3] = 255;
    }
  }
  planet.ctx.putImageData(image, 0, 0);
}

function orbitPoints(a, e, omega, from, to) {
  const points = [];
  for (let i = 0; i <= ORBIT_SAMPLES; i += 1) {
    const nu = from + ((to - from) * i) / ORBIT_SAMPLES;
    points.push(toWorld((a * (1 - e * e)) / (1 + e * Math.cos(nu)), omega + nu));
  }
  return points;
}

function strokePath(ctx, camera, points, { colour, dash = [], alpha = 1 }) {
  ctx.strokeStyle = colour;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  ctx.setLineDash(dash);
  ctx.beginPath();
  let open = false;
  for (const point of points) {
    const p = camera.view(point);
    if (camera.hidden(p)) { open = false; continue; }
    const [x, y] = camera.project(p);
    if (open) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    open = true;
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function marker(ctx, camera, point, text, colour) {
  const p = camera.view(point);
  if (camera.hidden(p)) return;
  const [x, y] = camera.project(p);
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
  ctx.fillText(text, x + 8, y - 6);
}

function drawStars(scene, camera) {
  const { ctx, width, height, colours } = scene;
  for (const star of scene.stars) {
    const [x, y, z] = camera.rotate(star.d);
    if (z <= 0.05) continue;
    // Stars sit at infinity, so they take a wide lens of their own and only turn with the camera.
    const [sx, sy] = [width / 2 + (width * 0.7 * x) / z, height / 2 - (width * 0.7 * y) / z];
    if (sx < 0 || sy < 0 || sx > width || sy > height) continue;
    ctx.fillStyle = star.bright ? colours.text : colours.muted;
    ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
  }
}

function drawOrbits(scene, state, camera) {
  const { ctx, colours, mission } = scene;
  const { r1, r2, transfer } = mission;
  ctx.font = scene.font;
  strokePath(ctx, camera, orbitPoints(r1, 0, 0, 0, 2 * Math.PI), { colour: colours.muted });
  strokePath(ctx, camera, orbitPoints(r2, 0, 0, 0, 2 * Math.PI), { colour: colours.muted });
  marker(ctx, camera, toWorld(r2, Math.PI * 0.62), 'GEO 35,786 km', colours.muted);
  if (state.leg.e === 0) return;
  // Periapsis sits at the burn for the climb and opposite it for the descent.
  const from = state.leg.M0 === 0 ? 0 : Math.PI;
  const omega = state.burnAngle - from;
  strokePath(ctx, camera, orbitPoints(transfer.a, transfer.e, omega, from, from + Math.PI), { colour: colours.accent, dash: [2, 5], alpha: 0.85 });
  marker(ctx, camera, toWorld(r1, omega), 'Pe', colours.accent);
  marker(ctx, camera, toWorld(r2, omega + Math.PI), 'Ap', colours.accent);
}

function drawCraft(scene, state, camera) {
  const { ctx, colours, trail } = scene;
  const here = toWorld(state.r, state.angle);
  if (scene.moving) trail.push(here);
  if (trail.length > TRAIL) trail.shift();
  ctx.strokeStyle = colours.accent;
  ctx.lineWidth = 1.5;
  for (let i = 1; i < trail.length; i += 1) {
    const a = camera.view(trail[i - 1]);
    const b = camera.view(trail[i]);
    if (camera.hidden(a) || camera.hidden(b)) continue;
    ctx.globalAlpha = (i / trail.length) ** 1.6;
    ctx.beginPath(); ctx.moveTo(...camera.project(a)); ctx.lineTo(...camera.project(b)); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const p = camera.view(here);
  if (camera.hidden(p)) return;
  const [x, y] = camera.project(p);
  if (state.sinceBurn < BURN_GLOW) {
    const t = state.sinceBurn / BURN_GLOW;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, 4 + t * 30, 0, 2 * Math.PI); ctx.stroke();
    ctx.fillStyle = colours.accent;
    ctx.fillText(`Burn, Δv ${state.leg.burn.toFixed(2)} km/s`, x + 12, y + 20);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = colours.accent;
  ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
}

function drawFrame(scene, state) {
  const { ctx, width, height } = scene;
  const camera = makeCamera(scene.yaw + scene.yawOffset, scene.pitch, width, height);
  ctx.clearRect(0, 0, width, height);
  drawStars(scene, camera);
  const radius = camera.planetRadius;
  const n = Math.max(8, Math.ceil((radius * 2) / CELL));
  if (scene.planet.image.width !== n) {
    scene.planet.canvas.width = scene.planet.canvas.height = n;
    scene.planet.image = scene.planet.ctx.createImageData(n, n);
  }
  renderPlanet(scene.planet, camera, (2 * Math.PI * state.elapsed) / SIDEREAL_DAY, scene.levels);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene.planet.canvas, camera.centre[0] - radius, camera.centre[1] - radius, radius * 2, radius * 2);
  drawOrbits(scene, state, camera);
  drawCraft(scene, state, camera);
}

function clock(seconds) {
  const s = Math.floor(seconds);
  return `T+ ${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function telemetry(state, mission) {
  return {
    phase: state.leg.name,
    time: clock(state.time),
    alt: `${whole.format(state.r - EARTH_RADIUS)} km`,
    vel: `${state.v.toFixed(2)} km/s`,
    dv: `${state.dv.toFixed(2)} of ${mission.budget.toFixed(2)} km/s`,
    warp: `${whole.format(state.warp)}×`,
  };
}

export { makeCamera, toWorld };

// Canvas colours come from the footer's own palette tokens. The canvas normalises any CSS colour to #rrggbb.
function readColours(root, ctx) {
  const style = getComputedStyle(root);
  const read = (name) => {
    ctx.fillStyle = style.getPropertyValue(name).trim();
    return ctx.fillStyle;
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const colours = { bg: read('--bg'), text: read('--text'), muted: read('--text-muted'), surface: read('--surface'), accent: read('--accent') };
  if (!Object.values(colours).every((c) => /^#[0-9a-f]{6}$/i.test(c))) throw new Error('orbit: footer palette tokens did not resolve to colours');
  return { colours, levels: [rgb(colours.bg), rgb(colours.surface), rgb(colours.text)] };
}

function createScene(canvas, root) {
  const ctx = canvas.getContext('2d');
  const planetCanvas = document.createElement('canvas');
  const planetCtx = planetCanvas.getContext('2d');
  if (!ctx || !planetCtx) return null;
  const { colours, levels } = readColours(root, ctx);
  const family = getComputedStyle(root).fontFamily;
  return {
    canvas, ctx, colours, levels, width: 0, height: 0, yaw: 0.5, yawOffset: 0, pitch: PITCH, aimYaw: 0, aimPitch: 0, moving: false,
    font: `600 11px ${family}`, stars: seededStars(STARS), trail: [], mission: buildMission(),
    planet: { canvas: planetCanvas, ctx: planetCtx, image: planetCtx.createImageData(1, 1) },
  };
}

function resize(scene) {
  const { canvas, ctx } = scene;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  scene.width = canvas.clientWidth;
  scene.height = canvas.clientHeight;
  canvas.width = Math.round(scene.width * ratio);
  canvas.height = Math.round(scene.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function writeTelemetry(fields, values) {
  for (const [key, node] of fields) if (node.textContent !== values[key]) node.textContent = values[key];
}

/**
 * Start the display in a footer. Returns a stop function, or null when the page has no orbit canvas.
 */
export function startOrbit(root) {
  const canvas = root.querySelector('[data-orbit]');
  if (!canvas) return null;
  const scene = createScene(canvas, root);
  if (!scene) return null;
  const fields = [...root.querySelectorAll('[data-t]')].map((node) => [node.dataset.t, node]);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let real = 0;
  let last = 0;
  let sinceWrite = Infinity;
  let frame = 0;
  let onScreen = false;

  const render = () => {
    const state = stateAt(scene.mission, real);
    drawFrame(scene, state);
    if (sinceWrite >= TELEMETRY_INTERVAL) { writeTelemetry(fields, telemetry(state, scene.mission)); sinceWrite = 0; }
  };
  const tick = (now) => {
    const step = last ? Math.min((now - last) / 1000, MAX_STEP) : 0;
    last = now;
    real += step;
    sinceWrite += step;
    const ease = Math.min(1, step * 3);
    scene.yaw += DRIFT * step;
    scene.yawOffset += (scene.aimYaw - scene.yawOffset) * ease;
    scene.pitch += (PITCH + scene.aimPitch - scene.pitch) * ease;
    render();
    frame = requestAnimationFrame(tick);
  };
  const update = () => {
    cancelAnimationFrame(frame);
    last = 0;
    scene.moving = onScreen && !document.hidden && !still.matches;
    if (scene.moving) frame = requestAnimationFrame(tick);
    else if (still.matches) { real = STILL_FRAME; scene.trail = []; sinceWrite = Infinity; render(); }
  };

  const observer = new ResizeObserver(() => { resize(scene); if (!scene.moving) { sinceWrite = Infinity; render(); } });
  observer.observe(canvas);
  const visible = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); });
  visible.observe(canvas);
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    scene.aimYaw = ((event.clientX - box.left) / box.width - 0.5) * 0.9;
    scene.aimPitch = ((event.clientY - box.top) / box.height - 0.5) * 0.35;
  });
  canvas.addEventListener('pointerleave', () => { scene.aimYaw = 0; scene.aimPitch = 0; });
  document.addEventListener('visibilitychange', update);
  still.addEventListener('change', update);
  return () => { cancelAnimationFrame(frame); observer.disconnect(); visible.disconnect(); document.removeEventListener('visibilitychange', update); still.removeEventListener('change', update); };
}
