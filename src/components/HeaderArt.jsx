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

// ── Koda: a husky in profile under a faint aurora, moon and snow ──
// Side on, facing right: black over the crown and down the back of the neck,
// grey through the middle, white muzzle, cheek and throat, upright ears and
// icy blue eyes. A sleek, handsome wolf of a dog; the neck fades into the night.
// (Fixed colours: they're a husky's, not the theme's.)
const HUSKY = { rim: '#8d99a6', grey: '#76828f', black: '#22282f', white: '#e6ebef', ear: '#b4bec8', nose: '#0b0e12', eye: '#b4e0ff', iris: '#5aa6e2' };
const HUSKY_PATHS = {
  head: 'M-46,46 Q-47,10 -34,-8 L-27,-17 L-18,-48 L-6,-26 Q6,-27 14,-19 Q21,-13 30,-11 L44,-7.5 Q50,-6 49,-1.5 L43,2.5 Q34,9 24,11.5 Q12,15 8,26 Q4,37 3,46 Z',
  farEar: 'M-33,-12 L-30,-43 L-21,-24 Z',
  cap: 'M-50,40 Q-50,8 -34,-8 L-27,-17 L-18,-48 L-6,-26 Q6,-27 14,-19 Q17,-16.5 19.5,-13.5 Q10,-6.5 2,-5.5 Q-12,-1 -20,12 Q-26,24 -28,40 Z',
  white: 'M15,-15 Q22,-12 30,-11 L44,-7.5 Q50,-6 49,-1.5 L43,2.5 Q34,9 24,11.5 Q12,15 8,26 Q4,37 3,48 L-22,48 Q-20,28 -13,14 Q-5,3 4,-6 Q9,-11 15,-15 Z',
  ear: 'M-21,-21 L-17,-40 L-10,-26 Z',
  nose: 'M43.5,-7.8 Q50,-6 49,-1.5 L44.5,-1 Q43,-4.5 43.5,-7.8 Z',
  mouth: 'M49,-1.2 L43,2.6 Q36,6.8 28,9',
};
function KodaProfile({ x, y, s = 1 }) {
  const k = HUSKY;
  const p = HUSKY_PATHS;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} mask="url(#koda-fade)">
      <defs>
        <clipPath id="koda-head"><path d={p.head} /></clipPath>
        {/* soft edges between black, grey and white, like fur */}
        <filter id="koda-fur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
      </defs>
      <path d={p.farEar} fill={k.black} stroke={k.rim} strokeWidth="0.9" strokeLinejoin="round" />
      <path d={p.head} fill={k.grey} />
      <g clipPath="url(#koda-head)">
        <path d={p.cap} fill={k.black} filter="url(#koda-fur)" />
        <path d={p.white} fill={k.white} filter="url(#koda-fur)" />
      </g>
      <path d={p.head} fill="none" stroke={k.rim} strokeWidth="1.1" strokeLinejoin="round" />
      <path d={p.ear} fill={k.ear} opacity="0.5" />
      {/* icy blue eye */}
      <path d="M7.5,-11.5 Q13.5,-15.6 19.5,-12.2 Q13.5,-8.4 7.5,-11.5 Z" fill={k.eye} stroke={k.nose} strokeWidth="0.9" />
      <circle cx="13.7" cy="-11.9" r="2" fill="none" stroke={k.iris} strokeWidth="1" />
      <circle cx="13.7" cy="-11.9" r="0.95" fill={k.nose} />
      <circle cx="14.6" cy="-12.8" r="0.45" fill="#fff" />
      <path d={p.nose} fill={k.nose} />
      <path d={p.mouth} stroke={k.nose} strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.7" />
    </g>
  );
}
function Koda() {
  return (
    <>
      <defs>
        <linearGradient id="koda-fade-grad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0.62" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="koda-fade" maskContentUnits="userSpaceOnUse">
          <rect x="-60" y="-60" width="130" height="110" fill="url(#koda-fade-grad)" />
        </mask>
      </defs>
      <KodaProfile x={600} y={52} s={1} />
    </>
  );
}

