// @vitest-environment node
// Every theme defines every colour, and its text meets WCAG contrast (4.5:1)
import fs from 'node:fs';
import { THEMES } from '../themes';

const css = fs.readFileSync(new URL('../themes.css', import.meta.url), 'utf8');
const NEEDED = ['page', 'surface', 'subtle', 'line', 'line-strong', 'ink', 'ink-muted', 'ink-faint', 'accent', 'accent-soft',
  'on-accent', 'success', 'success-soft', 'warn', 'warn-soft', 'danger', 'danger-soft',
  'bar-ice', 'bar-fire', 'bar-void', 'bar-storm', 'bar-gold'];

function colours(id) {
  const block = new RegExp(`\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(\d+) (\d+) (\d+);/g)].map(m => [m[1], [m[2], m[3], m[4]].map(Number)]));
}
const luminance = (rgb) => {
  const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

const PAIRS = [['ink', 'surface'], ['ink-muted', 'surface'], ['ink-faint', 'surface'], ['ink-muted', 'subtle'], ['ink-faint', 'subtle'],
  ['accent', 'surface'], ['on-accent', 'accent'], ['success', 'surface'], ['warn', 'surface'], ['danger', 'surface'],
  ['success', 'success-soft'], ['warn', 'warn-soft'], ['danger', 'danger-soft'], ['accent', 'accent-soft']];

describe.each(THEMES.filter(t => t.id !== 'system').map(t => [t.name, t.id]))('%s theme', (_, id) => {
  const c = colours(id);
  test('defines every colour', () => expect(NEEDED.filter(k => !c[k])).toEqual([]));
  test.each(PAIRS)('%s on %s is readable', (fg, bg) => expect(contrast(c[fg], c[bg])).toBeGreaterThanOrEqual(4.5));
  // A header backdrop (--header-bg) needs header text that reads on it
  test('header text is readable on the header backdrop', () => {
    if (!c['header-tone']) return;
    expect(contrast(c['header-ink'], c['header-tone'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c['header-muted'], c['header-tone'])).toBeGreaterThanOrEqual(4.5);
  });
});

// The mood meter's 100 words take their colours from each theme (moodColours.js)
import { WORDS } from '../moodmeter';
import { MIN_CONTRAST, paintRgb } from '../moodColours';

describe.each(THEMES.filter(t => t.id !== 'system').map(t => [t.name, t.id]))('%s theme: mood words', (_, id) => {
  const theme = colours(id);
  test('every word is readable on its bubble', () => {
    const unreadable = WORDS.filter(w => paintRgb(theme, w).contrast < MIN_CONTRAST).map(w => w.word);
    expect(unreadable).toEqual([]);
  });
  test('mild words are lighter washes than strong ones', () => {
    const away = (w) => contrast(paintRgb(theme, w).bg, theme.surface);
    for (const quad of ['red', 'yellow', 'green', 'blue']) {
      const q = WORDS.filter(w => w.quad === quad);
      const mild = q.reduce((a, b) => (b.t < a.t ? b : a)); const strong = q.reduce((a, b) => (b.t > a.t ? b : a));
      expect(away(strong)).toBeGreaterThan(away(mild));
    }
  });
});
