'use strict';

/* ============================================================ core
   The base everything else is built on: maths and colour helpers, easing curves, the clock and tweens,
   the main canvas and its scale, matrix helpers, and small drawing helpers (text, circles, rounded boxes, the title type).

   Units: pages are drawn in "world units", a 1600 x 900 frame (900 x 1500 when the screen is portrait) centred on (0, 0).
   K is how many screen pixels one world unit is, and DPR is the device pixel ratio on top of that. */
// the first element matching selector s (in r, or the page)
const $ = (s, r) => (r || document).querySelector(s);
// numbers: clamp x to a..b, sat to 0..1, lerp from a to b by t, sm a smooth 0..1 ease (smootherstep)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  sat = x => clamp(x, 0, 1),
  lerp = (a, b, t) => a + (b - a) * t;
// a point [x, y] k of the way from a to b, and each point of a list of them
const lerpPt = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)],
  lerpPts = (A, B, k) => A.map((p, i) => lerpPt(p, B[i], k));
const sm = t => t * t * t * (t * (t * 6 - 15) + 10),
  TAU = Math.PI * 2,
  DEG = Math.PI / 180;
// the opening's palette (the loader, the opening and a few page changes); the pages' own colours are SP in 03-robot.js
const C = {
  paper: '#F3EEE3',
  ink: '#121116',
  red: '#FF4B2B',
  blue: '#2B4BFF',
  sun: '#FFC21A',
  mint: '#19C39C',
  pink: '#FF9EC4',
};
// colours: rgb turns '#RRGGBB' into [r, g, b], mix blends two of them (t: 0..1) into a CSS colour, rgba adds alpha
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const A = rgb(a),
    B = rgb(b);
  t = sat(t);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
};
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
// like mix, but kept as '#RRGGBB', so it can be mixed again
const mixH = (a, b, t) =>
  '#' +
  rgb(a)
    .map((v, i) =>
      Math.round(lerp(v, rgb(b)[i], t))
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
// an angle brought into -PI..PI, so a turn eases the short way round
const wrapPi = a => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};

/* ============================================================ easing (from the spec)
   Each takes t from 0 to 1 and gives how far along the move is. o: ease out, i: ease in, io: both; backOut runs a
   little past and settles (s: how far), spring and wobble ring out (damp: how fast, freq: how often). */
const E = {
  lin: t => t,
  i2: t => t * t,
  o4: t => 1 - Math.pow(1 - t, 4),
  io4: t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  io5: t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2),
  io: t => (t < 0.5 ? 0.5 * Math.pow(2 * t, 3.1) : 1 - 0.5 * Math.pow(2 * (1 - t), 3.1)),
  expoIn: t => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, 10 * t - 10)),
  expoOut: t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  quartIO: t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  backOut: (t, s = 1.9) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2)),
  spring: (t, damp = 6.5, freq = 11) => 1 - Math.exp(-damp * t) * Math.cos(freq * t),
  whip: t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (t < 0.12) return -0.05 * Math.pow(Math.sin((Math.PI * t) / 0.12), 2);
    const x = (t - 0.12) / 0.88;
    return 1 - Math.exp(-7.5 * x) * Math.cos(9 * x) * (1 - x * 0.2);
  },
  wobble: (t, damp = 5, freq = 14) => (t <= 0 ? 0 : Math.exp(-damp * t) * Math.sin(freq * t)),
};
const taper = (t, end, len) => 1 - sm(sat((t - (end - len)) / len)); // forces a residual wobble to exactly zero at the end

/* ============================================================ clock, tweens, curves */
// clock: the game's time in seconds, moved on by tick(dt) in 25-loop.js (or by hand in the tests). pt: the pages' own
// time: it runs at the Speed setting, faster while the robot learns, slower in the Test's slow motion, and stops while
// a page change holds still. hc: like clock, but it stops in those holds too, so landing bounces freeze with them
let clock = 0,
  pt = 0,
  hc = 0;
// tw(o): a tween on the game clock. o.d: seconds, o.delay: seconds before it starts, o.ease (default E.o4), o.u(e):
// called each frame with the eased value. Gives back a promise that resolves when it ends; tw({ delay, d: 0 }) is a
// timer that keeps game time (runTweens moves them all on, once a frame)
const tweens = new Set();
function tw(o) {
  return new Promise(res => {
    const t = { t0: clock + (o.delay || 0), d: Math.max(o.d || 0, 1e-4), e: o.ease || E.o4, u: o.u, res };
    tweens.add(t);
    if (t.u && o.prime !== false) t.u(t.e(0));
  });
}
function runTweens() {
  for (const t of [...tweens]) {
    const p = (clock - t.t0) / t.d;
    if (p < 0) continue;
    if (p >= 1) {
      if (t.u) t.u(t.e(1));
      tweens.delete(t);
      t.res();
    } else if (t.u) t.u(t.e(p));
  }
}

