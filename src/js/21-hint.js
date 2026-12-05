'use strict';

/* ============================================================ the hint
   A small ink tab on the side of the Mind with the robot's eye in it. It always waits there, tucked in, its eye half
   shut. When you seem stuck (nothing changing for a while, back from a crash, or stalled in How to play) it slides
   out a little more and opens its eye.
   - Point at the tab (or tap it once on a phone) and it asks "Hint?".
   - Click it and the eye pops out of the tab as an eyeball of its own. It flies to the plug that needs moving, circles
     the plug's tip, travels to the pin it should go in, and says one short line there ("Spike and Bar are swapped").
     Then it floats back and docks in the tab, which keeps the line.
   - Click the tab again for the answer: the line turns into the fix ("Spike → Hop") and a dotted path runs from that
     plug to the right pin (or a ghost of the combo's reel rolls to the right move). The answer costs the level's third
     star, and the third star in the tab rolls over to empty to say so. Follow it, and if there is more to fix it
     offers again; get it all right and it smiles before it tucks back in.
   - A third click, Esc, or changing the wiring yourself puts it away.
   E does what a click does. Out of use there is only the tab: no eye floats about. Neither the tab nor the eye sits on
   anything you can press, and both go for page changes and rooms. In How to play the tab hangs on the stage's side.
   This file is the control: when it offers, what it says, what a click does, where the tab sits and where the eye
   flies, and keys. What it draws (the eye, the words and stars, the ring round the plug, the trail, the path, the
   ghost reel) is in 21-hint-show.js. It moves on springs on the game clock (hintTick, every frame from 25-loop.js),
   so the tests can step it. */

const HINT_STALL = 10, // seconds on the Mind with nothing changing before it offers
  HINT_DRIFT = 6, // how far the eye drifts while it waits by the pin (px)
  HINT_H = 44, // the tab's height
  HINT_EYE = 44, // the square at the tab's inner end that holds the eye
  HINT_OVER = 16, // how far the tab runs on past its edge, so a bounce never shows a gap there
  HINT_REST = 20, // how much of the tab shows while it waits: a sliver, with the eye peeking
  HINT_SAVE = 'rewire.hint';
// the flying eye's radius and the square round it, on screen (a little smaller on a phone)
const hintR = () => (Math.min(W, H) < 560 ? 14 : 17),
  hintBoxS = () => hintR() * 2 + 14;
// the hint's state: what is saved (the answers seen, the switch), what it is doing, the tab, the eye
const HINT = {
  // saved
  off: false, // switched off on Settings
  ans: {}, // levels whose answer you have seen: they get two stars at most until passed
  // what it is doing (null: nothing open). See hintStart
  act: null,
  offer: '', // why it is out ('stuck', 'crash', 'next', or 'intro' in How to play); '' when it is not
  progT: 0, // when you last got anywhere (moved a wire, came to the page)
  next: false, // you just followed a hint and there is more to fix: it offers again straight away
  byeT: -9, // you got it right after a hint: until then it stays out, smiling
  // the tab: how much of it shows (px), its top and its width, each a spring; where it is going; the edge it is on
  tv: { x: 0, v: 0 },
  ty: { x: -1, v: 0 },
  tw: { x: HINT_EYE, v: 0 },
  to: { side: 'r', y: 0, gone: true },
  sideNow: 'r',
  tabL: 0, // the tab's left edge on screen, as last placed
  placeT: -9, // when the tab last looked for a spot
  showAt: -1, // when it may come back after a page change
  bump: -9, // when the eye last docked (the tab gives a little)
  // the eye out of the tab: whether it is out, its way home, where it is (a spring each way), its speed
  fly: false,
  ret: null, // on its way back: { from, t0, d }
  px: { x: -99, v: 0 },
  py: { x: -99, v: 0 },
  at: [-99, -99], // the middle of the eye on screen, in the tab or out
  vel: [0, 0],
  spot: null, // where it waits by the pin: { x, y, side (its label's side) }
  spotT: -9,
  settled: false,
  ftag: { x: 0, v: 0 }, // how far the flying eye's label is out
  // the eye: how open it is, where it looks (-1 to 1 each way), its pupil and its smile. Springs too
  eye: { open: { x: 0, v: 0 }, lx: { x: 0, v: 0 }, ly: { x: 0, v: 0 }, pupil: { x: 1, v: 0 }, happy: { x: 0, v: 0 } },
  look: null, // where it looks, on screen ([x, y], or null: out across the page)
  lookT: -9,
  peek: -9, // a first tap on a touch screen shows "Hint?" until then
  touch: false, // the last press was a finger
  wk: '', // the wiring it last saw
  pg: -1, // the page it last saw
  band: null, // where the Hints band on Settings last drew its eye (for the tests)
  dt: 0, // this frame's step
  hover: false,
  focus: false,
  err: false,
};

/* ---- saving ---- */
function hintSave() {
  try {
    localStorage.setItem(HINT_SAVE, JSON.stringify({ off: HINT.off, ans: HINT.ans }));
  } catch (e) {}
}
// (a save from when the hint was the Eye is under rewire.eye, and is read the same way)
try {
  const o = JSON.parse(localStorage.getItem(HINT_SAVE) || localStorage.getItem('rewire.eye') || 'null');
  if (o) {
    HINT.off = !!o.off;
    if (o.ans && typeof o.ans === 'object') for (const k in o.ans) if (/^\d+$/.test(k)) HINT.ans[k] = 1;
  }
} catch (e) {}
// the star bonus: a level whose answer you have seen tops out at two stars (see starsFor in 04-game.js)
function hintCap(L) {
  return HINT.ans[L] ? 2 : 3;
}
// a level passed: its next try starts with a clean slate (called by fwd in 20-director.js)
function hintPassed(L) {
  if (!HINT.ans[L]) return;
  delete HINT.ans[L];
  hintSave();
}
// Start over forgets which answers were seen, but not whether it is on (11-page-settings.js)
function hintReset() {
  HINT.ans = {};
  hintClose();
  hintSave();
}

/* ---- the HTML: the tab (a real button) with the eye's canvas, its words and stars; the flying eye with its label;
   the layer the ring, trail and path are drawn on; and a quiet line screen readers hear. Its on/off switch is the
   Hints band on Settings ---- */
const HINT_STAR =
  '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.7 6.1 6.6.6-5 4.4 1.5 6.5L12 16.8l-5.8 3.4 1.5-6.5-5-4.4 6.6-.6z"/></svg>';
