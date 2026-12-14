// The mood meter's colours, taken from the current theme so the map sits in
// with the rest of the dashboard. Each quadrant uses one of the theme's own
// colours, mixed with its card colour:
//   red → danger   yellow → warn   green → success   blue → bar-ice
// Mild words (near the middle of the chart) are a faint wash; strong ones
// (the corners) are deep. The text is whichever of the theme's text, its card
// colour, white or near-black reads best, and a bubble that would still read
// badly is nudged fainter or deeper until its text meets 4.5:1 (checked for
// every word in every theme by src/test/themes.test.js).
import { useEffect, useState } from 'react';

const TOKEN = { red: 'danger', yellow: 'warn', green: 'success', blue: 'bar-ice' };
const NEEDED = ['surface', 'subtle', 'ink', ...Object.values(TOKEN)];

// The light theme's values: used when the page has no theme (tests)
const FALLBACK = {
  surface: [255, 255, 255], subtle: [244, 243, 241], ink: [28, 25, 23],
  danger: [185, 28, 28], warn: [180, 83, 9], success: [21, 128, 61], 'bar-ice': [59, 130, 246],
};

const WHITE = [255, 255, 255];
const NEAR_BLACK = [17, 17, 17];
export const MIN_CONTRAST = 4.5;

const mix = (a, b, p) => a.map((v, i) => Math.round(v * p + b[i] * (1 - p)));
const css = (c) => `rgb(${c.join(' ')})`;
const luminance = (rgb) => {
  const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// The theme's colours as [r, g, b], read from the page (or a theme block in tests)
export function readTheme(el = typeof document !== 'undefined' ? document.documentElement : null) {
  const style = el ? getComputedStyle(el) : null;
  return Object.fromEntries(NEEDED.map(name => {
    const v = style?.getPropertyValue(`--${name}`).trim().split(/\s+/).map(Number) ?? [];
    return [name, v.length === 3 && v.every(Number.isFinite) ? v : FALLBACK[name]];
  }));
}

// A word's bubble: { bg, fg, contrast } (bg and fg as [r, g, b])
export function paintRgb(theme, w) {
  const token = theme[TOKEN[w.quad]];
  const strong = w.t > 0.5;
  let p = strong ? 0.8 + (w.t - 0.5) * 0.4 : 0.1 + w.t * 0.64;  // mild 10–42%, strong 80–100%
  const texts = [theme.ink, theme.surface, WHITE, NEAR_BLACK];
  const best = (bg) => {
    const [fg, c] = texts.map(t => [t, contrast(t, bg)]).sort((a, b) => b[1] - a[1])[0];
    return { bg, fg, contrast: c };
  };
  let result = best(mix(token, theme.surface, p));
  while (result.contrast < MIN_CONTRAST && p > 0 && p < 1) {
    p = strong ? Math.min(1, p + 0.03) : Math.max(0, p - 0.03);
    result = best(mix(token, theme.surface, p));
  }
  // Still short at the theme's full colour: deepen it a touch, away from the text
  const away = luminance(result.fg) > luminance(token) ? NEAR_BLACK : WHITE;
  for (let d = 0.04; result.contrast < MIN_CONTRAST && d <= 0.5; d += 0.04) result = best(mix(away, token, d));
  return result;
}

// The same, as CSS colours, plus an outline in the quadrant's colour so mild
// words still show their colour and shape
export function paint(theme, w) {
  const { bg, fg } = paintRgb(theme, w);
  const token = theme[TOKEN[w.quad]];
  return { bg: css(bg), fg: css(fg), border: css(mix(token, theme.surface, w.t > 0.5 ? 1 : 0.55)) };
}

// The map's background while you're in a quadrant: the theme's subtle
// background with a hint of the quadrant's colour
export const backdrop = (theme, quad) => css(mix(theme[TOKEN[quad]], theme.subtle, 0.07));

// A quadrant's own colour, for small marks
export const quadrantInk = (theme, quad) => css(theme[TOKEN[quad]]);

// The current theme's colours, updated when you switch theme
export function useMoodTheme() {
  const [theme, setTheme] = useState(() => readTheme());
  useEffect(() => {
    const watch = new MutationObserver(() => setTheme(readTheme()));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => watch.disconnect();
  }, []);
  return theme;
}