/* ============================================================ canvas + frame */
// the one canvas every page and page change is drawn on, and ctx, the context drawing goes to right now (the tools that
// draw a page into a picture swap ctx for the picture's own while they draw)
const cv = $('#c'),
  mainCtx = cv.getContext('2d');
let ctx = mainCtx;
const HAS_FS = 'fontStretch' in mainCtx,
  HAS_LS = 'letterSpacing' in mainCtx;
// the device asks for reduced motion: page changes become a quick fade and nothing shakes
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
// the screen: W x H CSS pixels, DPR device pixels to one CSS pixel, K CSS pixels to one world unit, PORT taller than
// wide (the portrait layouts), and DOCKW how tall the dock is in world units
let W = 1,
  H = 1,
  DPR = 1,
  K = 1,
  PORT = false,
  DOCKW = 0;
// l on a landscape screen, p on a portrait one
const P2 = (l, p) => (PORT ? p : l);
let FX = 0,
  FY = 0,
  SHX = 0,
  SHY = 0; // frame offset this frame: screen shake + transition kick
const SK = () => (opts.shake && !RM ? 1 : 0); // screen shake off removes every kick in the app
// sets this frame's offset: the screen shake plus a page change's kick (kx, ky)
function frame(kx, ky) {
  FX = SHX + (kx || 0) * SK();
  FY = SHY + (ky || 0) * SK();
}
// draw in CSS pixels, with this frame's offset
function css() {
  ctx.setTransform(DPR, 0, 0, DPR, FX * DPR, FY * DPR);
}
// matrices, as [a, b, c, d, e, f] for setTransform. DR: world units to the canvas, centred, at rest. DF: the same with
// this frame's offset. setM sets one, toS turns a world point into CSS pixels, mul multiplies two (A after B), and
// TRS is a move to (x, y), a turn r and a scale s
const DR = () => [K * DPR, 0, 0, K * DPR, (W / 2) * DPR, (H / 2) * DPR];
const DF = () => [K * DPR, 0, 0, K * DPR, (W / 2 + FX) * DPR, (H / 2 + FY) * DPR];
const setM = M => ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
const toS = (x, y) => [W / 2 + x * K, H / 2 + y * K];
const mul = (A, B) => [
  A[0] * B[0] + A[2] * B[1],
  A[1] * B[0] + A[3] * B[1],
  A[0] * B[2] + A[2] * B[3],
  A[1] * B[2] + A[3] * B[3],
  A[0] * B[4] + A[2] * B[5] + A[4],
  A[1] * B[4] + A[3] * B[5] + A[5],
];
const TRS = (x, y, r, s) => {
  const c = Math.cos(r) * s,
    n = Math.sin(r) * s;
  return [c, n, -n, c, x, y];
};
// the whole canvas in one colour
function fillAll(col) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, cv.width, cv.height);
}
// a whole-screen picture (a page drawn off screen), drawn over the screen or into the box x, y, w, h in CSS pixels
function full(buf, x, y, w, h) {
  css();
  ctx.drawImage(buf, x || 0, y || 0, w || W, h || H);
}

/* ============================================================ drawing helpers (world units) */
// text in Archivo. font sets the canvas font: o.wt weight (900), o.st stretch ('semi-expanded'), o.ls letter spacing
// (a fraction of the size). measure is the width of s at size (cached). text draws s with its left end (or o.al) at x
// and its baseline at y
const wCache = {};
function font(size, o) {
  o = o || {};
  ctx.font = `${o.wt || 900} ${size}px "Archivo", "Arial Black", sans-serif`;
  if (HAS_FS) ctx.fontStretch = o.st || 'semi-expanded';
  if (HAS_LS) ctx.letterSpacing = (o.ls || 0) * size + 'px';
}
function measure(s, size, st) {
  const k = s + '|' + st;
  if (wCache[k] === undefined) {
    font(100, { st });
    wCache[k] = ctx.measureText(s).width;
  }
  return (wCache[k] * size) / 100;
}
function text(s, x, y, size, col, o) {
  o = o || {};
  font(size, o);
  ctx.fillStyle = col;
  ctx.textAlign = o.al || 'left';
  ctx.textBaseline = o.bl || 'alphabetic';
  ctx.fillText(s, x, y);
}
// small labels never get smaller than 9.5 CSS pixels, however small the screen (on a short laptop window the page's
// scale would otherwise take them down to 6 or 7). Pages are drawn at the page scale K wherever they are drawn (on
// screen, or into a page change's pictures of them, so the words are the same size in both); a canvas with a scale of
// its own (How to play's widget, a room's live course) says how many CSS pixels one of its units is, in lblScale
let lblScale = 0;
const lblPx = size => {
  const k = lblScale || K;
  return k > 0 ? Math.max(size * 1.1, 9.5 / k) : size * 1.1;
};
const lbl = (s, x, y, col, o) =>
  text(s, x, y, lblPx((o && o.size) || 17), col, Object.assign({ wt: 700, st: 'normal' }, o));
