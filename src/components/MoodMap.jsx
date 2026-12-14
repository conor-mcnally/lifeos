import React, { useEffect, useId, useRef } from 'react';
import { quadrantColour, quadrantLabel, WORDS, wordAt, wordInfo } from '../moodmeter';

// The mood meter as a map of bubbles, ported from the JournalOS iPhone picker.
//   drag            pan the map (it glides on after a flick)
//   click a bubble  glide it to the middle; click the middle one to choose it
//   ← ↑ → ↓         move one bubble; Enter or Space chooses
// The bubble nearest the middle swells, its neighbours shrink and ease aside,
// and the map settles with the nearest one exactly in the middle. The
// background takes the colour of the quadrant you're in.
//
// The animation runs outside React (it moves 100 elements every frame) and
// stops whenever everything has settled.

const TUNING = {
  SPACING: 0.24,     // bubble spacing as a share of the width (smaller = more showing)
  QUAD_GAP: 0.35,    // extra gap between quadrants, as a share of the spacing
  BASE_SIZE: 0.97,   // bubble size as a share of the spacing (1 = touching)
  FOCUS_SCALE: 1.7,  // how big the middle bubble gets
  SHRINK: 0.6,       // how much its nearest neighbours shrink
  PUSH: 0.45,        // how far neighbours slide aside, as a share of the spacing
  EASE: 0.22,        // 0–1 per frame: lower = floatier
  FRICTION: 0.93,    // momentum after a flick: nearer 1 = glides further
  SNAP: 0.16,        // how quickly the map settles on the nearest bubble
  FONT_SIZE: 0.2,    // largest text size as a share of the bubble
  TEXT_WIDTH: 0.8,   // longest a word may be, as a share of the bubble
};

