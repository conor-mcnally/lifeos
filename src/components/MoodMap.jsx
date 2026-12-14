import React, { useEffect, useId, useRef } from 'react';
import { quadrantLabel, WORDS, wordAt, wordInfo } from '../moodmeter';
import { backdrop, paint, quadrantInk, useMoodTheme } from '../moodColours';

// The mood meter as a map of bubbles (after the JournalOS iPhone picker).
//   move the mouse   the map glides with it: across the box is across the
//                    whole chart, so every word is a short move away
//   click            choose the word under the mouse (the big one)
//   ← ↑ → ↓          move one word; Enter or Space chooses
// The word you're on swells, its neighbours shrink and ease aside, and the
// background takes a hint of its quadrant's colour. Colours come from the
// current theme (moodColours.js).
//
// The animation runs outside React (it moves 100 elements every frame) and
// stops whenever everything has settled.

const TUNING = {
  SPACING: 0.24,     // bubble spacing as a share of the width (smaller = more showing)…
  MAX_SPACING: 92,   // …but no more than this (px), so a wider box shows more words, not bigger ones
  QUAD_GAP: 0.35,    // extra gap between quadrants, as a share of the spacing
  BASE_SIZE: 0.97,   // bubble size as a share of the spacing (1 = touching)
  FOCUS_SCALE: 1.6,  // how big the word you're on gets
  SHRINK: 0.5,       // how much its nearest neighbours shrink
  PUSH: 0.4,         // how far neighbours slide aside, as a share of the spacing
  EASE: 0.2,         // bubbles growing and shrinking, 0–1 per frame: lower = floatier
  FOLLOW: 0.1,       // how quickly the map follows the mouse: lower = floatier
  EDGE: 0.14,        // margin round the box where you've reached the chart's edge
  STICKY: 0.15,      // how much nearer another word must be to take over (stops flicker)
  SNAP: 0.16,        // keyboard: how quickly the map glides to the next word
  FONT_SIZE: 0.2,    // largest text size as a share of the bubble
  TEXT_WIDTH: 0.8,   // longest a word may be, as a share of the bubble
};

const LABEL_SPACE = 28; // room at the top for the quadrant's name