// ── Koda's sky, across the whole page: stars, an aurora and the moon above,
// snowy ridges and pines along the bottom (behind the blocks) ──
function KodaSky() {
  const rnd = seeded(21);
  const ridge = (points, fill) => <path d={`M0,800 ${points.map(([x, y]) => `L${x},${y}`).join(' ')} L1200,800 Z`} fill={fill} />;
  const far = [[0, 640], [90, 600], [170, 628], [260, 570], [340, 612], [430, 586], [520, 632], [610, 590], [700, 618], [800, 560], [880, 604], [970, 582], [1060, 620], [1140, 596], [1200, 610]];
  const near = [[0, 700], [120, 668], [230, 690], [340, 652], [470, 694], [590, 670], [720, 700], [850, 660], [980, 690], [1100, 664], [1200, 684]];
  const yNear = (x) => { for (let i = 1; i < near.length; i++) if (x <= near[i][0]) { const [x0, y0] = near[i - 1]; const [x1, y1] = near[i]; return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0); } return 690; };
  const pine = (x, h) => { const y = yNear(x) + 4; return <path key={x} d={`M${x},${y - h} L${x - h * 0.28},${y - h * 0.45} L${x - h * 0.16},${y - h * 0.45} L${x - h * 0.36},${y} L${x + h * 0.36},${y} L${x + h * 0.16},${y - h * 0.45} L${x + h * 0.28},${y - h * 0.45} Z`} fill="#070b10" opacity="0.9" />; };
  return (
    <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <defs>
        <linearGradient id="koda-aurora" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="rgb(var(--bar-storm))" stopOpacity="0" />
          <stop offset="0.3" stopColor="rgb(var(--bar-storm))" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="rgb(var(--accent))" stopOpacity="0.45" />
          <stop offset="1" stopColor="rgb(var(--bar-void))" stopOpacity="0" />
        </linearGradient>
        <filter id="koda-aurora-blur" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
      </defs>
      {Array.from({ length: 90 }, (_, i) => (
        <circle key={i} cx={rnd() * 1200} cy={rnd() * 520} r={rnd() < 0.15 ? 1.4 : 0.8} fill="#dfe8f2" opacity={0.25 + rnd() * 0.4} className={i % 9 ? undefined : 'art-twinkle'} />
      ))}
      <g filter="url(#koda-aurora-blur)" opacity="0.55">
        <path d="M-40,170 C160,90 320,220 560,140 S920,60 1240,150" stroke="url(#koda-aurora)" strokeWidth="46" fill="none" />
        <path d="M-40,240 C200,170 380,280 640,210 S1000,150 1240,230" stroke="url(#koda-aurora)" strokeWidth="22" fill="none" opacity="0.7" />
      </g>
      <path d="M392,22 a22,22 0 1,0 18,37 a18,18 0 1,1 -18,-37 Z" fill="#dfe8f2" opacity="0.5" />
      {ridge(far, '#1f2d3c')}
      {far.filter(([, y]) => y < 600).map(([x, y]) => <path key={x} d={`M${x - 24},${y + 18} L${x},${y} L${x + 24},${y + 18} L${x + 12},${y + 14} L${x},${y + 20} L${x - 12},${y + 14} Z`} fill="#cfdbe6" opacity="0.35" />)}
      {ridge(near, '#0e151d')}
      {[40, 70, 96, 300, 326, 520, 548, 575, 780, 806, 1020, 1050, 1078, 1150].map((x, i) => pine(x, 34 + (i % 3) * 12))}
    </svg>
  );
}

// ── Whiskers: a sleek cat sitting with her tail curled, and a ball of yarn
// whose thread trails across the header ──
function Cat({ x, y, s = 1 }) {
  const fur = c('ink', 0.62);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* tail, curling round */}
      <path d="M13,30 Q32,33 31,16 Q30,5 39,1" stroke={fur} strokeWidth="4.2" fill="none" strokeLinecap="round" />
      {/* body */}
      <path d="M-15,31 Q-21,10 -10,-4 Q-2,-11 7,-5 Q17,6 15,31 Z" fill={fur} />
      {/* head and ears */}
      <circle cx="3" cy="-14" r="9.5" fill={fur} />
      <path d="M-5.5,-19 L-4,-31 L2.5,-22.5 Z M5,-23 L11.5,-31 L12,-18.5 Z" fill={fur} />
      {/* gold eye, and whiskers */}
      <path d="M6.5,-15.5 Q9,-17.4 11.5,-15.6 Q9,-13.8 6.5,-15.5 Z" fill={c('bar-gold', 0.95)} />
      <path d="M8.8,-16.6 v2.2" stroke={c('ink', 0.8)} strokeWidth="0.9" />
      <path d="M12,-11 L22,-13 M12,-10 L22,-9.5 M12,-9 L21,-6" stroke={c('ink', 0.4)} strokeWidth="0.6" />
    </g>
  );
}
function Whiskers() {
  return (
    <>
      {/* the yarn's thread, wandering over to the cat */}
      <path d="M392,72 C430,96 470,40 520,66 S600,92 640,62 S708,62 744,87" stroke={c('accent', 0.4)} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <g transform="translate(380 66)">
        <circle r="11" fill={c('accent', 0.28)} stroke={c('accent', 0.5)} strokeWidth="1" />
        <path d="M-9,-5 Q0,2 9,-6 M-10,1 Q0,8 10,0 M-6,-9 Q-2,0 -4,10 M3,-10 Q7,0 4,10" stroke={c('accent', 0.55)} strokeWidth="0.9" fill="none" />
      </g>
      <Cat x={760} y={52} s={1.15} />
      {/* a few faint paw prints where she's been */}
      {[[690, 92, 70], [668, 84, 110], [646, 94, 70]].map(([px2, py, r]) => (
        <g key={px2} transform={`rotate(${r} ${px2} ${py})`} fill={c('ink', 0.12)}>
          <ellipse cx={px2} cy={py + 2} rx="3.2" ry="2.6" />
          <circle cx={px2 - 3.4} cy={py - 2} r="1.3" /><circle cx={px2 - 1.1} cy={py - 3.8} r="1.3" />
          <circle cx={px2 + 1.1} cy={py - 3.8} r="1.3" /><circle cx={px2 + 3.4} cy={py - 2} r="1.3" />
        </g>
      ))}
    </>
  );
}

