import React from 'react';
import { useSection } from '../store';

// Subtle line art behind the header, for the themes that have fun with it
// (the ones that rename things). Drawn in the theme's own colours, faint, and
// faded out towards the edges so it never sits under your name or the clock.
// Plain-colour themes have none.

const W = 1200;
const H = 110;
const c = (name, alpha = 1) => `rgb(var(--${name}) / ${alpha})`;

// Deterministic scatter, so the art is the same every time
function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// A little bee with a dotted flight path behind it
const bee = (x, y, dir) => (
  <g key={`b${x}`}>
    <path d={`M${x - dir * 46},${y + 10} q${dir * 14},-18 ${dir * 26},-6 t${dir * 16},-4`} stroke={c('ink', 0.22)} strokeWidth="1" strokeDasharray="2 3" fill="none" />
    <ellipse cx={x - dir * 2} cy={y - 6} rx="4.5" ry="3" fill={c('surface', 0.9)} stroke={c('ink', 0.25)} strokeWidth="0.7" />
    <ellipse cx={x} cy={y} rx="6" ry="4" fill={c('bar-gold', 0.8)} />
    <path d={`M${x - 1.5},${y - 3.6} v7.2 M${x + 1.8},${y - 3.6} v7.2`} stroke={c('ink', 0.55)} strokeWidth="1.2" />
  </g>
);

// ── Cottage: a trailing vine with leaves and daisies (and two bees) ──
function Cottage() {
  const y = (x) => 16 + 9 * Math.sin(x / 70) + 4 * Math.sin(x / 23);
  const dy = (x) => (9 / 70) * Math.cos(x / 70) + (4 / 23) * Math.cos(x / 23);
  const vine = Array.from({ length: W / 6 + 1 }, (_, i) => `${i ? 'L' : 'M'}${i * 6},${y(i * 6).toFixed(1)}`).join(' ');
  const leaves = Array.from({ length: 26 }, (_, i) => {
    const x = 24 + i * 45;
    const up = i % 2 === 0;
    const angle = (Math.atan(dy(x)) * 180) / Math.PI + (up ? -38 : 38);
    return <ellipse key={x} cx={x} cy={y(x) + (up ? -5 : 5)} rx="8" ry="3.4" transform={`rotate(${angle} ${x} ${y(x) + (up ? -5 : 5)})`} fill={c('success', 0.5)} />;
  });
  // Sprigs hanging down in the middle
  const sprig = (x, len) => (
    <g key={`s${x}`}>
      <path d={`M${x},${y(x)} C${x + 6},${y(x) + len * 0.4} ${x - 6},${y(x) + len * 0.7} ${x},${y(x) + len}`} stroke={c('success', 0.45)} strokeWidth="1.4" fill="none" />
      {[0.35, 0.6, 0.85].map((t, k) => (
        <ellipse key={t} cx={x + (k % 2 ? 5 : -5)} cy={y(x) + len * t} rx="5.5" ry="2.6" transform={`rotate(${k % 2 ? 30 : -30} ${x + (k % 2 ? 5 : -5)} ${y(x) + len * t})`} fill={c('success', 0.4)} />
      ))}
    </g>
  );
  const daisy = (x, dyOff = 0, r = 6) => {
    const cy = y(x) + dyOff;
    return (
      <g key={`d${x}`}>
        {Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2;
          return <ellipse key={k} cx={x + Math.cos(a) * r} cy={cy + Math.sin(a) * r} rx={r * 0.62} ry={r * 0.32} transform={`rotate(${(a * 180) / Math.PI} ${x + Math.cos(a) * r} ${cy + Math.sin(a) * r})`} fill={c('surface', 0.95)} stroke={c('bar-fire', 0.45)} strokeWidth="0.8" />;
        })}
        <circle cx={x} cy={cy} r={r * 0.42} fill={c('bar-gold', 0.85)} />
      </g>
    );
  };
  return (
    <>
      <path d={vine} stroke={c('success', 0.45)} strokeWidth="1.6" fill="none" />
      {leaves}
      {sprig(468, 44)}{sprig(560, 62)}{sprig(655, 38)}{sprig(742, 56)}
      {[200, 395, 600, 812, 1010].map((x, i) => daisy(x, 0, i % 2 ? 5 : 6.5))}
      {daisy(560, 62, 5)}{daisy(742, 56, 4.5)}
      {bee(420, 70, -1)}{bee(860, 58, 1)}
    </>
  );
}

