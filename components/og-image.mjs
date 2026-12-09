import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import jpeg from 'jpeg-js';
import { PALETTE } from '../lib/palette.mjs';

// Share cards in the site's palette: charcoal on sand. The site sets type in the system font (SF on Apple devices), which
// cannot be bundled, so cards use Inter, the closest open-licensed match, at the site's two weights.
const FONTS = ['Regular', 'SemiBold'].map((weight) => fileURLToPath(new URL(`../scripts/fonts/Inter-${weight}.ttf`, import.meta.url)));
const PORTRAIT = new URL('../dist/assets/andile-mbele.jpg', import.meta.url);
export const ARTICLE_IMAGE = { width: 1200, height: 631 };
const { width: W, height: H } = ARTICLE_IMAGE;
const { bg: PAPER, text: INK, 'text-muted': MUTED } = PALETTE.light;
const LEFT = 88, TEXT_WIDTH = 940, BOLD_CHAR_EM = 0.54, MAX_LINES = 4, TITLE_HEIGHT = 330;
const SIZES = [96, 80, 68, 58];
// Titles track in like the site's display size (--track-0).
const TITLE_TRACKING = -0.015;
const tracking = (size) => (size * TITLE_TRACKING).toFixed(2);
// Link previewers such as WhatsApp drop images much over 300 KB.
const JPEG_QUALITY = 86;
const MAX_CARD_BYTES = 300_000;

const escapeXML = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/**
 * Greedy word wrap using an average bold glyph width, measured wide so titles never overflow. A word wider than a line keeps its own line.
 */
export function wrapTitle(title, size) {
  const limit = Math.floor(TEXT_WIDTH / (size * BOLD_CHAR_EM));
  const lines = [];
  for (const word of title.trim().split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && (last + ' ' + word).length <= limit) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
  }
  return lines;
}

const linesThatFit = (size) => Math.min(MAX_LINES, Math.floor(TITLE_HEIGHT / (size * 1.08)));

/**
 * Largest size whose wrapped title fits the title area; the longest titles are cut with an ellipsis.
 */
export function fitTitle(title) {
  for (const size of SIZES) {
    const lines = wrapTitle(title, size);
    if (lines.length <= linesThatFit(size)) return { size, lines };
  }
  const size = SIZES.at(-1);
  const max = linesThatFit(size);
  const lines = wrapTitle(title, size).slice(0, max);
  lines[max - 1] += '…';
  return { size, lines };
}

function frame(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/><text x="${LEFT}" y="84" font-family="Inter" font-weight="600" font-size="24" fill="${INK}">Andile Mbele</text>${inner}<text x="${LEFT}" y="${H - 64}" font-family="Inter" font-weight="400" font-size="24" fill="${MUTED}">andilembele.com</text></svg>`;
}

function toJpeg(svg) {
  const image = new Resvg(svg, { fitTo: { mode: 'original' }, font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Inter' } }).render();
  const { data } = jpeg.encode({ data: image.pixels, width: image.width, height: image.height }, JPEG_QUALITY);
  assert.ok(data.length <= MAX_CARD_BYTES, `Share card is ${data.length} bytes, over the ${MAX_CARD_BYTES}-byte preview limit`);
  return data;
}

/**
 * Page or article card: a small label above the title, as JPEG.
 */
export async function renderArticleCard({ title, label }) {
  assert.ok(title.trim(), 'renderArticleCard: title is required');
  const { size, lines } = fitTitle(title);
  const lineHeight = Math.round(size * 1.08);
  const top = Math.round(340 - ((lines.length - 1) * lineHeight) / 2 + size * 0.35);
  const tspans = lines.map((line, i) => `<tspan x="${LEFT}" y="${top + i * lineHeight}">${escapeXML(line)}</tspan>`).join('');
  const eyebrow = `<text x="${LEFT}" y="${top - size - 10}" font-family="Inter" font-weight="400" font-size="24" fill="${MUTED}">${escapeXML(label)}</text>`;
  return toJpeg(frame(`${eyebrow}<text font-family="Inter" font-weight="600" font-size="${size}" letter-spacing="${tracking(size)}" fill="${INK}">${tspans}</text>`));
}

/**
 * The site card used by the homepage and anything without its own: portrait, name, and positioning.
 */
export async function renderSiteCardJpeg({ positioning }) {
  assert.ok(positioning.trim(), 'renderSiteCardJpeg: positioning is required');
  const portrait = 'data:image/jpeg;base64,' + (await readFile(PORTRAIT)).toString('base64');
  const { lines } = { lines: wrapTitle(positioning, 58).slice(0, 4) };
  const tspans = lines.map((line, i) => `<tspan x="${LEFT}" y="${250 + i * 66}">${escapeXML(line)}</tspan>`).join('');
  const photo = `<defs><clipPath id="p"><circle cx="1010" cy="200" r="86"/></clipPath></defs><image xlink:href="${portrait}" x="924" y="114" width="172" height="172" preserveAspectRatio="xMidYMid slice" clip-path="url(#p)"/>`;
  return toJpeg(frame(`${photo}<text font-family="Inter" font-weight="600" font-size="58" letter-spacing="${tracking(58)}" fill="${INK}">${tspans}</text>`));
}

/**
 * The favicon: a sand "a" on a charcoal tile, in the site's system font stack so it matches the wordmark.
 */
export function renderFavicon() {
  const { bg, text } = PALETTE.light;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${text}"/><text x="32" y="45" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif" font-size="44" font-weight="600" fill="${bg}">a</text></svg>\n`;
}