// ── Heist: a striped retro sunset, palms and a calm sea ──
function Palm({ x, y, s = 1, lean = 1 }) {
  const ink = c('ink', 0.5);
  const frond = (angle, len) => (
    <path key={angle} d={`M0,0 Q${len * 0.5},${-6} ${len},4 Q${len * 0.55},${-1} 0,2 Z`} transform={`rotate(${angle})`} fill={ink} />
  );
  return (
    <g transform={`translate(${x} ${y}) scale(${s * lean} ${s})`}>
      <path d="M0,0 Q4,30 -2,60" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
      {[-160, -125, -95, -60, -25, 10].map((a2, i) => frond(a2, 20 + (i % 2) * 5))}
    </g>
  );
}
const ART = { whiskers: Whiskers, koda: Koda, cottage: Cottage, arcade: Arcade, noir: Noir, skyrim: Skyrim, terminal: Terminal, starship: Starship };

// Themes whose header has a backdrop (--header-bg in themes.css)
const ON_BACKDROP = new Set([]);

export default function HeaderArt() {
  const [theme] = useSection('theme');
  const Art = ART[theme];
  if (!Art) return null;
  // On a header backdrop, the art stays inside it; otherwise it spills a little
  // above and below the header
  const place = ON_BACKDROP.has(theme) ? 'inset-0 rounded-xl' : 'inset-x-0 -top-5 bottom-[-0.75rem]';
  return (
    <div aria-hidden className={`header-art header-art-${theme} pointer-events-none absolute ${place} -z-10 overflow-hidden`}>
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

// ── Heist: the horizon along the bottom of the window ──
// The sun going down, a city skyline and palms, in silhouette, behind the
// blocks (the sky itself is the page's backdrop, --page-bg in themes.css).
function HeistHorizon() {
  const dusk = c('ink', 0.5);
  const towers = [[700, 16, 60], [718, 12, 92], [732, 20, 74], [754, 10, 124], [766, 18, 88], [786, 24, 108], [812, 12, 70], [826, 20, 96], [848, 14, 58], [864, 22, 80], [888, 12, 50], [902, 16, 64], [920, 10, 40]];
  return (
    <svg viewBox="0 0 1200 200" preserveAspectRatio="xMidYMax slice" className="h-full w-full">
      <defs>
        <radialGradient id="heist-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </radialGradient>
        <mask id="heist-sun-cuts" maskContentUnits="userSpaceOnUse">
          <rect x="500" y="120" width="200" height="90" fill="#fff" />
          {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x="500" y={168 + i * 6} width="200" height={1.6 + i * 0.9} fill="#000" />)}
        </mask>
      </defs>
      <circle cx="600" cy="200" r="150" fill="url(#heist-glow)" opacity="0.55" />
      <circle cx="600" cy="200" r="62" fill="#fff0c2" opacity="0.7" mask="url(#heist-sun-cuts)" />
      {towers.map(([x, w, h]) => <rect key={x} x={x} y={200 - h} width={w} height={h} rx="1" fill={dusk} opacity="0.4" />)}
      <Palm x={250} y={96} s={2} lean={-1} />
      <Palm x={300} y={118} s={1.6} lean={-1} />
      <Palm x={1010} y={90} s={2.1} />
    </svg>
  );
}

// Art across the page, behind the blocks: Cottage's side vines, Heist's horizon
export function PageArt() {
  const [theme] = useSection('theme');
  if (theme === 'cottage') {
    return (
      <div aria-hidden className="page-art pointer-events-none fixed inset-0 z-0">
        <div className="absolute inset-y-0 left-0" style={{ width: TILE_W }}><SideVine /></div>
        <div className="absolute inset-y-0 right-0" style={{ width: TILE_W }}><SideVine flip /></div>
      </div>
    );
  }
  if (theme === 'koda') {
    return (
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <KodaSky />
      </div>
    );
  }
  if (theme === 'heist') {
    return (
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[34vh]">
        <HeistHorizon />
      </div>
    );
  }
  return null;
}