document.body.insertAdjacentHTML(
  'beforeend',
  `<canvas id="hintFx" aria-hidden="true"></canvas>
<button id="hint" type="button" aria-label="Hint" title="Hint (E)" aria-keyshortcuts="E" aria-expanded="false" tabindex="-1">
  <canvas class="hintEye" aria-hidden="true"></canvas>
  <span class="hintLine" aria-hidden="true"><span class="n"></span><span class="o"></span></span><span class="hintStars" aria-hidden="true">${HINT_STAR}${HINT_STAR}<span class="hintReel"><i>${HINT_STAR}</i><i class="off">${HINT_STAR}</i></span></span>
</button>
<div id="hintFly" class="gone" aria-hidden="true"><canvas class="hintEye"></canvas><span class="hintTag"></span></div>
<span id="hintM" aria-hidden="true"></span>
<div id="hintSay" class="hintSr" role="status" aria-live="polite"></div>`
);
const hintEl = $('#hint'),
  hintLineEl = $('#hint .hintLine'),
  hintStarsEl = $('#hint .hintStars'),
  hintEyeCv = $('#hint .hintEye'),
  hintFlyEl = $('#hintFly'),
  hintFlyCv = $('#hintFly .hintEye'),
  hintFlyTag = $('#hintFly .hintTag'),
  hintMEl = $('#hintM'),
  hintFx = $('#hintFx'),
  hintSayEl = $('#hintSay');
// says s to screen readers (the same words again are said again)
function hintSay(s) {
  hintSayEl.textContent = '';
  if (s) hintSayEl.textContent = s;
}

/* ---- springs, on the game clock ---- */
// w: how quick, z: under 1 overshoots a little. With reduced motion it is just there
function hintSpr(s, to, w, z, dt) {
  if (RM) {
    s.x = to;
    s.v = 0;
    return to;
  }
  return springStep(s, to, w, z, dt);
}
const hintJump = (s, to) => {
  s.x = to;
  s.v = 0;
};

/* ---- where things are on screen (CSS pixels) ---- */
// a point in page units to the screen
const hintW2S = (x, y) => [W / 2 + (x - cur.cx) * K, H / 2 + (y - cur.cy) * K];
// these read other pages' geometry; if a page changes shape they just give nothing
function hintTry(fn) {
  try {
    return fn();
  } catch (e) {
    return null;
  }
}
// the plug at the end of sensor i's wire on the Mind (page units), exactly where it is drawn: in a pin or hanging loose
const hintPlugW = i =>
  hintTry(() => {
    const e = cablePts(mindGeo(), clock, 0, 0)[i][3];
    return [wireOn(i) ? e[0] - 14 : e[0], e[1]];
  });
// an HTML element's box on screen, or null if it is not showing
const hintBox = el => {
  const b = el && el.getBoundingClientRect();
  return b && b.width > 0 && b.height > 0 ? [b.left, b.top, b.right, b.bottom] : null;
};
const hintOverlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const hintMid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

