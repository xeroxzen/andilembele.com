// The colour palette: Charcoal and Sand, plus three shades between them. Dark mode swaps the two colours.
// One accent, exhaust orange, marks what is live: the craft in the footer, the current page, the main action.
// --accent is for marks and fills (3:1), --accent-text for words (4.5:1), --on-accent for text on an accent fill.
// dist/styles.css declares the same values as CSS custom properties (tests/palette.test.mjs keeps the two in step);
// this module feeds everything CSS can't reach: share images, the favicon, theme-color meta tags, and /design.

const CHARCOAL = '#1e1e1c';
const SAND = '#f4efe6';

export const PALETTE = {
  light: {
    bg: SAND,
    text: CHARCOAL,
    'text-muted': '#5c574e',
    surface: '#ebe3d5',
    border: '#d8cbb3',
    accent: '#f2541b',
    'accent-text': '#ad3a0c',
    'on-accent': CHARCOAL,
  },
  dark: {
    bg: CHARCOAL,
    text: SAND,
    'text-muted': '#a39c8e',
    surface: '#2a2a27',
    border: '#3d3d38',
    accent: '#ff6b2c',
    'accent-text': '#ff7a3d',
    'on-accent': CHARCOAL,
  },
};

export const TOKEN_NAMES = Object.keys(PALETTE.light);

/**
 * WCAG 2 contrast ratio between two #rrggbb colours.
 */
export function contrast(a, b) {
  const luminance = (hex) => {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) throw Error('contrast: expected #rrggbb, got ' + hex);
    const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const [r, g, b2] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Every text-on-background pair the site uses, with the minimum it must meet: 4.5 for body text, 3 for marks.
// Rendered on /design and checked by the tests.
export const CONTRAST_PAIRS = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['text', 'border', 4.5],
  ['text-muted', 'bg', 4.5], ['text-muted', 'surface', 4.5],
  ['bg', 'text', 4.5],
  ['accent-text', 'bg', 4.5], ['accent-text', 'surface', 4.5], ['on-accent', 'accent', 4.5], ['accent', 'bg', 3],
];
