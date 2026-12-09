import assert from 'node:assert/strict';
import { escapeHTML as e } from '../dist/blog/markdown.js';

// Building blocks shared by every page. Each returns an HTML string; callers escape nothing themselves
// except where a parameter is documented as HTML.

const MAX_ITEMS = 200;

/**
 * A page section. `inner` is HTML. Blocks show a drag handle on hover.
 */
export function block(inner, { tag = 'section', className = '', label = '' } = {}) {
  assert.match(tag, /^(section|div|aside|article|figure)$/, 'block: unsupported tag');
  const classes = ['block', className].filter(Boolean).join(' ');
  return `<${tag} class="${classes}"${label ? ` aria-label="${e(label)}"` : ''}>${inner}</${tag}>`;
}

/**
 * A section heading with an optional "see all" link on the right.
 */
export function sectionHeading(text, { id = '', more = null } = {}) {
  const link = more ? `<a class="section-more" href="${e(more.href)}">${e(more.label)} <span aria-hidden="true">→</span></a>` : '';
  return `<div class="section-heading"><h2${id ? ` id="${e(id)}"` : ''}>${e(text)}</h2>${link}</div>`;
}

/**
 * Callout with a title. `body` is HTML. The classes match the Markdown renderer's callouts.
 */
export function callout({ title, body, tone = 'note' }) {
  assert.match(tone, /^(note|tip|important|warning|caution)$/, 'callout: unknown tone');
  return `<aside class="callout callout-${tone}"><p class="callout-title">${e(title)}</p>${body}</aside>`;
}

/**
 * Toggle block built on <details>, so it opens with the keyboard and without JavaScript. `body` is HTML.
 */
export function toggle(summary, body) {
  return `<details class="toggle"><summary>${e(summary)}</summary><div class="toggle-body">${body}</div></details>`;
}

export function quote(text, cite = '') {
  return `<figure class="quote"><blockquote><p>${e(text)}</p></blockquote>${cite ? `<figcaption>${e(cite)}</figcaption>` : ''}</figure>`;
}

/**
 * A property value, as in a database cell: plain text, or nothing when the value is empty.
 * Adjacent values are separated by commas in CSS.
 */
export const prop = (value) => (value ? `<span class="prop">${e(value)}</span>` : '');
export const props = (values) => values.map(prop).join('');

/**
 * Square page icon: one or two letters.
 */
export function pageIcon(icon, size = '') {
  return `<span class="page-icon${size ? ' page-icon-' + size : ''}" aria-hidden="true">${e(icon)}</span>`;
}

/**
 * Page header block: title and a lead paragraph.
 */
export function pageHeader({ title, lead = '', eyebrow = '' }) {
  return `<header class="page-header">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1 class="page-title">${e(title)}</h1>${lead ? `<p class="lead">${e(lead)}</p>` : ''}</header>`;
}

/**
 * A titled list of links in Notion's list view. Items: { title, href, meta, external }.
 */
export function listView(items) {
  assert.ok(items.length <= MAX_ITEMS, 'listView: too many items');
  const row = (item) => {
    const target = item.external ? ' target="_blank" rel="noopener"' : '';
    const arrow = item.external ? '↗' : '→';
    return `<li><a class="list-row" href="${e(item.href)}"${target}><span class="list-title">${e(item.title)}</span><span class="list-meta">${e(item.meta)}</span><span class="list-arrow" aria-hidden="true">${arrow}</span></a></li>`;
  };
  return `<ul class="list-view">${items.map(row).join('')}</ul>`;
}

/**
 * Gallery card for a database item. `item.props` is HTML from the property helpers. A card with `item.art` shows that
 * drawn image (by /site.js) in place of its icon; `art: false` keeps the icon, as on narrow board cards.
 */
export function galleryCard(item, { art = true } = {}) {
  const image = art && item.art ? `<canvas class="card-art js-only" data-art="${e(item.art)}" aria-hidden="true"></canvas>` : '';
  const icon = item.icon && !image ? pageIcon(item.icon, 'card') : '';
  const inner = `${image}${icon}<span class="card-title">${e(item.title)}</span><span class="card-summary">${e(item.summary)}</span><span class="card-props">${item.props}</span>`;
  if (!item.href) return `<div class="card card-static">${inner}</div>`;
  const external = /^https:/.test(item.href);
  return `<a class="card" href="${e(item.href)}"${external ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>`;
}

export function gallery(items) {
  assert.ok(items.length <= MAX_ITEMS, 'gallery: too many items');
  return `<ul class="gallery">${items.map((item) => `<li>${galleryCard(item)}</li>`).join('')}</ul>`;
}