// ── Arcade: pixel hearts, coins and twinkling stars ──
const px = (cells, x, y, size, fill) => cells.flatMap((row, r) => [...row].map((on, col) => (on === '#'
  ? <rect key={`${x}-${y}-${r}-${col}`} x={x + col * size} y={y + r * size} width={size} height={size} fill={fill} />
  : null)));
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const COIN = ['.###.', '##.##', '##.##', '##.##', '.###.'];
const STAR = ['..#..', '.###.', '#####', '.###.', '..#..'];
function Arcade() {
  const rnd = seeded(11);
  return (
    <>
      {[0, 1, 2].map(i => <g key={i}>{px(HEART, 700 + i * 34, 20, 4, c('danger', 0.55))}</g>)}
      {[400, 470, 850, 905].map((x, i) => <g key={x}>{px(COIN, x, 34 + (i % 2) * 22, 4, c('warn', 0.45))}</g>)}
      {Array.from({ length: 14 }, (_, i) => {
        const x = 330 + rnd() * 600; const yy = 8 + rnd() * 80;
        return <g key={i} className="art-twinkle" style={{ animationDelay: `${(i % 5) * 0.6}s` }}>{px(STAR, x, yy, 2, c(i % 3 ? 'bar-storm' : 'accent', 0.5))}</g>;
      })}
      <text x="600" y="98" textAnchor="middle" fontFamily="var(--font-display)" fontSize="11" letterSpacing="3" fill={c('ink-faint', 0.5)}>INSERT COIN</text>
    </>
  );
}

// ── Noir: light through venetian blinds, and rain ──
function Noir() {
  const rnd = seeded(5);
  return (
    <>
      <g transform="skewX(-28)">
        {Array.from({ length: 7 }, (_, i) => <rect key={i} x={560 + i * 34} y="-10" width="16" height="140" fill={c('ink', 0.045)} />)}
      </g>
      {Array.from({ length: 60 }, (_, i) => {
        const x = 240 + rnd() * 760; const yy = rnd() * 100;
        return <line key={i} x1={x} y1={yy} x2={x - 4} y2={yy + 12} stroke={c('ink', 0.12)} strokeWidth="1" />;
      })}
    </>
  );
}

// ── Skyrim: stars over a faint mountain range ──
function Skyrim() {
  const rnd = seeded(3);
  const peaks = [[0, 104], [120, 70], [190, 88], [300, 46], [380, 80], [470, 58], [560, 92], [660, 40], [760, 84], [850, 54], [960, 88], [1060, 62], [1200, 96]];
  const line = peaks.map(([x, yy], i) => `${i ? 'L' : 'M'}${x},${yy}`).join(' ');
  return (
    <>
      <path d={`${line} L1200,110 L0,110 Z`} fill={c('ink', 0.05)} />
      <path d={line} stroke={c('ink', 0.18)} strokeWidth="1.2" fill="none" />
      {peaks.filter(([, yy]) => yy < 60).map(([x, yy]) => <path key={x} d={`M${x - 14},${yy + 12} L${x},${yy} L${x + 14},${yy + 12}`} stroke={c('ink', 0.3)} strokeWidth="1.2" fill="none" />)}
      {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={260 + rnd() * 700} cy={6 + rnd() * 34} r={rnd() < 0.2 ? 1.4 : 0.8} fill={c('accent', 0.5)} className={i % 4 ? undefined : 'art-twinkle'} />)}
    </>
  );
}

// ── Terminal: a blinking cursor (the scan lines are CSS, .header-art-terminal, so they reach the edges) ──
function Terminal() {
  return (
    <>
      <text x="700" y="62" textAnchor="end" fontFamily="var(--font-body)" fontSize="13" fill={c('accent', 0.35)}>$ ./lifeos --today</text>
      <rect x="705" y="51" width="8" height="14" fill={c('accent', 0.45)} className="art-blink" />
    </>
  );
}

// ── Starship: a starfield, a ringed planet and a shooting star ──
function Starship() {
  const rnd = seeded(9);
  return (
    <>
      {Array.from({ length: 50 }, (_, i) => <circle key={i} cx={220 + rnd() * 780} cy={rnd() * H} r={rnd() < 0.15 ? 1.3 : 0.7} fill={c('ink', 0.45)} className={i % 6 ? undefined : 'art-twinkle'} />)}
      <circle cx="760" cy="52" r="17" fill={c('accent-soft', 0.9)} stroke={c('accent', 0.4)} strokeWidth="1" />
      <ellipse cx="760" cy="52" rx="30" ry="7" transform="rotate(-18 760 52)" fill="none" stroke={c('accent', 0.5)} strokeWidth="1.3" />
      <line x1="430" y1="24" x2="500" y2="44" stroke={c('ink', 0.35)} strokeWidth="1" strokeLinecap="round" />
    </>
  );
}

