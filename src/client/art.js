// Card images (motifs.js). Each card shows its image's rest state; hovering or focusing the card dissolves the full
// image in, cell by cell in a seeded random order. Role cards rest on their key lines; project cards rest on the full
// picture and gain a highlight. Touch screens, which cannot hover, show the full image, and
// reduced motion swaps it in without the dissolve.
import { hash } from './dither.js';
import { ACCENT, EMPTY, INK, MUTED, renderMotif } from './motifs.js';

const CELL = 2;
const DURATION = 0.32;
const MAX_STEP = 0.1;

function readColours(element, ctx) {
  const style = getComputedStyle(element);
  const read = (name) => {
    ctx.fillStyle = style.getPropertyValue(name).trim();
    return ctx.fillStyle;
  };
  const hexes = { [MUTED]: read('--text-muted'), [INK]: read('--text'), [ACCENT]: read('--accent') };
  if (!Object.values(hexes).every((c) => /^#[0-9a-f]{6}$/i.test(c))) throw new Error('art: palette tokens did not resolve to colours');
  const rgb = {};
  for (const [key, hex] of Object.entries(hexes)) rgb[key] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return rgb;
}

/** Order in which cells appear: seeded and evenly spread. Values in [0, 1). */
export function revealOrder(w, h) {
  const order = new Float32Array(w * h);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) order[j * w + i] = hash(i, j, 41);
  return order;
}

/** The colour index shown for a cell at reveal progress `t` in [0, 1]: its rest colour until its turn, then its final one. */
export function shownCell(final, rest, order, t) {
  return order < t ? final : rest;
}

function createCard(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx, name: canvas.dataset.art, host: canvas.parentElement, t: 0, target: 0, w: 0, h: 0, cells: null, rest: null, order: null, image: null, colours: null };
}

function layout(card) {
  // A card in a hidden view has no width yet; it is laid out when the view shows and the observer fires.
  const width = card.host.clientWidth;
  if (width === 0) return;
  const w = Math.max(8, Math.floor(width / CELL));
  const h = Math.max(8, Math.round(card.canvas.clientHeight / CELL));
  if (w === card.w && h === card.h) return;
  Object.assign(card, { w, h, ...renderMotif(card.name, w, h), order: revealOrder(w, h), image: card.ctx.createImageData(w, h) });
  card.canvas.width = w;
  card.canvas.height = h;
  card.canvas.style.width = `${w * CELL}px`;
}

function draw(card) {
  const { cells, rest, order, image, colours, t } = card;
  if (!cells || !colours) return;
  for (let k = 0; k < cells.length; k += 1) {
    const shown = shownCell(cells[k], rest[k], order[k], t);
    if (shown === EMPTY) { image.data[k * 4 + 3] = 0; continue; }
    image.data.set(colours[shown], k * 4);
    image.data[k * 4 + 3] = 255;
  }
  card.ctx.putImageData(image, 0, 0);
}

/** Start every card image under `root`. */
export function startArt(root) {
  const cards = [...root.querySelectorAll('canvas[data-art]')].map(createCard).filter(Boolean);
  if (!cards.length) return;
  const hover = window.matchMedia('(hover: hover)');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let last = 0;

  const tick = (now) => {
    const step = last ? Math.min((now - last) / 1000, MAX_STEP) : 0;
    last = now;
    let moving = false;
    for (const card of cards) {
      if (card.t === card.target) continue;
      const delta = step / DURATION;
      card.t = card.target > card.t ? Math.min(card.target, card.t + delta) : Math.max(card.target, card.t - delta);
      draw(card);
      moving = moving || card.t !== card.target;
    }
    frame = moving ? requestAnimationFrame(tick) : 0;
    if (!moving) last = 0;
  };
  const aim = (card, target) => {
    card.target = hover.matches ? target : 1;
    if (still.matches || !hover.matches) { card.t = card.target; draw(card); return; }
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const recolour = () => {
    for (const card of cards) { card.colours = readColours(card.canvas, card.ctx); draw(card); }
  };
  const refresh = () => {
    for (const card of cards) { layout(card); aim(card, card.target); draw(card); }
  };

  const resized = new ResizeObserver(refresh);
  for (const card of cards) {
    card.host.addEventListener('pointerenter', () => aim(card, 1));
    card.host.addEventListener('pointerleave', () => aim(card, 0));
    // Project cards are links, so keyboard focus shows the highlight too.
    card.host.addEventListener('focusin', () => aim(card, 1));
    card.host.addEventListener('focusout', () => aim(card, 0));
    resized.observe(card.host);
  }
  new MutationObserver(recolour).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolour);
  hover.addEventListener('change', refresh);
  recolour();
  refresh();
}
