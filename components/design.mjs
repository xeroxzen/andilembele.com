import { escapeHTML as e, markdown } from '../dist/blog/markdown.js';
import { STATUSES } from '../lib/content.mjs';
import { PALETTE, TOKEN_NAMES, CONTRAST_PAIRS, contrast } from '../lib/palette.mjs';
import { block, sectionHeading, callout, props, pageHeader } from './blocks.mjs';

// /design: the style guide. Unlisted and noindex; the nav toggle switches it between themes.

const SAMPLE_CODE = '```ts\n// Retry with jitter, bounded.\nexport async function retry<T>(run: () => Promise<T>, attempts = 3): Promise<T> {\n  for (let i = 1; i <= attempts; i += 1) {\n    try { return await run(); } catch (error) { if (i === attempts) throw error; }\n    await sleep(2 ** i * 100 + Math.random() * 50);\n  }\n  throw new Error("unreachable");\n}\n```';

function tokens() {
  const row = (name) => `<tr><td><span class="swatch swatch-${name}" aria-hidden="true"></span><code>--${name}</code></td><td><code>${PALETTE.light[name]}</code></td><td><code>${PALETTE.dark[name]}</code></td></tr>`;
  return `<table class="design-table"><thead><tr><th>Token</th><th>Light</th><th>Dark</th></tr></thead><tbody>${TOKEN_NAMES.map(row).join('')}</tbody></table>`;
}

function sizes() {
  return '<div class="design-sizes"><p class="design-size-0">Size 0, Semibold</p><p class="design-size-1">Size 1, Semibold</p><p class="design-size-2">Size 2, Semibold</p><p>Size 3, Regular. <strong>Size 3, Semibold.</strong></p><p class="design-note">Size 4, Regular.</p></div>';
}

function buttons() {
  const states = [['Default', ''], ['Hover', ' is-hover'], ['Focus', ' is-focus']];
  const row = (cls, label) => `<div class="design-row">${states.map(([state, s]) => `<span class="button${cls}${s}">${label}, ${state.toLowerCase()}</span>`).join('')}</div>`;
  return row(' button-primary', 'Primary') + row('', 'Secondary');
}

function contrastReport() {
  const ratio = (fg, bg, theme) => contrast(PALETTE[theme][fg], PALETTE[theme][bg]);
  const cell = (r, min) => `<td class="${r >= min ? '' : 'design-fail'}">${r.toFixed(2)}</td>`;
  const rows = CONTRAST_PAIRS.map(([fg, bg, min]) => `<tr><td>${e(fg)} on ${e(bg)}</td><td>${min}</td>${cell(ratio(fg, bg, 'light'), min)}${cell(ratio(fg, bg, 'dark'), min)}</tr>`);
  return `<table class="design-table"><thead><tr><th>Pair</th><th>Min</th><th>Light</th><th>Dark</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

export function designPage() {
  const sections = [
    ['Type', sizes()],
    ['Tokens', tokens()],
    ['Buttons', buttons()],
    ['Properties', `<p>${props([...STATUSES, 'Security', 'Rust', 'Go'])}</p>`],
    ['Callouts', callout({ title: 'Note', body: '<p>Callouts sit on the surface shade.</p>' })],
    ['Code', `<div class="prose">${markdown(SAMPLE_CODE)}<p>Inline <code>const ok = true</code> in a sentence.</p></div>`],
    ['Contrast', contrastReport()],
  ];
  const main = pageHeader({ title: 'Design', lead: 'Charcoal and Sand, three shades between them, and the system San Francisco stack in Regular and Semibold at five tracked sizes. Use the theme switch in the header to see dark mode.' })
    + sections.map(([title, inner]) => block(sectionHeading(title) + inner)).join('');
  return { path: '/design/', title: 'Design · Andile Jaden Mbele', description: 'Style guide.', current: '', main, mainClass: 'page-wide', card: null, noindex: true };
}