// ── Koda: a paw-print trail through falling snow, and Koda himself ──
// (a white, black and grey Siberian husky with icy blue eyes)
function paw(x, y, angle, alpha) {
  return (
    <g key={`p${x}`} transform={`rotate(${angle} ${x} ${y})`} fill={c('ink', alpha)}>
      <ellipse cx={x} cy={y + 2.5} rx="4.6" ry="3.8" />
      <ellipse cx={x - 5.2} cy={y - 3} rx="1.8" ry="2.3" />
      <ellipse cx={x - 1.8} cy={y - 5.6} rx="1.8" ry="2.4" />
      <ellipse cx={x + 1.8} cy={y - 5.6} rx="1.8" ry="2.4" />
      <ellipse cx={x + 5.2} cy={y - 3} rx="1.8" ry="2.3" />
    </g>
  );
}
// Koda: white face and muzzle, a charcoal cap sweeping round his eyes with
// little white eyebrows, light grey ears with pink insides, pale icy blue
// eyes, and his tongue out. (Fixed colours: they're his, not the theme's.)
const KODA = { white: '#f7f8fa', line: '#c9d0d7', cap: '#30363d', ear: '#9ba4ad', pink: '#eaaab6', eye: '#d8eef9', iris: '#6aa6d6', dark: '#1d2227', tongue: '#e98ea6' };
function Husky({ x, y, s = 1 }) {
  const k = KODA;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* ears */}
      <path d="M-21,-8 L-19,-36 L-5,-19 Z M21,-8 L19,-36 L5,-19 Z" fill={k.ear} />
      <path d="M-17,-13 L-17,-29 L-9,-19 Z M17,-13 L17,-29 L9,-19 Z" fill={k.pink} />
      {/* white face */}
      <path d="M-22,-6 Q-24,14 -12,22 Q0,30 12,22 Q24,14 22,-6 Q20,-21 0,-22 Q-20,-21 -22,-6 Z" fill={k.white} stroke={k.line} strokeWidth="0.8" />
      {/* the charcoal cap, sweeping round each eye, with the white stripe between */}
      <path d="M-21,-5 Q-21,-19 -7,-21.5 L-2.2,-21.5 L-2.2,-9 Q-6,-9.5 -10,-8 Q-14.5,-6 -15.5,-1.5 Q-16,2.5 -18.5,3 Q-21.5,1 -21,-5 Z" fill={k.cap} />
      <path d="M21,-5 Q21,-19 7,-21.5 L2.2,-21.5 L2.2,-9 Q6,-9.5 10,-8 Q14.5,-6 15.5,-1.5 Q16,2.5 18.5,3 Q21.5,1 21,-5 Z" fill={k.cap} />
      <ellipse cx="-9.5" cy="-13.5" rx="3" ry="1.8" fill={k.white} />
      <ellipse cx="9.5" cy="-13.5" rx="3" ry="1.8" fill={k.white} />
      {/* pale icy blue eyes */}
      {[-8.5, 8.5].map(ex => (
        <g key={ex}>
          <ellipse cx={ex} cy="-3.5" rx="3.9" ry="2.7" fill={k.eye} stroke={k.dark} strokeWidth="0.8" />
          <circle cx={ex} cy="-3.5" r="1.9" fill="none" stroke={k.iris} strokeWidth="0.9" />
          <circle cx={ex} cy="-3.5" r="0.9" fill={k.dark} />
          <circle cx={ex + 1} cy="-4.4" r="0.55" fill="#fff" />
        </g>
      ))}
      {/* nose, smile and tongue */}
      <path d="M-3.8,6 Q0,4 3.8,6 Q2.2,10.2 0,10.7 Q-2.2,10.2 -3.8,6 Z" fill={k.dark} />
      <path d="M2.2,14.2 Q3.4,19.5 5.6,18.6 Q7.4,17.6 6.4,13.8 Z" fill={k.tongue} />
      <path d="M0,10.7 v2.4 M0,13.1 Q-3.4,16.2 -7,14.6 M0,13.1 Q3.4,16.2 7,14.6" stroke={k.dark} strokeWidth="1.1" fill="none" strokeLinecap="round" />
    </g>
  );
}
function Koda() {
  const rnd = seeded(14);
  // Paw prints crossing the header, gently curving, left to right
  const prints = Array.from({ length: 12 }, (_, i) => {
    const x = 300 + i * 34 + (i > 5 ? 150 : 0);
    const yy = 74 - 18 * Math.sin((x - 300) / 220) + (i % 2 ? -7 : 7);
    return paw(x, yy, 80 + (i % 2 ? -8 : 8), 0.14 + 0.1 * Math.sin((i / 11) * Math.PI));
  });
  return (
    <>
      {Array.from({ length: 34 }, (_, i) => (
        <circle key={i} cx={260 + rnd() * 700} cy={rnd() * H} r={rnd() < 0.3 ? 1.8 : 1.1} fill={c('bar-ice', 0.45)} className={i % 5 ? undefined : 'art-twinkle'} />
      ))}
      {prints}
      <Husky x={600} y={52} s={1.15} />
      <path d="M636,22 c-2.4,-3.4 -7.4,-1.2 -5.4,2.6 l5.4,5 l5.4,-5 c2,-3.8 -3,-6 -5.4,-2.6 Z" fill={c('accent', 0.4)} />
    </>
  );
}

