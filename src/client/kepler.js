// Two-body orbital mechanics for the footer: a Hohmann transfer from low Earth orbit to geostationary and back.
// Pure functions, shared by the footer markup (static numbers) and the canvas (live state). Units: km, s, km/s.

export const MU = 398600.4418;
export const EARTH_RADIUS = 6378.137;
export const LEO = EARTH_RADIUS + 400;
export const GEO = 42164.17;
export const SIDEREAL_DAY = 86164.1;
export const INCLINATION = 28.5 * Math.PI / 180;

const KEPLER_ITERATIONS = 16;
const KEPLER_TOLERANCE = 1e-12;
const TAU = 2 * Math.PI;

function requirePositive(name, value) {
  if (!(Number.isFinite(value) && value > 0)) throw new RangeError(`${name} must be a positive number, got ${value}`);
}

export function period(a) {
  requirePositive('period: a', a);
  return TAU * Math.sqrt(a ** 3 / MU);
}

/** Vis-viva: speed at radius r on an orbit with semi-major axis a. */
export function speed(r, a) {
  requirePositive('speed: r', r);
  requirePositive('speed: a', a);
  const v2 = MU * (2 / r - 1 / a);
  if (v2 < 0) throw new RangeError('speed: r lies outside the orbit');
  return Math.sqrt(v2);
}

/** The two burns and the coast between circular orbits r1 and r2. */
export function hohmann(r1, r2) {
  requirePositive('hohmann: r1', r1);
  requirePositive('hohmann: r2', r2);
  const a = (r1 + r2) / 2;
  const dv1 = Math.abs(speed(r1, a) - speed(r1, r1));
  const dv2 = Math.abs(speed(r2, r2) - speed(r2, a));
  return { a, e: Math.abs(r2 - r1) / (r1 + r2), dv1, dv2, time: period(a) / 2 };
}

/** Eccentric anomaly E from mean anomaly M (Newton's method, bounded). */
export function solveKepler(M, e) {
  if (!(e >= 0 && e < 1)) throw new RangeError('solveKepler: e must be in [0, 1)');
  const m = ((M % TAU) + TAU) % TAU;
  let E = e < 0.8 ? m : Math.PI;
  for (let i = 0; i < KEPLER_ITERATIONS; i += 1) {
    const step = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < KEPLER_TOLERANCE) return E + (M - m);
  }
  throw new Error('solveKepler: did not converge');
}

/** Radius and true anomaly at mean anomaly M. */
export function onEllipse(a, e, M) {
  const E = solveKepler(M, e);
  const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  return { r: a * (1 - e * Math.cos(E)), nu };
}

/**
 * The mission, one cycle of four burns: climb, hold at GEO, descend, park. `seconds` is how long each leg plays on
 * screen. Each leg: { name, a, e, omega, M0, sim, seconds, burn }. `burn` is the Δv spent at the leg's start;
 * omega is the angle of periapsis and M0 the mean anomaly the leg starts at (0 at periapsis, π at apoapsis).
 */
export function buildMission({ r1 = LEO, r2 = GEO, parkLaps = 1.3, highLaps = 0.35 } = {}) {
  const t = hohmann(r1, r2);
  const highEnd = Math.PI + highLaps * TAU;
  const lowStart = highEnd + Math.PI;
  const legs = [
    { name: 'Transfer coast', a: t.a, e: t.e, omega: 0, M0: 0, sim: t.time, seconds: 5.5, burn: t.dv1 },
    { name: 'Geostationary orbit', a: r2, e: 0, omega: Math.PI, M0: 0, sim: highLaps * period(r2), seconds: 4.5, burn: t.dv2 },
    { name: 'Descent coast', a: t.a, e: t.e, omega: lowStart, M0: Math.PI, sim: t.time, seconds: 5.5, burn: t.dv2 },
    { name: 'Parking orbit', a: r1, e: 0, omega: lowStart, M0: 0, sim: parkLaps * period(r1), seconds: 4.5, burn: t.dv1 },
  ];
  const drift = lowStart + parkLaps * TAU;
  return { legs, transfer: t, drift, r1, r2, budget: 2 * (t.dv1 + t.dv2), seconds: legs.reduce((s, l) => s + l.seconds, 0), sim: legs.reduce((s, l) => s + l.sim, 0) };
}

/**
 * Where the craft is `real` seconds into the animation. Angles are measured in the orbital plane.
 * Returns { leg, x, y, r, v, angle, time, elapsed, dv, warp, sinceBurn, burnAngle }; time restarts each cycle, elapsed does not.
 */
export function stateAt(mission, real) {
  if (!(Number.isFinite(real) && real >= 0)) throw new RangeError('stateAt: real must be a non-negative number');
  const cycle = Math.floor(real / mission.seconds);
  let local = real - cycle * mission.seconds;
  let time = 0;
  let dv = 0;
  for (const leg of mission.legs) {
    dv += leg.burn;
    if (local < leg.seconds || leg === mission.legs.at(-1)) {
      const fraction = Math.min(local / leg.seconds, 1);
      const M = leg.M0 + TAU * (fraction * leg.sim) / period(leg.a);
      const { r, nu } = onEllipse(leg.a, leg.e, M);
      const angle = leg.omega + nu + cycle * mission.drift;
      const burnAngle = leg.omega + (leg.M0 === 0 ? 0 : Math.PI) + cycle * mission.drift;
      return { leg, x: r * Math.cos(angle), y: r * Math.sin(angle), r, v: speed(r, leg.a), angle, time: time + fraction * leg.sim, elapsed: cycle * mission.sim + time + fraction * leg.sim, dv, warp: leg.sim / leg.seconds, sinceBurn: leg.burn ? local : Infinity, burnAngle };
    }
    local -= leg.seconds;
    time += leg.sim;
  }
  throw new Error('stateAt: mission has no legs');
}