export default function MoodMap({ start, onChoose, className = '' }) {
  const box = useRef(null);
  const bubbleEls = useRef([]);
  const label = useRef(null);
  const dot = useRef(null);
  const quad = useRef(null); // the quadrant you're in, for re-colouring on a theme change
  const theme = useMoodTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const choose = useRef(onChoose);
  choose.current = onChoose;
  const id = useId();

  useEffect(() => {
    const el = box.current;
    const T = { ...TUNING };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) Object.assign(T, { EASE: 1, FOLLOW: 1, SNAP: 1 });

    // Text widths, for fitting each word in its bubble
    const ctx = document.createElement('canvas').getContext?.('2d');
    if (ctx) ctx.font = `600 100px ${getComputedStyle(el).fontFamily || 'sans-serif'}`;
    const bubbles = WORDS.map((w, i) => ({
      ...w, el: bubbleEls.current[i],
      perPx: (ctx?.measureText(w.word).width || w.word.length * 60) / 100,
      wx: 0, wy: 0, s: 0, dx: 0, dy: 0,
    }));
    const byWord = new Map(bubbles.map(b => [b.word, b]));

    let W = 0; let H = 0; let S = 0; let base = 0; let gap = 0;
    let F = { x: 0, y: 0 }; let min = 0; let max = 0;
    let offset = { x: 0, y: 0 };
    let mouse = null;            // where the mouse is over the box, or null
    let mode = 'snap';           // 'follow' the mouse | 'snap' a word to the middle | 'rest'
    let target = null; let selected = null; let pressing = false;
    let raf = 0; let pressTimer = 0;

    const screen = (b) => ({ x: b.wx + offset.x, y: b.wy + offset.y });
    const nearestTo = (p) => {
      let best = null; let bestD = Infinity;
      for (const b of bubbles) {
        const q = screen(b); const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bestD) { bestD = d; best = b; }
      }
      return [best, bestD];
    };
    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    function layout() {
      const w = el.clientWidth || 360; const h = el.clientHeight || 300; // (0 in tests)
      if (w === W && h === H) return;
      W = w; H = h;
      S = Math.min(W * T.SPACING, T.MAX_SPACING); base = S * T.BASE_SIZE; gap = S * T.QUAD_GAP;
      F = { x: W / 2, y: H / 2 };
      for (const b of bubbles) {
        b.wx = S * (b.col + 0.5) + (b.col >= 5 ? gap : 0);
        b.wy = S * (b.row + 0.5) + (b.row >= 5 ? gap : 0);
        Object.assign(b.el.style, {
          width: `${base}px`, height: `${base}px`,
          fontSize: `${Math.min(base * T.FONT_SIZE, (base * T.TEXT_WIDTH) / b.perPx)}px`,
        });
      }
      min = S * 0.5; max = S * 9.5 + gap; // first and last bubble centres
      const on = selected || byWord.get(wordInfo(start)?.word);
      if (on) {
        offset = { x: F.x - on.wx, y: F.y - on.wy }; target = on;
      } else {
        const mid = S * 5 + gap / 2;
        offset = { x: F.x - mid, y: F.y - mid }; target = nearestTo(F)[0];
      }
      mode = 'snap';
    }

    function setSelected(b) {
      if (selected) { selected.el.classList.remove('is-selected'); selected.el.setAttribute('aria-selected', 'false'); }
      selected = b;
      b.el.classList.add('is-selected');
      b.el.setAttribute('aria-selected', 'true');
      el.setAttribute('aria-activedescendant', b.el.id);
      quad.current = b.quad;
      tint();
    }

    function frame() {
      raf = 0;
      layout();
      let moving = false;
      if (mode === 'follow' && mouse) {
        // The mouse's place in the box is a place on the chart: left edge =
        // first column, right edge = last. That point slides under the mouse,
        // but never so near the edge that the big word there gets cut off
        // (or hides under the quadrant's name at the top).
        const u = clamp01((mouse.x - W * T.EDGE) / (W * (1 - 2 * T.EDGE)));
        const v = clamp01((mouse.y - H * T.EDGE) / (H * (1 - 2 * T.EDGE)));
        const R = (base * T.FOCUS_SCALE) / 2 + 6;
        const ax = Math.min(Math.max(mouse.x, R), W - R);
        const ay = Math.min(Math.max(mouse.y, R + LABEL_SPACE), H - R);
        const tx = ax - (min + u * (max - min)); const ty = ay - (min + v * (max - min));
        offset.x += (tx - offset.x) * T.FOLLOW; offset.y += (ty - offset.y) * T.FOLLOW;
        if (Math.abs(tx - offset.x) > 0.3 || Math.abs(ty - offset.y) > 0.3) moving = true;
      } else if (mode === 'snap' && target) {
        const ex = F.x - target.wx - offset.x; const ey = F.y - target.wy - offset.y;
        offset.x += ex * T.SNAP; offset.y += ey * T.SNAP;
        if (Math.abs(ex) > 0.3 || Math.abs(ey) > 0.3) moving = true;
      }

      // The word you're on: under the mouse, or in the middle. Another word
      // has to be clearly nearer to take over, so it doesn't flicker between two.
      // (Gliding to a word, it's that word; once the mouse has left, it stays put.)
      if (mode === 'snap' && target) {
        if (target !== selected) setSelected(target);
      } else if (mode === 'follow' && mouse) {
        const [near, nearD] = nearestTo(mouse);
        const p = selected && screen(selected);
        if (!selected || (near !== selected && nearD < Math.hypot(p.x - mouse.x, p.y - mouse.y) - S * T.STICKY)) setSelected(near);
      }

      // Fisheye round the word you're on
      const c = screen(selected); const sigma = S * 0.8;
      for (const b of bubbles) {
        const p = screen(b); const dx = p.x - c.x; const dy = p.y - c.y; const d = Math.hypot(dx, dy);
        let scale = 1; let tx = 0; let ty = 0;
        if (b === selected) {
          scale = T.FOCUS_SCALE * (pressing ? 0.88 : 1);
        } else {
          const g = Math.exp(-(d * d) / (2 * sigma * sigma));
          scale = 1 - T.SHRINK * g;
          if (d > 1) { tx = (dx / d) * S * T.PUSH * g; ty = (dy / d) * S * T.PUSH * g; }
        }
        const ds = scale - b.s; const ddx = tx - b.dx; const ddy = ty - b.dy;
        if (Math.abs(ds) > 0.002 || Math.abs(ddx) > 0.2 || Math.abs(ddy) > 0.2) moving = true;
        b.s += ds * T.EASE; b.dx += ddx * T.EASE; b.dy += ddy * T.EASE;
        const x = p.x + b.dx; const y = p.y + b.dy;
        if (x < -base || x > W + base || y < -base || y > H + base) { b.el.style.visibility = 'hidden'; continue; }
        b.el.style.visibility = 'visible';
        b.el.style.transform = `translate(${x - base / 2}px,${y - base / 2}px) scale(${b.s.toFixed(3)})`;
        b.el.style.zIndex = String(Math.round(b.s * 100));
      }
      if (moving || pressing) wake();
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

    // The bubble drawn under a point (the biggest, if they overlap)
    const hitTest = (x, y) => {
      let hit = null;
      for (const b of bubbles) {
        const p = screen(b);
        if (Math.hypot(p.x + b.dx - x, p.y + b.dy - y) <= (base * b.s) / 2 && (!hit || b.s > hit.s)) hit = b;
      }
      return hit;
    };
    const pick = (b) => {
      if (b !== selected) setSelected(b);
      pressing = true; wake();
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => { pressing = false; wake(); choose.current(b.word); }, 160);
    };
    const local = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    const move = (e) => {
      if (e.pointerType === 'touch') return;
      mouse = local(e); mode = 'follow'; wake();
    };
    const leave = () => { mouse = null; mode = 'rest'; wake(); };
    // The word under the mouse; in a corner the mouse can be just past it,
    // so then the word you're on
    const click = (e) => {
      const p = local(e);
      const hit = hitTest(p.x, p.y) || (mode === 'follow' ? selected : null);
      if (hit) pick(hit);
    };

    const STEPS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const key = (e) => {
      const from = mode === 'snap' && target ? target : selected;
      if (STEPS[e.key] && from) {
        e.preventDefault();
        const [dr, dc] = STEPS[e.key];
        const next = wordAt(from.row + dr, from.col + dc);
        if (next) { target = byWord.get(next.word); mode = 'snap'; mouse = null; setSelected(target); wake(); }
      } else if ((e.key === 'Enter' || e.key === ' ') && from) {
        e.preventDefault();
        pick(from);
      }
    };

    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('click', click);
    el.addEventListener('keydown', key);
    const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(wake) : null;
    resized?.observe(el);
    layout();
    frame();
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(pressTimer);
      resized?.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('click', click);
      el.removeEventListener('keydown', key);
    };
  // The map is built once; `start` only says where it opens
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The background and label for the quadrant you're in, in the theme's colours
  function tint() {
    if (!quad.current || !box.current) return;
    box.current.style.backgroundColor = backdrop(themeRef.current, quad.current);
    if (label.current) label.current.textContent = quadrantLabel(quad.current);
    if (dot.current) dot.current.style.backgroundColor = quadrantInk(themeRef.current, quad.current);
  }
  useEffect(tint, [theme]);

  return (
    <div>
      <div className={`relative ${className}`}>
        <div
          ref={box}
          role="listbox"
          tabIndex={0}
          aria-label="How do you feel? Arrow keys to move, Enter to choose"
          className="mood-map relative isolate h-full cursor-pointer select-none overflow-hidden rounded-lg border border-line bg-subtle outline-none ring-accent ring-offset-2 ring-offset-surface transition-[background-color] duration-500 focus-visible:ring-2"
        >
          {WORDS.map((w, i) => {
            const { bg, fg, border } = paint(theme, w);
            return (
              <div
                key={w.word}
                id={`${id}-${i}`}
                ref={n => { bubbleEls.current[i] = n; }}
                role="option"
                aria-selected="false"
                className="mood-bubble absolute left-0 top-0 flex items-center justify-center overflow-hidden whitespace-nowrap rounded-full border-[1.5px] text-center font-semibold leading-none"
                style={{ background: bg, color: fg, borderColor: border, visibility: 'hidden' }}
              >
                {w.word}
              </div>
            );
          })}
        </div>
        <div className="pointer-events-none absolute left-2 top-2 z-10 flex items-center gap-1.5 rounded-full border border-line bg-surface/90 px-2 py-0.5 text-[11px] font-medium text-ink-muted shadow-sm">
          <span ref={dot} className="size-2 rounded-full" />
          <span ref={label} />
        </div>
      </div>
      <p className="mt-1.5 text-center text-[11px] text-ink-faint">Move the mouse to explore · click a word to choose</p>
    </div>
  );
}
