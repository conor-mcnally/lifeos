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

// ── Hero: a comic "POW!" burst with a few motion lines ──
// A jagged star: points alternate between an outer and inner radius
const burst = (cx, cy, r1, r2, n, rnd) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2;
  const r = i % 2 ? r2 * (0.9 + rnd() * 0.2) : r1 * (0.85 + rnd() * 0.3);
  return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r * 0.72).toFixed(1)}`;
}).join(' ');
function Hero() {
  const rnd = seeded(77);
  return (
    <g transform="rotate(-6 760 56)">
      {[0, 1, 2].map(i => <line key={i} x1={640 - i * 6} y1={40 + i * 14} x2={688 - i * 4} y2={40 + i * 14} stroke="#16141c" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />)}
      <polygon points={burst(760, 56, 62, 34, 12, rnd)} fill="#f4ba00" stroke="#16141c" strokeWidth="2.5" strokeLinejoin="round" />
      <text x="760" y="68" textAnchor="middle" fontFamily="Bangers, var(--font-display)" fontSize="34" letterSpacing="1.5" fill="#c81e28" stroke="#16141c" strokeWidth="1.2" paintOrder="stroke">POW!</text>
    </g>
  );
}

// ── Scrambler: a little adventure bike kicking up dust on a trail ──
// Drawn in a 100×60 box: knobbly wheels, a tank, a flat tan seat, high pipe
function Bike({ x, y, s = 1, ink = '#2a2a22' }) {
  const wheel = (cx) => (
    <g>
      <circle cx={cx} cy="45" r="13" fill="none" stroke={ink} strokeWidth="4" strokeDasharray="2.2 1.4" />
      <circle cx={cx} cy="45" r="10.5" fill="none" stroke={ink} strokeWidth="1.6" />
      {[0, 45, 90, 135].map(a => <line key={a} x1={cx} y1="34.5" x2={cx} y2="55.5" stroke={ink} strokeWidth="0.6" transform={`rotate(${a} ${cx} 45)`} />)}
      <circle cx={cx} cy="45" r="2" fill={ink} />
    </g>
  );
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {wheel(18)}{wheel(82)}
      <path d="M18,45 L46,37" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M6,33 Q16,24 30,28" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="42" y="29" width="20" height="13" rx="2" fill={ink} />
      <path d="M40,24 Q48,13 63,17 L67,25 Q54,28 40,28 Z" fill="#b44816" stroke={ink} strokeWidth="1.5" />
      <path d="M20,22 L42,23 L41,28 L19,27 Z" fill="#8a6a46" stroke={ink} strokeWidth="1.2" />
      <path d="M52,38 Q40,34 30,30 L14,28" fill="none" stroke="#9a9488" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M66,18 L82,45" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M66,18 L64,9 M58,10 L70,8" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="72" cy="20" r="4.2" fill="#f2e3b8" stroke={ink} strokeWidth="1.6" />
      <path d="M72,33 Q82,28 92,34" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}
function Scrambler() {
  return (
    <>
      <path d="M330,92 C450,70 520,98 640,86 S820,72 940,88" fill="none" stroke={c('line-strong', 0.5)} strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
      {[[648, 80, 9], [632, 84, 6], [620, 80, 4]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={c('line-strong', 0.18)} />)}
      <Bike x={655} y={28} s={0.95} />
    </>
  );
}

// ── Noir: light through venetian blinds (the rain is on the page) ──
function Noir() {
  return (
    <g transform="skewX(-28)">
      {Array.from({ length: 7 }, (_, i) => <rect key={i} x={560 + i * 34} y="-10" width="16" height="140" fill={c('ink', 0.045)} />)}
    </g>
  );
}

// ── Skyrim: a few stars (the mountains and moons are on the page) ──
function Skyrim() {
  const rnd = seeded(3);
  return Array.from({ length: 22 }, (_, i) => <circle key={i} cx={300 + rnd() * 600} cy={8 + rnd() * 70} r={rnd() < 0.2 ? 1.4 : 0.8} fill={c('accent', 0.5)} className={i % 4 ? undefined : 'art-twinkle'} />);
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

// ── Starship: stars and a shooting star (the planet rises on the page) ──
function Starship() {
  const rnd = seeded(9);
  return (
    <>
      {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={220 + rnd() * 780} cy={rnd() * H} r={rnd() < 0.15 ? 1.3 : 0.7} fill={c('ink', 0.45)} className={i % 6 ? undefined : 'art-twinkle'} />)}
      <line x1="470" y1="24" x2="540" y2="44" stroke={c('ink', 0.35)} strokeWidth="1" strokeLinecap="round" />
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
const ART = { hero: Hero, scrambler: Scrambler, whiskers: Whiskers, koda: Koda, cottage: Cottage, arcade: Arcade, noir: Noir, skyrim: Skyrim, terminal: Terminal, starship: Starship };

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

// ── Page scenes for the other themed themes (see PageArt) ──
// Each is a 1200×800 picture, cropped to fill the window, behind the blocks.
const Scene = ({ children, align = 'xMidYMid' }) => (
  <svg viewBox="0 0 1200 800" preserveAspectRatio={`${align} slice`} className="h-full w-full">{children}</svg>
);

// Whiskers: sunbeams through a window, and a sleepy cat on the sill
function WhiskersRoom() {
  return (
    <Scene>
      {[[-80, 260], [120, 150], [300, 110]].map(([x, w], i) => (
        <path key={i} d={`M${x},-20 L${x + w},-20 L${x + w + 520},820 L${x + 520},820 Z`} fill="#ffe6b0" opacity={0.5 - i * 0.12} />
      ))}
      <rect x="0" y="742" width="1200" height="58" fill={c('line-strong', 0.55)} />
      <rect x="0" y="736" width="1200" height="8" fill={c('line-strong', 0.8)} />
      {/* a potted plant */}
      <path d="M150,736 L140,690 L196,690 L186,736 Z" fill={c('accent', 0.35)} />
      {[[168, 690, -40, 60], [168, 690, -10, 74], [168, 690, 25, 66], [168, 690, 55, 50]].map(([x, y, a, len]) => (
        <ellipse key={a} cx={x + Math.sin((a * Math.PI) / 180) * len * 0.5} cy={y - Math.cos((a * Math.PI) / 180) * len * 0.5} rx="9" ry={len * 0.5} transform={`rotate(${a} ${x + Math.sin((a * Math.PI) / 180) * len * 0.5} ${y - Math.cos((a * Math.PI) / 180) * len * 0.5})`} fill={c('success', 0.38)} />
      ))}
      {/* a cat curled up asleep */}
      <g transform="translate(1010 736)" fill={c('ink', 0.32)}>
        <path d="M-70,0 Q-74,-46 -20,-52 Q40,-56 56,-22 Q62,-6 58,0 Z" />
        <circle cx="46" cy="-26" r="17" />
        <path d="M34,-38 L36,-54 L46,-42 Z M52,-41 L62,-53 L60,-36 Z" />
        <path d="M-66,-2 Q-40,10 20,-2" stroke={c('ink', 0.32)} strokeWidth="9" fill="none" strokeLinecap="round" />
      </g>
    </Scene>
  );
}

// Cottage: rolling hills with wildflowers, and a little cottage
function CottageMeadow() {
  const rnd = seeded(31);
  return (
    <Scene align="xMidYMax">
      <path d="M0,690 C180,640 330,700 520,660 S860,620 1200,672 L1200,800 L0,800 Z" fill={c('success', 0.14)} />
      <path d="M0,740 C220,700 420,760 640,722 S980,700 1200,736 L1200,800 L0,800 Z" fill={c('success', 0.22)} />
      {/* the cottage, with smoke from the chimney */}
      <g transform="translate(860 640)" fill={c('ink', 0.28)}>
        <rect x="-26" y="-22" width="52" height="30" />
        <path d="M-34,-20 L0,-46 L34,-20 Z" />
        <rect x="12" y="-46" width="8" height="16" />
        <rect x="-6" y="-8" width="10" height="16" fill={c('surface', 0.6)} />
      </g>
      <path d="M878,588 q-10,-14 4,-26 q12,-12 0,-26" stroke={c('ink', 0.14)} strokeWidth="5" fill="none" strokeLinecap="round" />
      {Array.from({ length: 60 }, (_, i) => {
        const x = rnd() * 1200; const y = 735 + rnd() * 60;
        return <circle key={i} cx={x} cy={y} r={1.6 + rnd() * 1.6} fill={c(['bar-fire', 'bar-gold', 'surface', 'bar-void'][i % 4], 0.55)} />;
      })}
    </Scene>
  );
}

// Arcade: pixel stars, a neon horizon and a perspective grid floor
function ArcadeGrid() {
  const rnd = seeded(17);
  const horizon = 560;
  return (
    <Scene align="xMidYMax">
      {Array.from({ length: 70 }, (_, i) => {
        const size = rnd() < 0.2 ? 4 : 2;
        return <rect key={i} x={rnd() * 1200} y={rnd() * (horizon - 40)} width={size} height={size} fill={c(i % 3 ? 'ink' : 'bar-storm', 0.45)} className={i % 7 ? undefined : 'art-twinkle'} />;
      })}
      <rect x="0" y={horizon - 30} width="1200" height="60" fill={c('accent', 0.08)} />
      <line x1="0" y1={horizon} x2="1200" y2={horizon} stroke={c('accent', 0.7)} strokeWidth="2" />
      {Array.from({ length: 11 }, (_, i) => {
        const t = (i + 1) / 11;
        const y = horizon + (800 - horizon) * t * t;
        return <line key={`h${i}`} x1="0" y1={y} x2="1200" y2={y} stroke={c('accent', 0.32)} strokeWidth="1.2" />;
      })}
      {Array.from({ length: 25 }, (_, i) => {
        const x = -600 + i * 100;
        return <line key={`v${i}`} x1={600 + (x - 600) * 0.08} y1={horizon} x2={x} y2="800" stroke={c('accent', 0.3)} strokeWidth="1.2" />;
      })}
    </Scene>
  );
}

// Noir: rain over the city at night, light through the blinds
function NoirCity() {
  const rnd = seeded(41);
  const buildings = [];
  for (let x = 0; x < 1200;) {
    const w = 40 + rnd() * 70; const h = 80 + rnd() * 200;
    buildings.push([x, w, h]); x += w + 4;
  }
  return (
    <Scene align="xMidYMax">
      <g transform="skewX(-28)" opacity="0.8">
        {Array.from({ length: 9 }, (_, i) => <rect key={i} x={700 + i * 46} y="0" width="22" height="560" fill={c('ink', 0.03)} />)}
      </g>
      {buildings.map(([x, w, h]) => (
        <g key={x}>
          <rect x={x} y={800 - h} width={w} height={h} fill="#080808" />
          {Array.from({ length: Math.floor(h / 22) * Math.floor(w / 18) }, (_, k) => {
            const cols = Math.floor(w / 18);
            const wx = x + 8 + (k % cols) * 18; const wy = 800 - h + 12 + Math.floor(k / cols) * 22;
            return rnd() < 0.1 ? <rect key={k} x={wx} y={wy} width="7" height="9" fill="#f3d9a0" opacity="0.35" /> : null;
          })}
        </g>
      ))}
      <circle cx="840" cy={800 - 190} r="5" fill={c('accent', 0.8)} />
      {Array.from({ length: 160 }, (_, i) => {
        const x = rnd() * 1300; const y = rnd() * 800;
        return <line key={i} x1={x} y1={y} x2={x - 7} y2={y + 22} stroke={c('ink', 0.09)} strokeWidth="1" />;
      })}
    </Scene>
  );
}

// Skyrim: stars and two moons over snowy mountains, pines and mist
function SkyrimNight() {
  const rnd = seeded(51);
  const peaks = [[0, 600], [80, 520], [150, 560], [240, 430], [330, 540], [420, 480], [500, 560], [600, 410], [700, 530], [790, 470], [880, 560], [980, 440], [1080, 540], [1200, 500]];
  const line = peaks.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  return (
    <Scene align="xMidYMax">
      {Array.from({ length: 110 }, (_, i) => <circle key={i} cx={rnd() * 1200} cy={rnd() * 420} r={rnd() < 0.15 ? 1.3 : 0.7} fill="#d4dce8" opacity={0.25 + rnd() * 0.4} className={i % 10 ? undefined : 'art-twinkle'} />)}
      <circle cx="960" cy="110" r="44" fill="#d8dfe8" opacity="0.18" />
      <circle cx="1030" cy="150" r="20" fill="#a9c4e0" opacity="0.2" />
      <path d={`${line} L1200,800 L0,800 Z`} fill="#141d29" />
      {peaks.filter(([, y]) => y < 500).map(([x, y]) => <path key={x} d={`M${x - 46},${y + 40} L${x},${y} L${x + 46},${y + 40} L${x + 24},${y + 30} L${x},${y + 42} L${x - 24},${y + 30} Z`} fill="#cfdae6" opacity="0.4" />)}
      <rect x="0" y="600" width="1200" height="70" fill="#cfdae6" opacity="0.05" />
      <path d="M0,700 L1200,700 L1200,800 L0,800 Z" fill="#0c121a" />
      {Array.from({ length: 34 }, (_, i) => {
        const x = i * 36 + (i % 2) * 10; const h = 50 + (i % 4) * 16;
        return <path key={i} d={`M${x},${700 - h} L${x - h * 0.3},${700 - h * 0.45} L${x - h * 0.18},${700 - h * 0.45} L${x - h * 0.38},${704} L${x + h * 0.38},${704} L${x + h * 0.18},${700 - h * 0.45} L${x + h * 0.3},${700 - h * 0.45} Z`} fill="#0a0f16" />;
      })}
    </Scene>
  );
}

// Starship: a starfield, faint nebulae and a ringed planet rising
function StarshipSpace() {
  const rnd = seeded(61);
  return (
    <Scene>
      <defs><filter id="nebula" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40" /></filter></defs>
      <g filter="url(#nebula)" opacity="0.5">
        <circle cx="260" cy="240" r="120" fill={c('bar-void', 0.25)} />
        <circle cx="380" cy="300" r="90" fill={c('accent', 0.15)} />
      </g>
      {Array.from({ length: 170 }, (_, i) => <circle key={i} cx={rnd() * 1200} cy={rnd() * 800} r={rnd() < 0.1 ? 1.4 : 0.7} fill="#e2ecff" opacity={0.2 + rnd() * 0.5} className={i % 12 ? undefined : 'art-twinkle'} />)}
      <circle cx="1080" cy="820" r="230" fill="#12203f" stroke={c('accent', 0.35)} strokeWidth="2" />
      <ellipse cx="1080" cy="820" rx="380" ry="70" transform="rotate(-14 1080 820)" fill="none" stroke={c('accent', 0.4)} strokeWidth="3" />
      <circle cx="840" cy="560" r="12" fill="#23345a" />
    </Scene>
  );
}

// Hero: comic speed rays from the top corner, and an inked city skyline
// (water towers, lit windows) along the bottom
function HeroCity() {
  const rnd = seeded(91);
  const rays = Array.from({ length: 28 }, (_, i) => {
    const a0 = (i / 28) * (Math.PI / 2); const a1 = a0 + (Math.PI / 2) / 56;
    const R = 2000;
    return `M1240,-40 L${1240 - Math.cos(a0) * R},${-40 + Math.sin(a0) * R} L${1240 - Math.cos(a1) * R},${-40 + Math.sin(a1) * R} Z`;
  });
  const buildings = [];
  for (let x = -10; x < 1210;) {
    const w = 46 + rnd() * 74; const h = 60 + rnd() * 150;
    buildings.push([x, w, h, rnd() < 0.25]); x += w - 2;
  }
  return (
    <Scene align="xMidYMax">
      {rays.map((d, i) => <path key={i} d={d} fill="#e9c24a" opacity="0.13" />)}
      {buildings.map(([x, w, h, tower]) => (
        <g key={x}>
          <rect x={x} y={800 - h} width={w} height={h} fill="#1e4fa0" stroke="#16141c" strokeWidth="3" />
          {Array.from({ length: Math.floor((h - 20) / 24) * Math.floor((w - 10) / 20) }, (_, k) => {
            const cols = Math.floor((w - 10) / 20);
            const wx = x + 10 + (k % cols) * 20; const wy = 800 - h + 14 + Math.floor(k / cols) * 24;
            return rnd() < 0.3 ? <rect key={k} x={wx} y={wy} width="8" height="11" fill="#f4ba00" stroke="#16141c" strokeWidth="1.5" /> : null;
          })}
          {tower && (
            <g stroke="#16141c" strokeWidth="2.5">
              <line x1={x + w / 2 - 12} y1={800 - h} x2={x + w / 2 - 12} y2={800 - h - 16} />
              <line x1={x + w / 2 + 12} y1={800 - h} x2={x + w / 2 + 12} y2={800 - h - 16} />
              <rect x={x + w / 2 - 16} y={800 - h - 40} width="32" height="26" fill="#c81e28" />
              <path d={`M${x + w / 2 - 18},${800 - h - 40} L${x + w / 2},${800 - h - 52} L${x + w / 2 + 18},${800 - h - 40} Z`} fill="#16141c" />
            </g>
          )}
        </g>
      ))}
    </Scene>
  );
}

// Scrambler: a low sun over layered mountains and mesas, and a gravel road
// winding off to the horizon
function ScramblerRoad() {
  const rnd = seeded(23);
  return (
    <Scene align="xMidYMax">
      <circle cx="860" cy="330" r="70" fill="#fbe7b6" opacity="0.8" />
      <circle cx="860" cy="330" r="120" fill="#fbe7b6" opacity="0.25" />
      <path d="M0,420 L90,360 L170,392 L280,318 L390,380 L470,340 L560,388 L680,300 L790,372 L900,330 L1010,384 L1110,336 L1200,370 L1200,800 L0,800 Z" fill="#a9b3b8" opacity="0.55" />
      <path d="M0,470 L120,470 L140,440 L260,440 L280,472 L520,476 L540,450 L700,450 L716,478 L980,482 L1000,456 L1110,456 L1130,484 L1200,484 L1200,800 L0,800 Z" fill="#c98f5a" opacity="0.7" />
      <path d="M0,560 C200,520 360,548 520,532 S860,500 1200,540 L1200,800 L0,800 Z" fill="#8f8a58" />
      <path d="M0,650 C240,610 460,640 700,620 S1040,600 1200,630 L1200,800 L0,800 Z" fill="#6f7444" />
      <path d="M560,800 C600,720 700,690 650,640 S620,580 700,560 C640,575 610,600 630,640 S560,720 470,800 Z" fill="#e8d6b0" opacity="0.9" />
      {Array.from({ length: 26 }, (_, i) => {
        const x = rnd() * 1200; const y = 600 + rnd() * 190; const r = 4 + rnd() * 9;
        return <ellipse key={i} cx={x} cy={y} rx={r * 1.4} ry={r} fill="#535a32" opacity="0.6" />;
      })}
    </Scene>
  );
}

const PAGE_SCENES = { hero: HeroCity, scrambler: ScramblerRoad, whiskers: WhiskersRoom, arcade: ArcadeGrid, noir: NoirCity, skyrim: SkyrimNight, starship: StarshipSpace };

// Art across the page, behind the blocks: each themed theme's scene
export function PageArt() {
  const [theme] = useSection('theme');
  if (theme === 'cottage') {
    return (
      <>
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0"><CottageMeadow /></div>
        <div aria-hidden className="page-art pointer-events-none fixed inset-0 z-0">
          <div className="absolute inset-y-0 left-0" style={{ width: TILE_W }}><SideVine /></div>
          <div className="absolute inset-y-0 right-0" style={{ width: TILE_W }}><SideVine flip /></div>
        </div>
      </>
    );
  }
  if (theme === 'terminal') {
    return <div aria-hidden className="page-art-terminal pointer-events-none fixed inset-0 z-0" />;
  }
  const Scene2 = PAGE_SCENES[theme];
  if (Scene2) {
    return <div aria-hidden className="pointer-events-none fixed inset-0 z-0"><Scene2 /></div>;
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