export default function MoodMap({ start, onChoose, className = '' }) {
  const box = useRef(null);
  const bubbleEls = useRef([]);
  const label = useRef(null);
  const choose = useRef(onChoose);
  choose.current = onChoose;
  const id = useId();

  useEffect(() => {
    const el = box.current;
    const T = { ...TUNING };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) Object.assign(T, { EASE: 1, SNAP: 1, FRICTION: 0 });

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
    let offset = { x: 0, y: 0 }; const velocity = { x: 0, y: 0 };
    let mode = 'snap'; let target = null; let selected = null; let drag = null; let pressing = false;
    let raf = 0; let pressTimer = 0;

    const screen = (b) => ({ x: b.wx + offset.x, y: b.wy + offset.y });
    const nearestTo = (p) => {
      let best = null; let bestD = Infinity;
      for (const b of bubbles) {
        const q = screen(b); const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bestD) { bestD = d; best = b; }
      }
      return best;
    };
    // Past the edge of the map, dragging gets heavy instead of stopping dead
    const resist = (v, lo, hi) => (v < lo ? lo - (lo - v) * 0.35 : v > hi ? hi + (v - hi) * 0.35 : v);

    function layout() {
      const w = el.clientWidth || 360; const h = el.clientHeight || 300; // (0 in tests)
      if (w === W && h === H) return;
      const keep = selected;
      W = w; H = h;
      S = W * T.SPACING; base = S * T.BASE_SIZE; gap = S * T.QUAD_GAP;
      F = { x: W / 2, y: H / 2 };
      for (const b of bubbles) {
        b.wx = S * (b.col + 0.5) + (b.col >= 5 ? gap : 0);
        b.wy = S * (b.row + 0.5) + (b.row >= 5 ? gap : 0);
        Object.assign(b.el.style, {
          width: `${base}px`, height: `${base}px`,
          fontSize: `${Math.min(base * T.FONT_SIZE, (base * T.TEXT_WIDTH) / b.perPx)}px`,
        });
      }
      min = S * 0.5; max = S * 9.5 + gap;
      const on = keep || byWord.get(wordInfo(start)?.word);
      if (on) {
        offset = { x: F.x - on.wx, y: F.y - on.wy }; target = on;
      } else {
        const mid = S * 5 + gap / 2;
        offset = { x: F.x - mid, y: F.y - mid }; target = nearestTo(F);
      }
      mode = 'snap';
    }

    function setSelected(b) {
      if (selected) { selected.el.classList.remove('is-selected'); selected.el.setAttribute('aria-selected', 'false'); }
      selected = b;
      b.el.classList.add('is-selected');
      b.el.setAttribute('aria-selected', 'true');
      el.style.backgroundColor = quadrantColour(b.quad);
      el.setAttribute('aria-activedescendant', b.el.id);
      if (label.current) label.current.textContent = quadrantLabel(b.quad);
    }

    function frame() {
      raf = 0;
      layout();
      let moving = mode === 'drag';
      if (mode === 'coast') {
        offset.x += velocity.x; offset.y += velocity.y;
        velocity.x *= T.FRICTION; velocity.y *= T.FRICTION;
        offset.x = resist(offset.x, F.x - max, F.x - min);
        offset.y = resist(offset.y, F.y - max, F.y - min);
        moving = true;
        if (Math.hypot(velocity.x, velocity.y) < 0.6) { mode = 'snap'; target = nearestTo(F); }
      } else if (mode === 'snap' && target) {
        const ex = F.x - target.wx - offset.x; const ey = F.y - target.wy - offset.y;
        offset.x += ex * T.SNAP; offset.y += ey * T.SNAP;
        if (Math.abs(ex) > 0.3 || Math.abs(ey) > 0.3) moving = true;
      }

      const now = nearestTo(F);
      if (now !== selected) setSelected(now);

      // Fisheye around the middle bubble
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

    const hitTest = (x, y) => {
      let hit = null;
      for (const b of bubbles) {
        const p = screen(b);
        if (Math.hypot(p.x + b.dx - x, p.y + b.dy - y) <= (base * b.s) / 2 && (!hit || b.s > hit.s)) hit = b;
      }
      return hit;
    };
    const pick = (b) => {
      pressing = true; wake();
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => { pressing = false; wake(); choose.current(b.word); }, 160);
    };
    const local = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    const down = (e) => {
      if (e.button !== 0) return;
      el.setPointerCapture?.(e.pointerId);
      const p = local(e);
      drag = { sx: p.x, sy: p.y, ox: offset.x, oy: offset.y, moved: false, history: [{ ...p, t: e.timeStamp }] };
      mode = 'drag'; velocity.x = 0; velocity.y = 0;
      wake();
    };
    const move = (e) => {
      if (!drag) return;
      const p = local(e); const dx = p.x - drag.sx; const dy = p.y - drag.sy;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      offset.x = resist(drag.ox + dx, F.x - max, F.x - min);
      offset.y = resist(drag.oy + dy, F.y - max, F.y - min);
      drag.history.push({ ...p, t: e.timeStamp });
      if (drag.history.length > 5) drag.history.shift();
      wake();
    };
    const up = (e) => {
      if (!drag) return;
      if (!drag.moved) {
        const p = local(e); const hit = hitTest(p.x, p.y);
        if (hit && hit === selected) pick(hit);
        target = hit || nearestTo(F); mode = 'snap';
      } else {
        const h = drag.history; const a = h[0]; const z = h[h.length - 1];
        const dt = Math.max(16, z.t - a.t);
        velocity.x = ((z.x - a.x) / dt) * 16; velocity.y = ((z.y - a.y) / dt) * 16;
        mode = 'coast';
      }
      drag = null;
      wake();
    };
    const cancel = () => { drag = null; mode = 'snap'; target = nearestTo(F); wake(); };

    const STEPS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const key = (e) => {
      const from = mode === 'snap' && target ? target : selected;
      if (STEPS[e.key] && from) {
        e.preventDefault();
        const [dr, dc] = STEPS[e.key];
        const next = wordAt(from.row + dr, from.col + dc);
        if (next) { target = byWord.get(next.word); mode = 'snap'; wake(); }
      } else if ((e.key === 'Enter' || e.key === ' ') && from) {
        e.preventDefault();
        pick(from);
      }
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('keydown', key);
    const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(wake) : null;
    resized?.observe(el);
    layout();
    frame();
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(pressTimer);
      resized?.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('keydown', key);
    };
  // The map is built once; `start` only says where it opens
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`relative ${className}`}>
      <div
        ref={box}
        role="listbox"
        tabIndex={0}
        aria-label="How do you feel? Arrow keys to move, Enter to choose"
        className="mood-map relative isolate h-full cursor-grab touch-none select-none overflow-hidden rounded-lg outline-none ring-accent ring-offset-2 ring-offset-surface transition-[background-color] duration-500 focus-visible:ring-2 active:cursor-grabbing"
      >
        {WORDS.map((w, i) => (
          <div
            key={w.word}
            id={`${id}-${i}`}
            ref={n => { bubbleEls.current[i] = n; }}
            role="option"
            aria-selected="false"
            className="mood-bubble absolute left-0 top-0 flex items-center justify-center overflow-hidden whitespace-nowrap rounded-full text-center font-semibold leading-none"
            style={{ background: w.bg, color: w.fg, visibility: 'hidden' }}
          >
            {w.word}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-12 rounded-t-lg bg-gradient-to-b from-black/30 to-transparent" />
      <div ref={label} className="pointer-events-none absolute left-3 top-2 z-10 text-xs font-medium text-white/90" />
      <div className="pointer-events-none absolute bottom-2 right-3 z-10 rounded-full bg-black/25 px-2 py-0.5 text-[11px] text-white/85">
        Click the middle one to choose
      </div>
    </div>
  );
}