const ART = { koda: Koda, cottage: Cottage, arcade: Arcade, noir: Noir, skyrim: Skyrim, terminal: Terminal, starship: Starship };

export default function HeaderArt() {
  const [theme] = useSection('theme');
  const Art = ART[theme];
  if (!Art) return null;
  return (
    <div aria-hidden className={`header-art header-art-${theme} pointer-events-none absolute inset-x-0 -top-5 bottom-[-0.75rem] -z-10 overflow-hidden`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMin meet" className="h-full w-full">
        <Art />
      </svg>
    </div>
  );
}

// ── Cottage: vines winding down both edges of the window ──
// One 70×320 tile (vine, leaves, a daisy) repeats down the page; the right
// side is its mirror. It sits behind the blocks, so it only shows in the
// margins and gaps, and fades in below the header.
const TILE_W = 70;
const TILE_H = 320;
function SideVine({ flip }) {
  const x = (yy) => 26 + 12 * Math.sin((yy / TILE_H) * Math.PI * 2);
  const slope = (yy) => (12 * Math.PI * 2 / TILE_H) * Math.cos((yy / TILE_H) * Math.PI * 2);
  const path = Array.from({ length: TILE_H / 8 + 1 }, (_, i) => `${i ? 'L' : 'M'}${x(i * 8).toFixed(1)},${i * 8}`).join(' ');
  const leaves = [20, 62, 104, 146, 188, 230, 272, 306].map((yy, i) => {
    const left = i % 2 === 0;
    const cx = x(yy) + (left ? -7 : 7);
    const angle = (Math.atan2(1, slope(yy)) * 180) / Math.PI + (left ? 35 : -35);
    return <ellipse key={yy} cx={cx} cy={yy} rx="8.5" ry="3.6" transform={`rotate(${angle} ${cx} ${yy})`} fill={c('success', 0.42)} />;
  });
  const daisy = (cx, cy, r) => (
    <g>
      {Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        const px2 = cx + Math.cos(a) * r; const py = cy + Math.sin(a) * r;
        return <ellipse key={k} cx={px2} cy={py} rx={r * 0.62} ry={r * 0.32} transform={`rotate(${(a * 180) / Math.PI} ${px2} ${py})`} fill={c('surface', 0.95)} stroke={c('bar-fire', 0.4)} strokeWidth="0.7" />;
      })}
      <circle cx={cx} cy={cy} r={r * 0.42} fill={c('bar-gold', 0.8)} />
    </g>
  );
  const id = `side-vine-${flip ? 'r' : 'l'}`;
  return (
    <svg className="h-full w-full" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <defs>
        <pattern id={id} width={TILE_W} height={TILE_H} patternUnits="userSpaceOnUse">
          <path d={path} stroke={c('success', 0.4)} strokeWidth="1.5" fill="none" />
          {leaves}
          {daisy(x(125) + 9, 125, 5)}
          <circle cx={x(250) - 9} cy="250" r="2.2" fill={c('bar-fire', 0.35)} />
          <circle cx={x(256) - 4} cy="257" r="1.8" fill={c('bar-fire', 0.3)} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function PageArt() {
  const [theme] = useSection('theme');
  if (theme !== 'cottage') return null;
  return (
    <div aria-hidden className="page-art pointer-events-none fixed inset-0 z-0">
      <div className="absolute inset-y-0 left-0" style={{ width: TILE_W }}><SideVine /></div>
      <div className="absolute inset-y-0 right-0" style={{ width: TILE_W }}><SideVine flip /></div>
    </div>
  );
}
