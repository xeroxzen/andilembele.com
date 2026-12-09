// Card images, drawn from code. Each motif paints intensities into a two-layer grid (draw.js): what shows at rest and
// what hover adds. `renderMotif` turns them into colour indices: 0 empty, 1 muted, 2 ink, 3 accent. Everything is
// seeded, so an image is the same on every visit.
import { ditherLevel } from './dither.js';
import { ACCENT, EMPTY, INK, MUTED, makeBuffer } from './draw.js';
import { ROLES } from './role-motifs.js';
import { PROJECTS } from './project-motifs.js';

export { ACCENT, EMPTY, INK, MUTED };

// Role images show their key lines at rest; project images show in full at rest and add a highlight on hover.
export const ROLE_MOTIFS = Object.keys(ROLES);
export const PROJECT_MOTIFS = Object.keys(PROJECTS);
export const MOTIF_NAMES = [...ROLE_MOTIFS, ...PROJECT_MOTIFS];

function colourAt(layer, k, i, j) {
  return layer.accent[k] ? ACCENT : [EMPTY, MUTED, INK][ditherLevel(layer.value[k], 3, i, j)];
}

/**
 * The image for motif `name` on a w x h grid: `cells` is the full image (one colour index per cell) and `rest` is
 * what shows before hover. For a role, rest is the key lines (ink and accent) in the muted shade; for a project,
 * rest is the base layer as drawn, and hover adds the highlight layer.
 */
export function renderMotif(name, w, h) {
  const role = Object.hasOwn(ROLES, name);
  const draw = role ? ROLES[name] : PROJECTS[name];
  if (!draw || (!role && !Object.hasOwn(PROJECTS, name))) throw new Error('renderMotif: unknown motif ' + name);
  const b = makeBuffer(w, h);
  draw(b);
  const merged = { value: b.base.value.map((v, k) => Math.max(v, b.hover.value[k])), accent: b.base.accent.map((a, k) => a | b.hover.accent[k]) };
  const cells = new Uint8Array(w * h);
  const rest = new Uint8Array(w * h);
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = j * w + i;
      cells[k] = colourAt(merged, k, i, j);
      if (role) rest[k] = cells[k] === INK || cells[k] === ACCENT ? MUTED : EMPTY;
      else rest[k] = colourAt(b.base, k, i, j);
    }
  }
  return { cells, rest };
}