/* ---- what it must not cover ---- */
// the page it is on: How to play counts as page 5 while it is open
const hintPage = () => (how.on ? 5 : loaded ? pageOf(curN) : -1);
const hintDockH = () => parseFloat(document.body.style.getPropertyValue('--dock')) || 0;
// hard: everything you can press. soft: what is worth seeing (the program and sensor tags, the brain, How to play's
// stage), kept clear when there is room
function hintKeepouts() {
  const hard = [],
    soft = [],
    j = hintPage(),
    box = (x0, y0, x1, y1, to) => {
      const a = hintW2S(x0, y0),
        b = hintW2S(x1, y1);
      (to || hard).push([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
    };
  if (j === 5) return howHintKeep();
  // the page's own hit boxes (the plug in your hand is yours)
  const held = wdrag && wdrag.live ? 'plug' + wdrag.i : '';
  for (const h of hits) if (h[0] !== held) box(h[1], h[2], h[1] + h[3], h[2] + h[4]);
  if (cur.p) box(cur.p.x - cur.p.r, cur.p.y - cur.p.r, cur.p.x + cur.p.r, cur.p.y + cur.p.r);
  // the Mind's pins take a plug from anywhere near them
  if (j === 1) hintTry(() => mindGeo().pinL.forEach(p => box(p[0] - 78, p[1] - 78, p[0] + 78, p[1] + 78)));
  // the HTML buttons, and the dock under the page
  for (const el of document.querySelectorAll('#back:not(.gone), #nav button, #bnTab, #bench.open')) {
    const b = hintBox(el);
    if (b) hard.push(b);
  }
  hard.push([0, H - hintDockH(), W, H]);
  // the way its answer will draw from the plug to the pin
  const a = HINT.act;
  if (j === 1 && a && a.k === 'mind' && a.f && a.f.si !== undefined)
    hintTry(() => {
      const P = hintPathOf(a.f.si, a.f.j);
      for (let n = 0; n <= 12; n++) {
        const q = P(n / 12);
        hard.push([q[0] - 12, q[1] - 12, q[0] + 12, q[1] + 12]);
      }
    });
  // worth seeing: the program, the sensor tags and the brain
  hintTry(() => {
    if (j !== 1) return;
    const G = mindGeo();
    box(-W / 2 / K + cur.cx, G.ys[0] - 40, -W / 2 / K + cur.cx + P2(260, 160), G.ys[3] + 40, soft);
    if (!PORT) box(-120, -395, 630, -118, soft);
    box(G.cx - G.cs / 2, G.cy - G.cs / 2, G.cx + G.cs / 2, G.cy + G.cs / 2, soft);
  });
  return { hard, soft };
}
// the boxes the eye (middle x, y) and its label (lw wide, on side) take on screen
function hintBoxes(x, y, side, lw) {
  const b = hintBoxS() / 2,
    th = 36,
    eye = [x - b, y - b, x + b, y + b];
  if (!lw) return [eye];
  return [
    eye,
    side === 'r'
      ? [x + b + 2, y - th / 2, x + b + 6 + lw, y + th / 2]
      : [x - b - 6 - lw, y - th / 2, x - b - 2, y + th / 2],
  ];
}
// whether the eye can float at (x, y) with its label on side: on screen and clear of everything you press, with room
// to drift. Gives back how much of what is worth seeing it would cover (or -1: it can't go there)
function hintFits(x, y, side, lw, kos) {
  const pad = HINT_DRIFT + 4;
  let over = 0;
  for (const B of hintBoxes(x, y, side, lw)) {
    if (B[0] < pad || B[1] < pad || B[2] > W - pad || B[3] > H - pad) return -1;
    const P = [B[0] - pad, B[1] - pad, B[2] + pad, B[3] + pad];
    if (kos.hard.some(k => hintOverlap(P, k))) return -1;
    for (const k of kos.soft)
      over +=
        Math.max(0, Math.min(P[2], k[2]) - Math.max(P[0], k[0])) *
        Math.max(0, Math.min(P[3], k[3]) - Math.max(P[1], k[1]));
  }
  return over;
}
// the free spot nearest point p (at least d0 from it) for the eye and a label lw wide: { x, y, side }, or null. Rings
// out from p and keeps the closest spot that covers the least of what is worth seeing
function hintSpotNear(p, lw, d0, kos) {
  let best = null;
  for (let d = d0; d < d0 + 520; d += 24) {
    for (let n = 0; n < 24; n++) {
      const an = (n / 24) * TAU + 0.3,
        x = p[0] + Math.cos(an) * d,
        y = p[1] + Math.sin(an) * d * 0.85;
      for (const side of x > W * 0.6 ? ['l', 'r'] : ['r', 'l']) {
        const over = hintFits(x, y, side, lw, kos);
        if (over < 0) continue;
        const score = d + over * 0.03 + (side === 'l' ? 4 : 0);
        if (!best || score < best.score) best = { x, y, side, score };
      }
    }
    // a spot this close that covers nothing will not be beaten further out
    if (best && best.score < d + 30) break;
  }
  return best;
}

/* ---- where the tab sits ---- */
// the edges it can hang on, on screen: the screen's own sides on the Mind; in How to play the stage's sides, so it
// sits on the side of the stage there. { l, r, top, bot }
function hintEdges() {
  if (hintPage() === 5) {
    const b = hintBox(howQ('.hw-fig'));
    if (b) return { l: Math.max(0, b[0]), r: Math.min(W, b[2]), top: Math.max(0, b[1]), bot: Math.min(H, b[3]) };
  }
  return { l: 0, r: W, top: 0, bot: H };
}
// the stretches of one edge where a box w by h can have its top and cover none of kos, as [from, to] pairs
function hintFree(side, w, h, kos, Ed) {
  const x0 = side === 'r' ? Ed.r - w : Ed.l,
    x1 = x0 + w,
    pad = 8,
    top = Ed.top + 8,
    bot = Ed.bot - 8 - h,
    out = [];
  if (bot < top) return out;
  const blocked = kos
    .filter(k => k[0] - pad < x1 && k[2] + pad > x0)
    .map(k => [k[1] - pad - h, k[3] + pad])
    .sort((a, b) => a[0] - b[0]);
  let y = top;
  for (const [a, b] of blocked) {
    if (a > y) out.push([y, Math.min(a, bot)]);
    y = Math.max(y, b);
    if (y > bot) break;
  }
  if (y <= bot) out.push([y, bot]);
  return out.filter(([a, b]) => b >= a);
}
// the top of the free spot nearest yPref on one edge for a box w by h, or null if there is none
function hintSlot(side, w, h, yPref, kos, Ed) {
  let best = null;
  for (const [a, b] of hintFree(side, w, h, kos, Ed)) {
    const c = clamp(yPref, a, b);
    if (best === null || Math.abs(c - yPref) < Math.abs(best - yPref)) best = c;
  }
  return best;
}
// the tab's spot for a box w by h: clear of everything if it can be, the right edge first. If not, clear of what you
// press, where it covers the least of what is worth seeing
function hintFind(w, h, kos, Ed) {
  const yPref = Ed.top + 0.42 * (Ed.bot - Ed.top - h),
    all = kos.hard.concat(kos.soft);
  for (const side of ['r', 'l']) {
    const y = hintSlot(side, w, h, yPref, all, Ed);
    if (y !== null) return { side, y };
  }
  let best = null;
  for (const side of ['r', 'l'])
    for (const [a, b] of hintFree(side, w, h, kos.hard, Ed))
      for (let y = a; y <= b + 0.5; y += Math.max(2, Math.min(6, b - a))) {
        const x0 = side === 'r' ? Ed.r - w : Ed.l,
          over = kos.soft.reduce(
            (n, k) =>
              n +
              Math.max(0, Math.min(x0 + w, k[2]) - Math.max(x0, k[0])) *
                Math.max(0, Math.min(y + h, k[3]) - Math.max(y, k[1])),
            0
          ),
          score = over + Math.abs(y - yPref) * 4 + (side === 'l' ? 400 : 0);
        if (!best || score < best.score) best = { side, y: Math.min(y, b), score };
      }
  return best && { side: best.side, y: best.y };
}
// the middle of the eye's socket in the tab, on screen (the tab's inner end)
const hintSocket = () => [
  HINT.sideNow === 'r' ? HINT.tabL + HINT_EYE / 2 : HINT.tabL + HINT.tw.x - HINT_EYE / 2,
  HINT.ty.x + HINT_H / 2,
];

/* ---- the answer: what is wrong on the Mind, and how to fix it ---- */
// does this wiring (and combo) get level L's course through? Asks the game's own planner, so the answer is exactly
// what a test would show. It plans in a scratch run and puts the real one back
function hintClean(L, wire, combo) {
  return hintScratch(L, wire, combo, () => plan().slots.every(q => q.ok));
}
// runs fn with a scratch test run of level L with this wiring, and puts the real run (and its plan) back after
function hintScratch(L, wire, combo, fn) {
  const keep = testRun;
  try {
    testRun = { L, wire: wire.slice(), combo: combo ? combo.slice() : null, seen: [false, false, false] };
    planC.key = '';
    return fn();
  } finally {
    testRun = keep;
    planC.key = '';
  }
}
// a wiring (and combo) that gets this level's course through, as close as it can be to the one you have. The rules
// narrow it down fast (each thing needs a move that beats it; a pair needs the combo, its steps in order), then the
// planner confirms the closest few
const hintSolved = {};
function hintSolve(L, wire, combo) {
  const key = L + ':' + wire.join(',') + ':' + (combo || '');
  if (key in hintSolved) return hintSolved[key];
  const Lv = LEVELS[L],
    entries = Lv.course.map(partsOf),
    hasC = !!Lv.combo,
    cur = combo || (hasC ? Lv.combo : null),
    sensed = new Set(entries.map(e => SENS.indexOf(e[0]))),
    beatsM = (t, m) => BEATS[t].includes(MOVES[m]) && !moveDead(m, L),
    beatsPin = (t, j) => j >= 0 && j < COMBO && BEATS[t].includes(MOVES[pinMove(j, L)]),
    combos = hasC ? [...Array(16).keys()].map(i => [i >> 2, i & 3]) : [null],
    cands = [];
  for (const c of combos) {
    const rec = (i, w) => {
      if (i === 4) {
        if (!validWire(w, L)) return;
        const fits = entries.every(([t, u]) => {
          const j = w[SENS.indexOf(t)];
          if (u) return j === COMBO && beatsM(t, c[0]) && beatsM(u, c[1]);
          return j === COMBO ? beatsM(t, c[0]) : beatsPin(t, j);
        });
        if (!fits) return;
        // moving a wire the course uses counts more than moving one it never needs
        let d = w.reduce((a, v, k) => a + (v === wire[k] ? 0 : sensed.has(k) ? 1 : v < 0 ? 0.45 : 0.4), 0);
        if (c && cur) d += (c[0] !== cur[0]) + (c[1] !== cur[1]);
        cands.push({ w: w.slice(), c, d });
        return;
      }
      const opts = hasC ? [-1, 0, 1, 2, 3, COMBO] : [-1, 0, 1, 2, 3];
      for (const j of opts) {
        w[i] = j;
        rec(i + 1, w);
      }
      w[i] = wire[i];
    };
    rec(0, wire.slice());
  }
  cands.sort((a, b) => a.d - b.d);
  let best = null;
  hintTry(() => {
    for (const k of cands.slice(0, 40))
      if (hintClean(L, k.w, k.c)) {
        best = k;
        break;
      }
  });
  return (hintSolved[key] = best);
}
// what dropping wire si into pin j does to wiring w on level L, the way plugInto (22-input.js) does it: a wire already
// in that pin swaps over to where this one was, unless two may share
function hintDrop(L, w, si, j) {
  const o = w.slice(),
    k = j >= 0 && !LEVELS[L].share ? w.indexOf(j) : -1;
  if (k >= 0 && k !== si) o[k] = w[si];
  o[si] = j;
  return o;
}
// what to fix first, and where it goes: { si, j } a wire into pin j (-1: pulled out), { step, m, c } a combo step to
// change to move m (c: the whole combo as it should be), or { ok } if it is right already. null if there is no fix.
// The first fix is the one that leaves the fewest wires wrong without knocking another one out of place (a swap puts
// both right in one go); then the wire that crashed (first), then the first the robot meets
function hintFix(L, wire, first, combo) {
  const S = hintSolve(L, wire, combo);
  if (!S) return null;
  const Lv = LEVELS[L],
    si = hintPick(L, wire, S, first);
  if (si !== undefined) return { si, j: S.w[si] };
  const cur = combo || Lv.combo,
    k = S.c && cur ? [0, 1].find(n => S.c[n] !== cur[n]) : undefined;
  return k === undefined ? { ok: true } : { step: k, m: S.c[k], c: S.c.slice() };
}
// which wire to move first, from wiring w towards S's (see hintFix), or undefined if every wire is where S has it
function hintPick(L, w, S, first) {
  const order = [...new Set(LEVELS[L].course.map(e => SENS.indexOf(partsOf(e)[0])).concat([0, 1, 2, 3]))],
    off = o => o.reduce((n, v, k) => n + (v !== S.w[k]), 0),
    cost = k => {
      const o = hintDrop(L, w, k, S.w[k]),
        knocked = o.some((v, b) => b !== k && v !== w[b] && v !== S.w[b]);
      return off(o) * 2 + (knocked ? 1 : 0) - (k === first ? 0.5 : 0);
    };
  let si;
  for (const k of order) if (S.w[k] !== w[k] && (si === undefined || cost(k) < cost(si))) si = k;
  return si;
}
// the fix for the level as you have it wired right now (the wire that crashed last first)
const hintFixNow = () =>
  hintFix(game.cur, game.wire, game.flag && game.flag.L === game.cur ? game.flag.si : -1, game.combo);
const hintFixKey = f => (!f ? '' : f.ok ? 'ok' : f.si !== undefined ? `w${f.si}:${f.j}` : `c${f.step}:${f.m}`);
// whether fix f has been made in wiring w (and combo c)
const hintFixed = (f, w, c) =>
  !!f && (f.si !== undefined ? w[f.si] === f.j : f.step !== undefined && !!c && c[f.step] === f.m);
// the stars a clean run would get on this level now (the answer, once seen, takes the third)
const hintOnOffer = L => starsFor(L, (game.tests[L] || 0) + 1);

/* ---- the words ----
   One short line each, about exactly what is wrong here, in plain words: which wire, what it hits, what that thing
   needs. The screen already shows each wire's pin and the level's own hint, so a line says what those don't. */
const HINT_NTH = ['First', 'Second'],
  HINT_ORD = ['top', '2nd', '3rd', '4th']; // a pin whose label has burnt off is told by where it is
// a sensor's name with a line under it in its wire's colour, for the label (screen readers get the plain words); a
// thing, the same in small letters ("a spike"); and the arrow from a plug to where it goes, drawn rather than typed so
// it is the same weight as the words
const hintName = i => `<b style="--c:${CABC[i]}">${SENS_N[i]}</b>`,
  hintThing = i => `<b style="--c:${CABC[i]}">${SENS[i]}</b>`,
  HINT_TO = '<svg class="to" viewBox="0 0 18 10"><path d="M1 5h14M11 1l4 4-4 4"/></svg>';
// what a move fails to do to each thing ("Duck can't clear a spike"), and a pin's move as a verb, for a pin whose
// label has burnt off ("Bar is in a pin that can't duck")
const HINT_DO = { spike: 'clear', bar: 'get under', gap: 'clear', bug: 'stop' },
  HINT_VERB = ['hop', 'duck', 'leap', 'zap'];
// the words of a line, without its HTML (the arrow reads as one)
const hintPlain = html =>
  html
    .replace(/<svg class="to".*?<\/svg>/g, ' → ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ');
const hintLine = html => ({ line: html, say: hintPlain(html) });
// the moves that get past thing t on level L (not the burnt ones), as move numbers
const hintBeats = (t, L) => [0, 1, 2, 3].filter(m => BEATS[t].includes(MOVES[m]) && !moveDead(m, L));
// what thing t needs on level L, the way the chip shows it: by name ("Hop or Leap") if a pin with that label is in
// sight, else by what it does ("the pin that leaps"), on a level whose labels have burnt off
function hintNeed(t, L) {
  const ms = hintBeats(t, L),
    seen = [0, 1, 2, 3].some(j => knownPin(j, L) && !pinDead(j, L) && ms.includes(pinMove(j, L)));
  if (seen || !LEVELS[L].blind) return ms.map(m => MOVE_N[m]).join(' or ');
  return ms.length > 1 ? 'a pin that jumps' : `the pin that ${HINT_VERB[ms[0]]}s`;
}
// what is wrong, for fix f on level L wired w (with combo c): { k: the kind, and who it is about }
//   swap   two wires are in each other's pins          loose  a wire that needs a pin is out
//   wrong  a wire in a pin that can't get past its thing   block  a wire that is fine, in the pin another one needs
//   combo  a thing with another right behind it needs Combo    move  any other wire that has to move
//   cswap  the combo's two moves are the wrong way round   cburnt  a combo step on a burnt move   cstep  a wrong step
//   carry  a first move that gets past the first thing but carries on into the one behind it
function hintWhat(L, w, c, f) {
  if (!f || f.ok) return { k: 'ok' };
  const Lv = LEVELS[L];
  if (f.step !== undefined) {
    const cc = c || Lv.combo;
    if (cc[0] !== cc[1] && f.c[0] === cc[1] && f.c[1] === cc[0]) return { k: 'cswap' };
    if (moveDead(cc[f.step], L)) return { k: 'cburnt', m: cc[f.step] };
    // the thing this step has to get past: the step's part of a pair on a wire in Combo. If the move does get past it,
    // it is the first move carrying it on into the second thing (a leap over a spike lands on the bar behind)
    const pairs = Lv.course.map(partsOf).filter(e => w[SENS.indexOf(e[0])] === COMBO),
      t = pairs.map(e => e[f.step]).find(t => t && !BEATS[t].includes(MOVES[cc[f.step]])),
      over = !t && f.step === 0 ? pairs.find(e => e[1]) : null;
    if (over) return { k: 'carry', m: cc[0], u: over[1] };
    return { k: 'cstep', t };
  }
  const si = f.si,
    j = f.j,
    now = w[si],
    t = SENS[si],
    pair = Lv.course.map(partsOf).find(e => e[0] === t && e[1]),
    sensed = Lv.course.some(e => partsOf(e)[0] === t);
  // two wires on the course in each other's pins (one the course never needs is just in the way)
  const onCourse = k => Lv.course.some(e => partsOf(e)[0] === SENS[k]);
  if (now >= 0 && j >= 0 && now !== j && onCourse(si)) {
    const b = w.findIndex((v, k) => k !== si && v === j && onCourse(k) && hintSolve(L, w, c).w[k] === now);
    if (b >= 0) return { k: 'swap', b };
  }
  if (j === COMBO && pair) return { k: 'combo', u: pair[1] };
  if (now < 0) return { k: 'loose' };
  const beats =
    now === COMBO ? BEATS[t].includes(MOVES[(c || Lv.combo)[0]]) : BEATS[t].includes(MOVES[pinMove(now, L)]);
  if (sensed && !beats) return { k: 'wrong' };
  const S = hintSolve(L, w, c),
    b = Lv.share ? -1 : S.w.findIndex((v, k) => k !== si && v === now);
  if (b >= 0) return { k: 'block', b };
  return { k: 'move' };
}
// the hint for fix f, as { line (for the label), say (for screen readers) }
function hintWords(L, w, c, f) {
  const h = hintWhat(L, w, c, f),
    si = f && f.si,
    now = si !== undefined ? w[si] : -1,
    // the pin the wire is in now, the way the chip shows it (or null if its label has burnt off)
    nowName = now === COMBO ? 'Combo' : now >= 0 && knownPin(now, L) ? MOVE_N[pinMove(now, L)] : null;
  switch (h.k) {
    case 'ok':
      return hintLine('Looks right. Run it');
    case 'cswap':
      return hintLine('Combo is backwards');
    case 'cburnt':
      return hintLine(`${MOVE_N[h.m]} is burnt. Combo still uses it`);
    case 'carry':
      return hintLine(`${MOVE_N[h.m]} lands it on the ${hintThing(SENS.indexOf(h.u))}`);
    case 'cstep': {
      const t = h.t ? SENS.indexOf(h.t) : -1;
      return hintLine(
        t >= 0
          ? `${HINT_NTH[f.step]} move can’t ${HINT_DO[h.t]} the ${hintThing(t)}`
          : `Change the ${HINT_NTH[f.step].toLowerCase()} move`
      );
    }
    case 'swap':
      return hintLine(`${hintName(si)} and ${hintName(h.b)} are swapped`);
    case 'combo':
      return hintLine(`${hintName(si)} has a ${hintThing(SENS.indexOf(h.u))} right after it`);
    case 'loose':
      return hintLine(`Plug ${hintName(si)} into ${hintNeed(SENS[si], L)}`);
    case 'wrong':
      return hintLine(
        nowName
          ? `${nowName} can’t ${HINT_DO[SENS[si]]} a ${hintThing(si)}`
          : `${hintName(si)} is in a pin that can’t ${hintBlindVerb(SENS[si], L)}`
      );
    case 'block': {
      const nm = now === COMBO ? 'Combo' : nowName;
      return hintLine(
        nm
          ? `${hintName(h.b)} needs ${nm}. ${hintName(si)} is in it`
          : `${hintName(si)} is in the pin ${hintName(h.b)} needs`
      );
    }
    default:
      return hintLine(`Move the ${hintName(si)} wire`);
  }
}
// what a pin that gets past thing t does, as a verb: "jump" for a spike if either jump will do
function hintBlindVerb(t, L) {
  const ms = hintBeats(t, L);
  return ms.length > 1 ? 'jump' : HINT_VERB[ms[0]];
}
// the answer for fix f on level L wired w: "Spike → Hop", "Spike → Leap, with Gap", "Bar → 4th pin", "Pull Bug out",
// "Second move: Leap", "Combo: Hop, then Duck"
function hintAnswer(L, f, w, c) {
  if (f.step !== undefined) {
    const cc = c || LEVELS[L].combo,
      both = f.c && cc && f.c[0] !== cc[0] && f.c[1] !== cc[1];
    return hintLine(
      both ? `Combo: ${MOVE_N[f.c[0]]}, then ${MOVE_N[f.c[1]]}` : `${HINT_NTH[f.step]} move: ${MOVE_N[f.m]}`
    );
  }
  const n = SENS_N[f.si];
  if (f.j < 0) return { line: `Pull ${hintName(f.si)} out`, say: `Pull out ${n}` };
  const to = f.j === COMBO ? 'Combo' : knownPin(f.j, L) ? MOVE_N[pinMove(f.j, L)] : HINT_ORD[f.j] + ' pin',
    // a pin it shares with a wire that stays there: say so, or it looks taken
    S = hintSolve(L, w, c),
    mate = LEVELS[L].share && S ? w.findIndex((v, k) => k !== f.si && v === f.j && S.w[k] === f.j) : -1;
  return {
    line: `${hintName(f.si)}${HINT_TO}${to}${mate >= 0 ? `, with ${hintName(mate)}` : ''}`,
    say: `${n} to ${to}${mate >= 0 ? `, with ${SENS_N[mate]}` : ''}`,
  };
}

/* ---- what a click does ---- */
// starts showing a hint: k is 'mind' (the Mind's wiring) or 'how' (How to play). The eye pops out of the tab and sets
// off from there (with reduced motion it stays in, and the tab just says it)
function hintStart(k, o) {
  const s = hintSocket();
  HINT.act = Object.assign({ k, t0: clock, ans: -1, from: s, sayT: -1, dockT: RM ? clock : -1 }, o);
  HINT.offer = '';
  HINT.next = false;
  HINT.fly = !RM;
  HINT.ret = null;
  HINT.spot = null;
  HINT.spotT = -9;
  HINT.settled = false;
  hintJump(HINT.px, s[0]);
  hintJump(HINT.py, s[1]);
  HINT.at = s.slice();
  HINT.vel = [0, 0];
  hintEl.setAttribute('aria-expanded', 'true');
}
// puts it away (the eye, if it is out, floats back to the tab)
function hintClose() {
  HINT.act = null;
  hintEl.setAttribute('aria-expanded', 'false');
}
// the eye clicked, or E
function hintPress() {
  if (!hintLive()) return;
  audioOn();
  if (hintPage() === 5) return hintPressHow();
  const a = HINT.act;
  // the third press puts it away (and it waits a while again before it offers)
  if (a && a.ans >= 0) {
    hintClose();
    Object.assign(HINT, { next: false, progT: clock });
    return sfx('tick', { p: 0.9, v: 0.35 });
  }
  if (a) return hintGiveAnswer(a);
  hintOpenMind();
}
// the Mind: the line, and the eye's trip to the plug and on to its pin
function hintOpenMind() {
  const f = hintFixNow();
  if (!f) return hintSay('');
  const w = hintWords(game.cur, game.wire, game.combo, f);
  hintStart('mind', { L: game.cur, f, key: hintFixKey(f), line: w.line });
  sfx('whoosh', { d: 0.35, v: 0.12 });
  sfx('pop', { p: 1.4, v: 0.3 });
  hintSay(w.say);
}
// the second press: the answer, which costs the third star (once per level, until it is passed)
function hintGiveAnswer(a) {
  const f = a.f;
  if (!f || f.ok) {
    hintClose();
    return sfx('tick', { p: 0.9, v: 0.35 });
  }
  const L = a.L,
    had = hintOnOffer(L),
    w = hintAnswer(L, f, game.wire, game.combo);
  a.ans = clock;
  if (!HINT.ans[L]) {
    HINT.ans[L] = 1;
    hintSave();
  }
  a.cost = had > hintOnOffer(L);
  a.line = w.line;
  sfx('ratchet', { p: 1.1, v: 0.4 });
  if (a.cost) sfx('clunk', { p: 1.3, v: 0.35, dt: 0.5 });
  hintSay(w.say + (a.cost ? ', two stars max' : ''));
}
// How to play: the step's own hint, then its answer, then away. They cost nothing
function hintPressHow() {
  const a = HINT.act;
  if (a && a.ans >= 0) {
    hintClose();
    return sfx('tick', { p: 0.9, v: 0.35 });
  }
  if (a) {
    const w = howHintFor(true);
    a.ans = clock;
    a.line = w.line;
    sfx('ratchet', { p: 1.1, v: 0.4 });
    return hintSay(w.say);
  }
  const w = howHintFor(false);
  hintStart('how', { step: how.k, key: howHintKey(), line: w.line });
  sfx('whoosh', { d: 0.35, v: 0.12 });
  sfx('pop', { p: 1.4, v: 0.3 });
  hintSay(w.say);
}
// it shows itself only where there are hints: on the Mind and in How to play. Never during page changes, rooms, or
// while it is switched off
const hintLive = () =>
  !HINT.off &&
  loaded &&
  !busy &&
  !roomOn &&
  (!howEl.classList.contains('on') || (how.on && !rmv)) &&
  !document.body.classList.contains('bare') &&
  [1, 5].includes(hintPage());

/* ---- watching: when it has something for you ---- */
// why it would come out now, or '' (stuck: nothing has changed for a while; crash: you are back from a crash; next:
// you just followed a hint and there is more)
function hintWhy(j) {
  if (j === 5) return howHintOffer();
  if (j !== 1) return '';
  const f = hintFixNow();
  if (!f || f.ok) return '';
  if (HINT.next) return 'next';
  if (game.flag && game.flag.L === game.cur && clock - HINT.progT > 0.8) return 'crash';
  return clock - HINT.progT > HINT_STALL ? 'stuck' : '';
}
function hintWatch(live, j) {
  // getting anywhere (a wire moved, a new page) starts the wait for "stuck" again, and takes back an offer
  const wk = game.cur + ':' + game.wire.join(',') + ':' + (game.combo || '');
  if (wk !== HINT.wk || j !== HINT.pg || !live) {
    if (wk !== HINT.wk || j !== HINT.pg) {
      HINT.progT = clock;
      HINT.next = false;
    }
    HINT.wk = wk;
    HINT.pg = j;
    HINT.offer = '';
  }
  const a = HINT.act;
  // what it shows keeps up with the game: the wiring changed, the step was done
  if (a) {
    if (!live) hintClose();
    else if (a.k === 'mind') {
      const f = hintFixNow();
      // a combo answer that said both moves stays up while you roll the second
      const same = j === 1 && game.cur === a.L && hintFixKey(f) === a.key;
      if (!same && j === 1 && a.ans >= 0 && f && f.step !== undefined && a.f.c && f.c && f.c.join() === a.f.c.join())
        Object.assign(a, { f, key: hintFixKey(f) });
      else if (!same) {
        hintClose();
        // you did what it said: on to the next thing, or a smile on the way out if that was all
        if (j === 1 && game.cur === a.L && hintFixed(a.f, game.wire, game.combo)) {
          if (f && !f.ok) HINT.next = true;
          else HINT.byeT = clock + 0.8;
        }
      }
    } else if (a.k === 'how' && (j !== 5 || a.step !== how.k || how.doneT >= 0 || howHintKey() !== a.key)) hintClose();
  }
  if (!HINT.act && live) {
    const why = hintWhy(j);
    if (why && !HINT.offer) {
      HINT.offer = why;
      HINT.placeT = -9;
      if (why !== 'next') sfx('pop', { p: 1.6, v: 0.18 });
    } else if (!why && HINT.offer) HINT.offer = '';
  }
}

/* ---- every frame ---- */
// called once a frame from tick (25-loop.js). Anything that goes wrong in the hint stops there, so the game plays on
function hintTick(dt) {
  try {
    hintTick1(dt);
  } catch (e) {
    if (!HINT.err) {
      HINT.err = true;
      console.error(e);
    }
  }
}
function hintTick1(dt) {
  const live0 = hintLive(),
    j = hintPage();
  if (!live0) {
    // away for the page change: back once the new page has drawn and its dock is in
    HINT.showAt = clock + 0.12;
    HINT.placeT = -9;
    HINT.byeT = -9;
  }
  const live = live0 && clock >= HINT.showAt;
  HINT.dt = dt;
  hintWatch(live, j);
  hintTabMove(live, dt);
  hintFlyMove(live, dt);
  hintEyeTick(live, dt);
  hintPaint();
}

/* ---- the tab ---- */
// how wide the tab is for what it shows: the eye, then its words and the stars when it has them
const hintTabW = (lw, stars) => HINT_EYE + (lw ? lw + 30 : 0) + (stars ? 50 : 0);
// how much of the tab shows: none while it is gone; all of it while it has words; the whole eye while it has
// something for you; a sliver while it waits
function hintTabOut(hidden) {
  if (hidden) return 0;
  if (hintLineWant()) return HINT.tw.x;
  if (HINT.act || HINT.offer || HINT.fly || clock < HINT.byeT) return HINT_EYE + 2;
  return HINT_REST;
}
function hintTabMove(live, dt) {
  const A = HINT.to,
    Ed = hintEdges(),
    want = hintTabW(hintLineW(hintLineWant()), hintStarsOn());
  if (live && (clock - HINT.placeT > 0.25 || HINT.placeT < 0)) {
    HINT.placeT = clock;
    // room for the widest it will be, so pressing it never moves it
    const room = Math.max(want, hintReserve()),
      kos = hintKeepouts(),
      spot = hintFind(room + 8, HINT_H, kos, Ed) || hintFind(want + 8, HINT_H, { hard: kos.hard, soft: [] }, Ed);
    if (spot) {
      // once it is out it stays where it is while it still covers nothing you press, however its words change
      const keep = !A.gone && hintSlot(A.side, want + 8, HINT_H, A.y, kos.hard, Ed) === A.y;
      Object.assign(A, spot, keep ? { y: A.y, side: A.side } : {}, { gone: false });
    } else A.gone = true; // nowhere clear at all: it stays tucked away
  }
  // moving to the other edge, it slides in off this one first
  const across = A.side !== HINT.sideNow,
    hidden = !live || A.gone || across;
  // tucked away, it can jump to its next spot unseen and slide out from there
  if (HINT.tv.x < 0.5 && live && !A.gone) {
    HINT.sideNow = A.side;
    hintJump(HINT.ty, A.y);
  }
  if (HINT.ty.x < 0) hintJump(HINT.ty, A.y);
  if (HINT.tv.x < 0.5) hintJump(HINT.tw, want);
  hintSpr(HINT.tw, want, 14, 0.82, dt);
  hintSpr(HINT.ty, A.y, 13, 0.85, dt);
  // it slides out with a little overshoot, and back in without one
  const to = hintTabOut(hidden);
  hintSpr(HINT.tv, to, to < HINT.tv.x ? 15 : 11, to < HINT.tv.x ? 1 : 0.62, dt);
  const w = HINT.tw.x,
    side = HINT.sideNow,
    // the eye docking gives it a little knock inwards, and pointing at it brings it out a touch
    knock = RM ? 0 : 5 * Math.max(0, Math.sin(Math.PI * sat((clock - HINT.bump) / 0.22))),
    v = Math.max(0, HINT.tv.x) + (HINT.hover && !hidden ? 3 : 0) - knock * sat(HINT.tv.x / 20),
    left = side === 'r' ? Ed.r - v : Ed.l + v - w;
  HINT.tabL = left;
  // (written only when they change, so a tab at rest costs the page nothing). Whatever runs past its edge is cut
  // off there, which on the Mind is the screen's own edge and in How to play the stage's
  const x0 = side === 'r' ? left : left - HINT_OVER,
    cut = side === 'r' ? Math.max(0, x0 + w + HINT_OVER - Ed.r) : Math.max(0, Ed.l - x0),
    wd = (w + HINT_OVER).toFixed(1) + 'px',
    tr = `translate(${x0.toFixed(1)}px, ${HINT.ty.x.toFixed(1)}px)`,
    cp = side === 'r' ? `inset(-8px ${cut.toFixed(1)}px -8px -8px)` : `inset(-8px -8px -8px ${cut.toFixed(1)}px)`;
  if (hintEl.style.width !== wd) hintEl.style.width = wd;
  if (hintEl.style.transform !== tr) hintEl.style.transform = tr;
  if (hintEl.style.clipPath !== cp) hintEl.style.clipPath = cp;
  hintEl.classList.toggle('l', side === 'l');
  hintEl.classList.toggle('open', !!HINT.act);
  const gone = HINT.tv.x < 1 && hidden;
  if (hintEl.classList.contains('gone') !== gone) {
    hintEl.classList.toggle('gone', gone);
    hintEl.tabIndex = gone ? -1 : 0;
    if (gone && document.activeElement === hintEl) hintEl.blur();
  }
}

/* ---- the eye out of the tab ---- */
// what the tab shows is about (an act's hint, or an offer): what the eye flies near
function hintNearPt() {
  const a = HINT.act,
    A = a ? hintAimNow(a) : null;
  if (!A) return [W * 0.5, H * 0.4];
  return A.to || A.c || A.look || [W * 0.5, H * 0.4];
}
// where the eye waits by the pin with its line: near what it is about, clear of everything you press. Once there it
// stays while that spot is still clear
function hintPlace() {
  const kos = hintKeepouts(),
    a = HINT.act,
    lw = a ? hintLineW(a.line) + 28 : 0,
    S = HINT.spot,
    near = hintNearPt(),
    d0 = hintR() + 26;
  if (S && hintFits(S.x, S.y, S.side, lw, kos) >= 0 && Math.hypot(S.x - near[0], S.y - near[1]) < d0 + 260) return;
  const s = hintSpotNear(near, lw, d0, kos) || hintSpotNear([W / 2, H / 2], lw, 0, kos);
  HINT.spot = s && { x: s.x, y: s.y, side: s.side };
}
// the gentle drift about its spot while it waits, a slow loop and a bob (none with reduced motion)
const hintDrift = () =>
  RM
    ? [0, 0]
    : [
        HINT_DRIFT * (0.75 * Math.sin(clock * 0.53 + 1) + 0.25 * Math.sin(clock * 1.31)),
        HINT_DRIFT * (0.55 * Math.sin(clock * 0.71) + 0.35 * Math.sin(clock * 2.1 + 0.4)),
      ];
// how long it waits by the pin with its line before it goes home (longer for a longer line)
const hintHold = a => clamp(1.3 + 0.045 * hintPlain(a.line || '').length, 1.8, 3);
// where act a is up to: 'go' (flying its route), 'say' (by the pin with its line), 'back' (on its way home), 'dock'
// (home in the tab, which has the line), or '' with nothing open
function hintPhase(a) {
  if (!a) return '';
  if (a.dockT >= 0) return 'dock';
  if (HINT.ret) return 'back';
  const g = hintGuide(a);
  return g && g.p ? 'go' : 'say';
}
function hintFlyMove(live, dt) {
  const a = HINT.act,
    sock = hintSocket();
  // a page change or a room: it is back in the tab at once
  if (HINT.fly && !live) {
    HINT.fly = false;
    HINT.ret = null;
    if (a && a.dockT < 0) a.dockT = clock;
  }
  // time to go home: it has said its line, the answer was asked for, or the hint was put away
  if (HINT.fly && !HINT.ret) {
    const home = !a || a.ans >= 0 || (a.sayT >= 0 && clock - a.sayT > hintHold(a));
    if (home) {
      const d = Math.hypot(sock[0] - HINT.at[0], sock[1] - HINT.at[1]);
      HINT.ret = { from: HINT.at.slice(), t0: clock, d: clamp(0.35 + d / 1800, 0.45, 0.9) };
    }
  }
  let p = null;
  if (!HINT.fly) p = sock;
  else if (HINT.ret) {
    // home along a gentle arc, up and over, and into the socket
    const R = HINT.ret,
      u = sat((clock - R.t0) / R.d),
      e = E.io(u),
      m = [
        lerp(R.from[0], sock[0], 0.5),
        Math.min(R.from[1], sock[1]) - Math.min(110, Math.hypot(sock[0] - R.from[0], sock[1] - R.from[1]) * 0.22),
      ];
    p = [
      lerp(lerp(R.from[0], m[0], e), lerp(m[0], sock[0], e), e),
      lerp(lerp(R.from[1], m[1], e), lerp(m[1], sock[1], e), e),
    ];
    if (u >= 1) {
      HINT.fly = false;
      HINT.ret = null;
      HINT.bump = clock;
      if (a && a.dockT < 0) a.dockT = clock;
      sfx('tick', { p: 1.4, v: 0.3 });
      p = sock;
    }
  } else {
    const g = hintGuide(a);
    if (g && g.p) p = g.p;
  }
  HINT.settled = false;
  if (p) {
    hintJump(HINT.px, p[0]);
    hintJump(HINT.py, p[1]);
  } else {
    // by the pin: it finds a free spot with room for its line, and drifts there
    if (clock - HINT.spotT > 0.25) {
      HINT.spotT = clock;
      hintPlace();
    }
    const S = HINT.spot,
      d = hintDrift();
    if (S) {
      hintSpr(HINT.px, S.x + d[0], 5.2, 0.78, dt);
      hintSpr(HINT.py, S.y + d[1], 5.2, 0.78, dt);
    }
    HINT.settled = !S || Math.hypot(HINT.px.x - S.x - d[0], HINT.py.x - S.y - d[1]) < 24;
    if (HINT.settled && a && a.sayT < 0) a.sayT = clock;
  }
  const x = HINT.px.x,
    y = HINT.py.x,
    k = dt > 1e-4 ? 1 - Math.exp(-dt * 18) : 0;
  HINT.vel = [
    lerp(HINT.vel[0], dt > 1e-4 ? (x - HINT.at[0]) / dt : 0, k),
    lerp(HINT.vel[1], dt > 1e-4 ? (y - HINT.at[1]) / dt : 0, k),
  ];
  if (!HINT.fly || Math.abs(HINT.vel[0]) > 5000) HINT.vel = [0, 0];
  HINT.at = [x, y];
  // the flying eye's square (written only when it changes)
  const b = hintBoxS(),
    tr = `translate(${(x - b / 2).toFixed(1)}px, ${(y - b / 2).toFixed(1)}px)`,
    sz = b + 'px';
  if (hintFlyEl.style.width !== sz) hintFlyEl.style.width = hintFlyEl.style.height = sz;
  if (hintFlyEl.style.transform !== tr) hintFlyEl.style.transform = tr;
  hintFlyEl.classList.toggle('l', !!HINT.spot && HINT.spot.side === 'l');
  if (hintFlyEl.classList.contains('gone') === HINT.fly) hintFlyEl.classList.toggle('gone', !HINT.fly);
}

/* ---- the eye: half shut while it waits, open when it has something, looking at what it means ---- */
const hintEyeAt = () => HINT.at.slice();
// where it looks, on screen. Flying: where it is going. With the answer: down the path. Otherwise what the hint is
// about, what it would show you, or the pointer if it is close
function hintLookAt() {
  const a = HINT.act,
    e = HINT.at;
  if (a) {
    if (a.k === 'mind' && a.ans >= 0 && a.f && a.f.si !== undefined) {
      const P = hintPathOf(a.f.si, a.f.j);
      return P(Math.max(0.05, hintTrace(a)));
    }
    const g = hintGuide(a);
    if (HINT.fly && g && g.p && g.ahead) return g.ahead;
    const A = hintAimNow(a);
    return A && (A.to || A.c || A.look);
  }
  if (ptr.x >= 0 && Math.hypot(ptr.x - e[0], ptr.y - e[1]) < 200) return [ptr.x, ptr.y];
  if (!HINT.offer) return null;
  const A = hintAimNow({ k: hintPage() === 5 ? 'how' : 'mind', offer: true });
  return A && (A.c || A.look);
}
function hintEyeTick(live, dt) {
  const e = HINT.eye,
    a = HINT.act,
    on = live && !HINT.to.gone,
    awake = HINT.fly || !!a || !!HINT.offer || clock < HINT.byeT || !!hintLineWant();
  hintSpr(e.open, !on ? 0 : awake ? 1 : 0.34, 13, awake ? 0.62 : 1, dt);
  if (clock - HINT.lookT > 0.1) {
    HINT.lookT = clock;
    HINT.look = on ? hintLookAt() : null;
  }
  const c = HINT.at,
    p = HINT.look,
    d = p ? Math.hypot(p[0] - c[0], p[1] - c[1]) : 0,
    k = p && d > 1 ? Math.min(1, d / 60) / d : 0,
    // with nothing to look at, it looks out across the page
    lx = p ? (p[0] - c[0]) * k : HINT.sideNow === 'r' ? -0.5 : 0.5,
    ly = p ? (p[1] - c[1]) * k : 0.1;
  hintSpr(e.lx, lx, 14, 0.85, dt);
  hintSpr(e.ly, ly, 14, 0.85, dt);
  // it narrows its pupil on what it shows you, and smiles when you got it right
  const g = a && HINT.fly && hintGuide(a);
  hintSpr(e.pupil, g && g.ring > 0 && g.ring < 1 ? 0.8 : 1, 10, 0.8, dt);
  hintSpr(e.happy, clock < HINT.byeT ? 1 : 0, 12, 0.8, dt);
  // the flying eye's label: out while it waits by the pin with its line
  hintSpr(HINT.ftag, HINT.fly && !HINT.ret && a && a.sayT >= 0 && a.line ? 1 : 0, 16, 0.7, dt);
}
// how shut its blink is now (0 open, 1 shut): every few seconds, and once as the answer comes
function hintBlink() {
  if (RM) return 0;
  const a = HINT.act,
    bl = t => (t > 0 && t < 0.22 ? Math.sin(Math.PI * Math.pow(t / 0.22, 0.7)) : 0),
    u = ((clock + 1.3) % 4.4) - 4.1;
  return Math.max(bl(u), a && a.ans >= 0 ? bl(clock - a.ans - 0.05) : 0);
}

/* ---- you: pointing at it, clicking it, and keys ---- */
hintEl.addEventListener('pointerenter', e => e.pointerType !== 'touch' && (HINT.hover = true));
hintEl.addEventListener('pointerleave', () => (HINT.hover = false));
hintEl.addEventListener('pointerdown', e => (HINT.touch = e.pointerType === 'touch'));
hintEl.addEventListener('focus', () => (HINT.focus = hintEl.matches(':focus-visible')));
hintEl.addEventListener('blur', () => (HINT.focus = false));
hintEl.addEventListener('click', e => {
  // on a touch screen the first tap only asks "Hint?"; the next one takes it
  if (HINT.touch && !HINT.act && clock > HINT.peek) {
    HINT.peek = clock + 3;
    HINT.touch = false;
    return sfx('tick', { p: 1.5, v: 0.25 });
  }
  HINT.peek = -9;
  hintPress();
  if (e.detail) hintEl.blur();
});
// keys: E does what a click does; Esc puts away what it shows (in How to play Esc is Skip, so it is left alone).
// Taken before the game sees them, so they never also move a page
addEventListener(
  'keydown',
  e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !hintLive()) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key;
    let done = true;
    if (k === 'e' || k === 'E') hintPress();
    else if (k === 'Escape' && HINT.act && hintPage() !== 5) {
      hintClose();
      Object.assign(HINT, { next: false, progT: clock });
    } else done = false;
    if (done) {
      e.preventDefault();
      e.stopImmediatePropagation();
      lastInput = clock;
    }
  },
  true
);
addEventListener('resize', () => (HINT.placeT = -9));
