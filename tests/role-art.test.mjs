import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ACCENT, EMPTY, INK, MOTIF_NAMES, MUTED, renderMotif } from '../src/client/motifs.js';
import { revealOrder, shownCell } from '../src/client/role-art.js';
import { loadContent } from '../lib/content.mjs';

test('every motif draws a visible image with one accent mark', () => {
  for (const name of MOTIF_NAMES) {
    const cells = renderMotif(name, 110, 44);
    const count = (value) => cells.filter((c) => c === value).length;
    const inked = cells.length - count(EMPTY);
    assert.ok(inked > cells.length * 0.08 && inked < cells.length * 0.85, `${name} covers ${inked} of ${cells.length} cells`);
    assert.ok(count(INK) > 0 && count(MUTED) > 0, `${name} uses both shades`);
    assert.ok(count(ACCENT) > 0 && count(ACCENT) < inked * 0.25, `${name} accent is a mark, not a fill`);
  }
});

test('motifs are deterministic and reject bad grids', () => {
  for (const name of MOTIF_NAMES) assert.deepEqual(renderMotif(name, 60, 30), renderMotif(name, 60, 30), name);
  assert.throws(() => renderMotif('software', 0, 10), RangeError);
  assert.throws(() => renderMotif('nope', 10, 10), /unknown motif/);
});

test('the dissolve goes from a ghost to the full image', () => {
  const [w, h] = [80, 30];
  const cells = renderMotif('founding', w, h);
  const order = revealOrder(w, h);
  const at = (t) => cells.map((c, k) => shownCell(c, order[k], t));
  const ghost = at(0);
  assert.ok(ghost.every((c) => c === EMPTY || c === MUTED), 'the ghost is muted only');
  const ghosted = ghost.filter((c) => c !== EMPTY).length;
  const inked = cells.filter((c) => c !== EMPTY).length;
  assert.ok(ghosted > 0 && ghosted < inked * 0.35, `ghost shows ${ghosted} of ${inked} cells`);
  assert.deepEqual(at(1), cells);
  let previous = 0;
  for (let t = 0; t <= 1; t += 0.1) {
    const exact = at(t).filter((c, k) => c === cells[k] && c !== EMPTY).length;
    assert.ok(exact >= previous, 'cells only ever appear as t grows');
    previous = exact;
  }
});

test('every role names a motif, and the home page draws each one', async () => {
  const { site } = await loadContent();
  for (const role of site.openTo) assert.ok(MOTIF_NAMES.includes(role.art), role.title);
  const home = await readFile(new URL('../out/index.html', import.meta.url), 'utf8');
  for (const role of site.openTo) assert.ok(home.includes(`data-role-art="${role.art}" aria-hidden="true"`), role.art);
});