// (remembered: the brain panel and the Mind measure the same few labels every frame)
const lwCache = new Map();
const lblW = (s, size) => {
  const px = lblPx(size),
    k = px + '|' + s;
  let w = lwCache.get(k);
  if (w === undefined) {
    if (lwCache.size > 4000) lwCache.clear();
    font(px, { wt: 700, st: 'normal' });
    w = ctx.measureText(s).width;
    lwCache.set(k, w);
  }
  return w;
};
// the size that makes s target wide, but no more than max
function fit(s, target, max, st) {
  return Math.min(max, (target / measure(s, 100, st || 'semi-expanded')) * 100);
}
// shapes, all centred on (x, y): circ a filled circle, ring a circle's outline lw wide (dash: a line dash), rr a
// rounded rectangle's path (fill or stroke it after), and box a filled rounded rectangle turned by rot
function circ(x, y, r, col) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  ctx.fillStyle = col;
  ctx.fill();
}
function ring(x, y, r, lw, col, dash) {
  if (lw <= 0) return;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}
function rr(x, y, w, h, rad) {
  ctx.beginPath();
  rad = Math.max(0, Math.min(rad || 0, Math.abs(w) / 2, Math.abs(h) / 2));
  if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, rad);
  else ctx.rect(x - w / 2, y - h / 2, w, h);
}
function box(x, y, w, h, col, rot, rad) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  rr(0, 0, w, h, rad);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.restore();
}
// an arrow pointing right, centred on (x, y), s long each side of its middle, stroked in col lw wide
function arrowR(x, y, s, col, lw) {
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.lineTo(x + s, y);
  ctx.moveTo(x + s * 0.35, y - s * 0.62);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x + s * 0.35, y + s * 0.62);
  ctx.stroke();
}
// where the dot of an i is in the title type at a size, so the dot can be drawn as an eye (null if it can't be found)
const iDotC = {};
function iDot(size, st) {
  const key = Math.round(size) + '|' + st;
  if (iDotC[key]) return iDotC[key];
  font(size, { st });
  const c = document.createElement('canvas'),
    w = Math.ceil(size * 0.7) + 8,
    h = Math.ceil(size * 1.3),
    base = Math.round(h * 0.9);
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.font = ctx.font;
  if (HAS_FS) g.fontStretch = ctx.fontStretch;
  g.fillStyle = '#000';
  g.fillText('i', 4, base);
  const d = g.getImageData(0, 0, w, h).data,
    ink = y => {
      for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 100) return true;
      return false;
    };
  let top = 0;
  while (top < h && !ink(top)) top++;
  let gap = top;
  while (gap < h && ink(gap)) gap++;
  let stem = gap;
  while (stem < h && !ink(stem)) stem++;
  let x0 = w,
    x1 = 0;
  for (let y = top; y < gap; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 100) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  return (iDotC[key] =
    top >= h || stem >= h
      ? null
      : {
          cut: (gap + stem) / 2 - base,
          cx: (x0 + x1) / 2 - 4,
          cy: (top + gap) / 2 - base,
          r: Math.max(gap - top, x1 - x0) / 2,
        });
}
// a page title s, a part per letter (L + its number, from i0) for page builder a, with its left end at x and baseline
// at y. st: the type's stretch, L: the depth the letters are drawn at (default 0.92). Each letter is also a hit box,
// and an i draws its dot as an eye when the page gives one (a.iEye)
function title(a, s, x, y, size, col, i0, st, L) {
  let cx = x;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i],
      w = measure(ch, size, st),
      idx = i0 + i,
      lx = cx,
      gx = cx + w / 2;
    a.prop(
      'L' + idx,
      L || 0.92,
      { x: gx, y: y - size * 0.36, w, h: size * 0.72, ch, size, st, col, left: lx, base: y },
      () => {
        const b = a.pop(idx),
          fx = a.letterFx ? a.letterFx(idx, size) : null;
        font(size, { st });
        ctx.fillStyle = col;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        if (fx) {
          ctx.save();
          ctx.translate(gx, y);
          ctx.rotate(fx.rot || 0);
          ctx.translate(-gx, -y + (fx.dy || 0));
        }
        const D = ch === 'i' && a.iEye ? iDot(size, st) : null,
          yy = y - b * size * 0.14;
        if (D) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(lx - size, yy + D.cut, w + size * 2, size);
          ctx.clip();
          ctx.fillText(ch, lx, yy);
          ctx.restore();
          a.iEye(lx + D.cx, yy + D.cy, D.r);
        } else ctx.fillText(ch, lx, yy);
        if (fx) ctx.restore();
      }
    );
    a.hit('L' + idx, lx, y - size * 0.74, w, size * 0.74);
    cx += w - size * 0.012;
  }
}
