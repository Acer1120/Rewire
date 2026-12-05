'use strict';

/* ============================================================ reels
   Slot-machine reels: a value rolls into place by spinning entries through a window, going a touch past and settling
   back. The game has them in two kinds, and both live here, so every reel in the game works the same way:
   - on the canvas, drawReel draws a reel at any place (a fraction while it rolls). reelRoll says where a reel is as
     it rolls some entries on (the title's Wiring panel), and reelLand eases one from one place to another (the
     combo's reels on the Mind)
   - in HTML, a reel is a strip of digits behind a window one digit high. reelsRun keeps strips rolling on the game's
     clock (tickReels, every frame), so they step with the rest of the game and a slow frame cannot skip a landing.
     reels(el, n) is the one most screens want: it turns an element's number into one reel per digit. */

/* ---- on the canvas ---- */

// where a reel is: from entry a it rolls steps entries on (back, if steps is negative), starting at t0 and taking d
// seconds. It picks up speed, slows, runs a touch past a + steps and settles back, so every stop has a little overshoot
function reelRoll(a, steps, t0, d) {
  const u = (clock - t0) / d;
  if (u <= 0 || !steps) return a;
  if (u >= 1 || RM) return a + steps;
  const w = Math.min(1, u / 0.8),
    v = sat((u - 0.45) / 0.55);
  return a + steps * w * w * (3 - 2 * w) + Math.sign(steps) * 0.36 * Math.sin(Math.PI * v) * (1 - v);
}
// how far a reel has got from one place to the next, u of the way through its roll (clamped to 0 to 1): quick, then
// it catches, runs a touch past and settles back
const reelLand = u => E.backOut(u, 1.25);
/* a reel's window, w by h centred on (x, y), showing entry pos (a fraction while it rolls) of a list of n. draw(k)
   draws entry k centred on the origin. o, all optional:
     step  how far apart the entries are (default h: at rest only the one in the window shows)
     down  true if the next entry comes down from above (by default it waits below and rolls up)
     drum  how much entries off the middle are squeezed, as on a drum (default 1.1; 0 for flat)
     fade  how much an entry fades on its way out of the middle (default 0)
     clip  false if the caller has already clipped to the window */
function drawReel(x, y, w, h, pos, n, draw, o = {}) {
  const step = o.step || h,
    drum = o.drum === undefined ? 1.1 : o.drum,
    sgn = o.down ? -1 : 1,
    a0 = ctx.globalAlpha;
  ctx.save();
  if (o.clip !== false) {
    ctx.beginPath();
    ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.clip();
  }
  // every entry whose middle is less than a window's height from the window's middle
  const reach = h / step;
  for (let k = Math.floor(pos - reach); k <= Math.ceil(pos + reach); k++) {
    const f = k - pos; // how far this entry is from the middle, in entries
    if (Math.abs(f) >= reach) continue;
    ctx.save();
    ctx.translate(x, y + sgn * f * step);
    if (drum) ctx.scale(1, Math.cos(f * drum));
    if (o.fade) ctx.globalAlpha = a0 * (1 - o.fade * sat(Math.abs(f)));
    draw(((k % n) + n) % n);
    ctx.restore();
  }
  ctx.restore();
}

/* ---- in HTML ---- */

const REELS = new Map(); // each element with reels rolling in it, and how they roll

// rolls the strips in el (one element per reel). o.where(i, t) is where strip i is, in rows, t seconds after o.at
// (default now), o.move(rows) the transform that puts it there, and o.end how many seconds after o.at they have all
// landed. Starting reels on an element replaces any still rolling there. Gives back the set of reels
function reelsRun(el, strips, o) {
  const R = { el, strips, at: o.at === undefined ? clock : o.at, end: o.end, where: o.where, move: o.move };
  REELS.set(el, R);
  reelsAt(R, clock);
  return R;
}
// moves each strip of R to where it is at time now (game clock); false once they have all landed
function reelsAt(R, now) {
  const t = now - R.at;
  R.strips.forEach((s, i) => {
    const tf = R.move(R.where(i, t));
    if (s.style.transform !== tf) s.style.transform = tf;
  });
  return t < R.end;
}
// every frame: roll each set of reels on, and forget the ones that have landed or left the page
function tickReels() {
  for (const [el, R] of REELS) if (!el.isConnected || !reelsAt(R, clock)) REELS.delete(el);
}

/* reels(el, n) swaps an element's text for number n on one reel per digit. Every reel spins up through its digits (so
   the number counts up) and they stop one after another, left to right, each going a touch past its digit and
   settling back onto it. The number itself stays in the element, hidden, for screen readers and copying. */
const REEL_V = 13, // how fast a reel is still going as it reaches its digit (digits a second): this sets the overshoot
  REEL_W = 26, // how quickly it rocks back onto the digit
  REEL_Z = 10; // and how soon that settles
// el: the element (its text is replaced). n: the number. o.at: when the first reel starts (game clock, default now),
// o.spin: how long the first reel spins, o.gap: how much longer each next reel spins
function reels(el, n, o = {}) {
  n = Math.max(0, Math.round(+n || 0));
  const digits = String(n).split('').map(Number),
    strip = '01234567890'
      .split('')
      .map(d => `<i>${d}</i>`)
      .join('');
  // plain <i> elements, so a screen's own styles for its spans and bold text do not reach into the reels
  el.innerHTML =
    `<i class="reels-n">${n}</i><i class="reels" aria-hidden="true">` +
    digits.map(() => `<i class="reel"><i>${strip}</i></i>`).join('') +
    '</i>';
  const spin = o.spin || 0.5,
    gap = o.gap || 0.13,
    // each reel goes round once more than the one before it, then on to its digit
    to = digits.map((d, i) => 10 * (i + 1) + d);
  const R = reelsRun(el, [...el.querySelectorAll('.reel > i')], {
    at: o.at,
    end: spin + (digits.length - 1) * gap + 0.6,
    where: (i, t) => ((reelPos(to[i], spin + i * gap, t) % 10) + 10) % 10,
    move: p => `translateY(${((-p * 100) / 11).toFixed(3)}%)`, // the strip is 11 digits tall
  });
  if (RM) reelsAt(R, 1e9);
  return R;
}
// where a reel is (in digits) t seconds after it started, if it spins for d seconds to stop at digit position T
function reelPos(T, d, t) {
  if (t <= 0) return 0;
  if (t < d) {
    // eases off, but is still moving at REEL_V when it gets there, so it carries on past
    const u = t / d,
      a = Math.min(1, (REEL_V * d) / T);
    return T * ((1 - a) * (1 - Math.pow(1 - u, 3)) + a * u);
  }
  const v = Math.min(REEL_V, T / d) / REEL_W,
    tau = t - d;
  return T + v * Math.sin(REEL_W * tau) * Math.exp(-REEL_Z * tau);
}
