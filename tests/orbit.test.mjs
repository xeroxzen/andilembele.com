import test from 'node:test';
import assert from 'node:assert/strict';
import { EARTH_RADIUS, GEO, LEO, MU, buildMission, hohmann, onEllipse, period, solveKepler, speed, stateAt } from '../src/client/kepler.js';
import { makeCamera, telemetry, toWorld } from '../src/client/orbit.js';
import { renderFooter } from '../components/footer.mjs';

const close = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} is not within ${tolerance} of ${expected}`);

test('LEO to GEO matches the textbook Hohmann transfer', () => {
  const t = hohmann(LEO, GEO);
  close(t.dv1, 2.40, 0.01, 'first burn');
  close(t.dv2, 1.46, 0.01, 'second burn');
  close(t.time / 3600, 5.29, 0.01, 'transfer hours');
  close(speed(LEO, LEO), 7.67, 0.01, 'LEO speed');
  close(speed(GEO, GEO), 3.07, 0.01, 'GEO speed');
  close(period(GEO), 86164, 5, 'GEO period is a sidereal day');
});

test('Kepler solutions satisfy Kepler’s equation', () => {
  for (const e of [0, 0.1, 0.5, 0.723, 0.95]) {
    for (let i = 0; i <= 40; i += 1) {
      const M = -7 + (i * 14) / 40;
      const E = solveKepler(M, e);
      close(E - e * Math.sin(E), M, 1e-9, `e=${e} M=${M}`);
    }
  }
  assert.throws(() => solveKepler(1, 1), RangeError);
  assert.throws(() => period(-1), RangeError);
});

test('the transfer ellipse touches both orbits', () => {
  const { a, e } = hohmann(LEO, GEO);
  close(onEllipse(a, e, 0).r, LEO, 1e-6, 'periapsis');
  close(onEllipse(a, e, Math.PI).r, GEO, 1e-6, 'apoapsis');
});

test('the mission is continuous across every burn and every cycle', () => {
  const mission = buildMission();
  close(mission.budget, 2 * (hohmann(LEO, GEO).dv1 + hohmann(LEO, GEO).dv2), 1e-9, 'budget');
  const ends = mission.legs.map((_, i) => mission.legs.slice(0, i + 1).reduce((s, l) => s + l.seconds, 0));
  for (const end of [...ends, mission.seconds * 2]) {
    const before = stateAt(mission, end - 1e-7);
    const after = stateAt(mission, end + 1e-7);
    close(Math.hypot(before.x - after.x, before.y - after.y), 0, 1, `position at ${end}s`);
    assert.ok(after.elapsed >= before.elapsed, `elapsed time runs backwards at ${end}s`);
  }
  const energy = (s) => s.v ** 2 / 2 - MU / s.r;
  for (let t = 0; t < mission.seconds; t += 0.37) {
    const s = stateAt(mission, t);
    close(energy(s), -MU / (2 * s.leg.a), 1e-6, `orbital energy at ${t}s`);
    assert.ok(s.r >= EARTH_RADIUS, 'the craft never goes underground');
  }
});

test('the planet hides what is behind it and nothing in front', () => {
  const camera = makeCamera(0, 0, 800, 600);
  assert.equal(camera.hidden(camera.view([0, 0, GEO])), true, 'directly behind');
  assert.equal(camera.hidden(camera.view([0, 0, -GEO])), false, 'directly in front');
  assert.equal(camera.hidden(camera.view([GEO, 0, 0])), false, 'off to the side');
  assert.equal(camera.hidden(camera.view(toWorld(EARTH_RADIUS * 0.5, 1))), true, 'inside the planet');
});

test('telemetry reads like a flight display', () => {
  const mission = buildMission();
  const values = telemetry(stateAt(mission, 0), mission);
  assert.deepEqual(Object.keys(values), ['phase', 'time', 'alt', 'vel', 'dv', 'warp']);
  assert.match(values.time, /^T\+ \d{2}:\d{2}:\d{2}$/);
  assert.equal(values.alt, '400 km');
  const footer = renderFooter();
  for (const key of Object.keys(values)) assert.ok(footer.includes(`data-t="${key}"`), `footer has no ${key} readout`);
});
