import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ACCENT, EMPTY, INK, MOTIF_NAMES, MUTED, PROJECT_MOTIFS, ROLE_MOTIFS, renderMotif } from '../src/client/motifs.js';
import { revealOrder, shownCell } from '../src/client/art.js';
import { loadContent } from '../lib/content.mjs';

test('every motif draws a visible image with a small accent mark', () => {
  for (const name of MOTIF_NAMES) {
    const { cells } = renderMotif(name, 181, 66);
    const count = (value) => cells.filter((c) => c === value).length;
    const inked = cells.length - count(EMPTY);
    assert.ok(inked > cells.length * 0.03 && inked < cells.length * 0.6, `${name} covers ${inked} of ${cells.length} cells`);
    assert.ok(count(INK) > 0 && count(MUTED) > 0, `${name} uses both shades`);
    assert.ok(count(ACCENT) > 0 && count(ACCENT) < cells.length * 0.03, `${name} accent is a mark, not a fill: ${count(ACCENT)} of ${cells.length} cells`);
  }
});

test('motifs are deterministic and reject bad grids', () => {
  for (const name of MOTIF_NAMES) assert.deepEqual(renderMotif(name, 90, 33), renderMotif(name, 90, 33), name);
  assert.throws(() => renderMotif('software', 0, 10), RangeError);
  assert.throws(() => renderMotif('nope', 10, 10), /unknown motif/);
});

test('a role image rests on its key lines and dissolves to the full image', () => {
  const [w, h] = [181, 66];
  for (const name of ROLE_MOTIFS) {
    const { cells, rest } = renderMotif(name, w, h);
    const order = revealOrder(w, h);
    const at = (t) => cells.map((c, k) => shownCell(c, rest[k], order[k], t));
    const resting = at(0);
    assert.ok(resting.every((c, k) => c === EMPTY || (c === MUTED && cells[k] !== EMPTY)), `${name}: the rest state is muted and only where the image is`);
    assert.ok(resting.some((c) => c === MUTED), `${name}: the rest state is visible`);
    assert.deepEqual(at(1), cells, name);
    let previous = 0;
    for (let t = 0; t <= 1; t += 0.1) {
      const exact = at(t).filter((c, k) => c === cells[k] && c !== EMPTY).length;
      assert.ok(exact >= previous, `${name}: cells only ever appear as t grows`);
      previous = exact;
    }
  }
});

test('a project image rests in full and hover only adds a highlight', () => {
  for (const name of PROJECT_MOTIFS) {
    const { cells, rest } = renderMotif(name, 240, 75);
    const changed = cells.filter((c, k) => c !== rest[k]);
    assert.ok(rest.filter((c) => c !== EMPTY).length > changed.length, `${name}: most of the picture shows at rest`);
    assert.ok(changed.length > 0, `${name}: hover changes something`);
    assert.ok(cells.some((c, k) => c === ACCENT && rest[k] !== ACCENT), `${name}: the highlight brings the accent`);
  }
});

test('roles and featured projects name images, and pages draw them', async () => {
  const { site, projects } = await loadContent();
  const home = await readFile(new URL('../out/index.html', import.meta.url), 'utf8');
  for (const role of site.openTo) assert.ok(home.includes(`data-art="${role.art}" aria-hidden="true"`), role.art);
  // Role cards are links on the home page, so keyboard users can reach the image too; the contact page lists them plain.
  for (const role of site.openTo) assert.ok(home.includes(`<a class="role-link" href="/contact/">${role.title}</a>`), role.title);
  const contact = await readFile(new URL('../out/contact/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(contact, /role-link/);
  for (const p of projects.filter((p) => p.featured)) {
    assert.ok(p.art, `featured project ${p.title} needs an image`);
    assert.ok(home.includes(`data-art="${p.art}"`), p.art);
  }
  const listing = await readFile(new URL('../out/projects/index.html', import.meta.url), 'utf8');
  const board = listing.slice(listing.indexOf('class="board"'));
  assert.ok(listing.includes('class="card-art js-only" data-art='), 'the gallery view draws images');
  assert.doesNotMatch(board, /data-art=/, 'board cards keep their icons');
});

test('project pages open with their image and facts, and link on with the neighbours\' images', async () => {
  const { projects } = await loadContent();
  for (const [index, p] of projects.entries()) {
    const page = await readFile(new URL(`../out/projects/${p.slug}/index.html`, import.meta.url), 'utf8');
    assert.ok(page.includes(`<figure class="project-art js-only"><canvas data-art="${p.art}" aria-hidden="true"></canvas></figure>`), `${p.slug}: banner`);
    assert.match(page, /<dl class="project-facts">.*?<dt>Domain<\/dt>/, `${p.slug}: facts`);
    assert.equal(page.includes('<dt>Stack</dt>'), p.stack.length > 0, `${p.slug}: Stack shows only when there is one`);
    assert.doesNotMatch(page, /class="empty"|>Empty</, `${p.slug}: no empty facts`);
    const next = projects[(index + 1) % projects.length];
    assert.ok(page.includes(`<a class="pager-card" href="/projects/${next.slug}/"><canvas class="card-art js-only" data-art="${next.art}"`), `${p.slug}: next card`);
  }
});
