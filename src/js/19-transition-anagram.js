'use strict';

/* ---- Anagram, between Home and Levels. Both names have six letters, so the name is what changes, and the dot on the i
   of Rewire is the robot's eye.
   To Levels: the letters shuffle into Levels (the last e hops over the others) and Levels opens out of the name. The i
   carries its dot to where the l goes, then shoots up into the l and flicks the dot off. The dot unfolds into the robot
   as it falls, and it lands on its stop.
   To Home: the robot springs off its stop as the letters shuffle back, the l going to where the i goes. The robot curls
   up into its eye at the top of its jump and drops onto the l, which squashes down under it into the i. Rewire, with its
   dot, and Home opens out of the name. ---- */
const lettersOf = n => {
  const P = propsOf(n).props;
  return Ldefs(n).map(k => P[k].g);
};
// in this type the i and the l are the same plain stem, the l just taller. How tall each is, as a part of the size,
// measured once off the glyphs: so an l squashed down is exactly an i without its dot
let stemK = null;
function stems() {
  if (stemK) return stemK;
  font(200, { st: BIG });
  const c = document.createElement('canvas');
  c.width = 140;
  c.height = 300;
  const g = c.getContext('2d');
  g.font = ctx.font;
  if (HAS_FS) g.fontStretch = ctx.fontStretch;
  g.fillText('i', 20, 260);
  const d = g.getImageData(0, 0, 140, 300).data,
    ink = y => {
      for (let x = 0; x < 140; x++) if (d[(y * 140 + x) * 4 + 3] > 127) return true;
      return false;
    };
  let y = 259;
  while (y > 0 && ink(y)) y--;
  return (stemK = { i: (259 - y) / 200, l: g.measureText('l').actualBoundingBoxAscent / 200 });
}
// the eye that dots the i of a title letter g (page units): where it is, how big
function eyeOf(g) {
  const D = g.ch === 'i' ? iDot(g.size, g.st) : null;
  return D && { x: g.left + D.cx, y: g.base + D.cy, R: D.r * 1.3 };
}
// an eye: its dark rim, the white, and the pupil looking along lk. k = 0 draws it the way the title does, k = 1 the way
// the robot draws its own (a touch smaller pupil), so one turns into the other
function eyeDraw(x, y, rim, rw, lk, k, rot) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (rim > rw + 0.05) circ(0, 0, rim, SP.ink);
  circ(0, 0, rw, SP.white);
  const px = lk[0] * rw * lerp(0.351, 0.36, k),
    py = lk[1] * rw * lerp(0.297, 0.3, k);
  circ(px, py, rw * lerp(0.514, 0.5, k), SP.ink);
  circ(px, py, rw * lerp(0.149, 0.14, k), SP.white);
  ctx.restore();
}
// (x, y) made one long, and a direction eased from a to b (kept one long)
const unit = (x, y) => {
  const d = Math.hypot(x, y) || 1;
  return [x / d, y / d];
};
const lerpDir = (a, b, k) => unit(lerp(a[0], b[0], k), lerp(a[1], b[1], k));
// a throw under gravity from p0 at t0 to p1 at t1, topping out h above the higher end: [x, y, vy] at time t
function throwAt(p0, p1, t0, t1, h) {
  const top = Math.min(p0[1], p1[1]) - h,
    T = t1 - t0,
    a = Math.sqrt(2 * (p0[1] - top)),
    b = Math.sqrt(2 * (p1[1] - top)),
    g = ((a + b) / T) ** 2,
    v0 = a * Math.sqrt(g);
  return t => {
    const u = clamp(t - t0, 0, T);
    return [lerp(p0[0], p1[0], u / T), p0[1] - v0 * u + 0.5 * g * u * u, -v0 + g * u];
  };
}
// how long a throw from p0 to p1 (topping out h above the higher end) has to take, at least T, so that the robot never
// covers more than a ninth of the screen's short side in a frame. Any faster and the eye can't follow it: on a tall
// phone, from a stop low on the map, it would seem to jump
function throwT(p0, p1, h, T) {
  const top = Math.min(p0[1], p1[1]) - h,
    a = Math.sqrt(2 * (p0[1] - top)),
    b = Math.sqrt(2 * (p1[1] - top)),
    vmax = ((Math.min(W, H) / 9) * 60) / K;
  return Math.max(T, Math.hypot(p1[0] - p0[0], Math.max(a, b) * (a + b)) / vmax);
}
// the robot curled up behind its eye is this much of the eye's size: too small to show round it
const CURL = 1.2;
const eyeOff = S => [S * 0.04, -S * 0.06]; // where the eye sits on the body, upright
// Home and Levels, either way
const ANAGRAM = {
  name: 'anagram',
  kickAt: null,
  // coming home, the title's robot is stood still while this plays; it runs again once the page is live
  events: [
    [
      0,
      () => {
        if (pageOf(TR.B.n) === 0 && HM.stop < 0) HM.away = clock;
      },
    ],
  ],
  // the letters are drawn by this all the way, and so is the robot on the Levels stop while it is in the air
  hideA: (t, s) => (s ? (s.toLv ? s.tA : [...s.tA, 'bot']) : []),
  hideB: (t, s) => (s && t < s.dur - 0.02 ? (s.toLv ? [...s.tB, 'bot'] : s.tB) : []),
  // the gold stop gives under the robot as it pushes off, or as it lands
  paramsA: (t, s) => (s && !s.toLv && s.bot ? { heroSq: 0.12 * E.wobble(t - s.bot.t0 + 0.03, 8, 26) } : null),
  paramsB: (t, s) =>
    s && s.toLv && s.bot ? { heroSq: 0.2 * E.wobble(t - s.bot.t1, 7, 26) * taper(t, s.dur, 0.2) } : null,
  setup(A, B) {
    const toLv = pageOf(A.n) === 0,
      LA = lettersOf(A.n),
      LB = lettersOf(B.n),
      K2 = stems(),
      src = LB.map(() => -1),
      used = LA.map(() => false),
      take = (j, i) => {
        src[j] = i;
        used[i] = true;
      };
    // the i and the l are the same stem, so they pair up first
    const sA = LA.findIndex(g => g.ch === (toLv ? 'i' : 'l')),
      sB = LB.findIndex(g => g.ch === (toLv ? 'l' : 'i'));
    if (sA >= 0 && sB >= 0) take(sB, sA);
    // then each letter both names have, with the nearest one of it
    LB.forEach((b, j) => {
      if (src[j] >= 0) return;
      let best = -1,
        bd = 1e9;
      LA.forEach((a, i) => {
        if (!used[i] && a.ch === b.ch && Math.abs(a.x - b.x) < bd) {
          bd = Math.abs(a.x - b.x);
          best = i;
        }
      });
      if (best >= 0) take(j, best);
    });
    // and the rest in order, left to right: these turn over into their new letter on the way
    LB.forEach((b, j) => {
      if (src[j] >= 0) return;
      const i = used.indexOf(false);
      if (i >= 0) take(j, i);
    });
    const js = LB.map((_, j) => j).filter(j => src[j] >= 0),
      dx = j => LB[j].x - LA[src[j]].x,
      wid = LA.reduce((m, g) => m + g.w, 0) / LA.length,
      far = js.filter(j => j !== sB).sort((p, q) => Math.abs(dx(q)) - Math.abs(dx(p)))[0],
      over = far !== undefined && Math.abs(dx(far)) > 1.4 * wid ? far : -1,
      // the one going furthest hops over the others first, then the rest go left to right, the stem among them
      rest = js.filter(j => j !== over).sort((p, q) => LA[src[p]].x - LA[src[q]].x),
      T0 = toLv ? 0.1 : 0.06,
      gap = 0.02;
    const L = js.map(j => {
      const a = LA[src[j]],
        b = LB[j],
        big = j === over,
        ts = big ? T0 : T0 + 0.05 + gap * rest.indexOf(j);
      return {
        a,
        b,
        j,
        ts,
        te: ts + (big ? 0.36 : toLv ? 0.28 : 0.27),
        // the stem slides along the line, carrying its dot, so the one hopping over has it clear
        hop: big
          ? clamp(
              Math.min(a.base, b.base) - 0.62 * Math.max(a.size, b.size) + H / K / 2 - 24,
              0.5 * Math.max(a.size, b.size),
              Math.max(a.size, b.size)
            )
          : j === sB
            ? 0
            : 0.24 * Math.max(a.size, b.size),
        flip: j !== sB && a.ch !== b.ch,
        stem: j === sB,
        over: big,
        pitch: 0.9 + 0.07 * (big ? 0 : 1 + rest.indexOf(j)),
      };
    });
    const q = L.find(l => l.stem),
      st = levelBot(levelGeo()),
      Hd = H / K,
      // the dark things between the name and the stop: the name, and on a tall screen the level card under it (as
      // 10-page-levels.js places it). The robot only shows as a robot below them; over them it is just its eye
      clearY = Math.max(q ? q.b.base : 0, PORT ? -150 : -1e9),
      // the tops of the tallest letters, in either name
      capY = Math.min(...[...LA, ...LB].map(g => g.base - g.size * 0.74)),
      s = { toLv, L, K2, st, tA: Ldefs(A.n), tB: Ldefs(B.n), dur: 99 }; // its real length is worked out below
    // the robot. Its eye is the dot of the i: where it sits over the top of the stem, as parts of the letter's size
    const gi = q ? (toLv ? q.a : q.b) : null,
      eye = gi && eyeOf(gi);
    let bot = null;
    if (eye) {
      s.eR = { x: (eye.x - gi.x) / gi.size, y: (eye.y - gi.base) / gi.size + K2.i, R: eye.R / gi.size };
      const stopC = [st.x, st.yb - st.S * (BOT_LEG + 0.5)];
      if (toLv) {
        // it is flung off as the stem shoots up past where it was, and comes down on its stop
        let t0 = q.te + 0.05;
        while (t0 < q.te + 0.2 && anaStem(q, t0, s) < K2.i) t0 += 0.002;
        const E0 = anaEyeAt(q, t0, s),
          S0 = E0.R * CURL,
          o = eyeOff(S0),
          p0 = [E0.x - o[0], E0.y - o[1]],
          hT = Math.min(90, E0.y + Hd / 2 - 70),
          t1 = t0 + throwT(p0, stopC, hT, 0.45);
        const fly = throwAt(p0, stopC, t0, t1, hT);
        // it stays a dot until it has dropped past the name, then opens out into the robot
        let uT = 0.3;
        while (uT < 0.75 && fly(lerp(t0, t1, uT))[1] < clearY + st.S * 0.2) uT += 0.01;
        // and it drops behind the letters as it comes down past them (it is clear of them as it goes behind)
        let tB = t0;
        while (tB < t1 && (fly(tB)[2] < 0 || fly(tB)[1] < capY - E0.R * 1.3)) tB += 0.004;
        bot = { t0, t1, S0, R: E0.R, fly, uT, tB, look: unit(st.x - E0.x, stopC[1] - E0.y) };
      } else {
        // it lands on top of the l, once the l is in the i's place
        const t0 = 0.27,
          // the throw starts from wherever the crouch left its middle
          m = botMetrics(st.S, { crouch: 0.7, sx: 1.12, sy: 0.84, lift: 0 }),
          p0 = [st.x, st.yb + m.cy],
          eyeAt = t1 => {
            const E1 = anaEyeAt(q, t1, Object.assign({}, s, { bot: { t1: 9 } })),
              o = eyeOff(E1.R * CURL);
            return { E1, p1: [E1.x - o[0], E1.y - o[1]] };
          },
          tE = Math.max(0.64, q.te + 0.12),
          t1 = t0 + throwT(p0, eyeAt(tE).p1, 55, tE - t0);
        // a longer jump (a tall screen) has the letters shuffle that much later, still under it as it goes
        for (const l of L) {
          l.ts += t1 - tE;
          l.te += t1 - tE;
        }
        const { E1, p1 } = eyeAt(t1),
          S0 = E1.R * CURL,
          fly = throwAt(p0, p1, t0, t1, 55);
        // it is curled up into its eye by the time it rises past the name, and goes up behind the letters until it is
        // clear above them
        let uT = 0.2,
          tB = t0;
        while (uT < 0.7 && fly(lerp(t0, t1, uT))[1] > clearY + st.S * 0.3) uT += 0.01;
        while (tB < t1 && fly(tB)[1] > capY - E1.R * 1.3) tB += 0.004;
        bot = { t0, t1, S0, R: E1.R, p1, fly, uT, tB, G: homeGeo() };
      }
    }
    s.bot = bot;
    const last = Math.max(...L.map(l => l.te));
    // the next page opens out of the name: while the letters go (to Levels), or once the eye is in (to Home)
    const b0 = toLv ? 0.16 : bot ? bot.t1 + 0.02 : last - 0.1,
      b1 = b0 + (toLv ? 0.66 : 0.44),
      mid = g => g.base - g.size * 0.36;
    s.b0 = b0;
    s.b1 = b1;
    s.yc = toS(0, (mid(LA[0]) + mid(LB[0])) / 2)[1];
    s.dur = toLv ? (bot ? bot.t1 + 0.4 : last + 0.3) : Math.max(b1 + 0.12, last + 0.25);
    const cues = [[b0, 'whoosh', { d: b1 - b0, at: 0.4, v: 0.3 }]];
    L.forEach(l => cues.push([l.te, 'tick', { p: l.pitch, v: 0.35 }]));
    if (bot && toLv) cues.push([bot.t0 - 0.03, 'boing', { p: 1.6, v: 0.45 }], [bot.t1, 'thud', { v: 0.7 }]);
    if (bot && !toLv)
      cues.push([0, 'stretch', { d: bot.t0 }], [bot.t0, 'boing', { p: 1.2, v: 0.45 }], [bot.t1, 'pop', { p: 1.4 }]);
    s.cues = cues;
    return s;
  },
  draw(t, A, B, s) {
    // a knock as the robot lands on its stop: one sharp dip, then it eases back up (a wobble after it would move the
    // whole screen a pixel or two each way for a while, which reads as jitter)
    const kx = s.toLv && s.bot ? (t - s.bot.t1) / 0.035 : 0;
    frame(0, kx > 0 ? 6 * kx * Math.exp(1 - kx) * taper(t, s.dur, 0.25) : 0);
    if (t >= s.dur - 0.02) {
      fillAll(B.bg);
      full(B.buf);
      return;
    }
    // the next page opens out of the name, its edges reaching the top and the bottom of the screen together. Once it is
    // all open the old page is gone, and the knock shows the new page's colour past its edge
    const e = E.io(seg(t, s.b0, s.b1));
    fillAll(e < 1 ? A.bg : B.bg);
    if (e < 1) full(A.buf);
    if (e > 0) {
      const top = s.yc - (s.yc + 40) * e,
        bot = s.yc + (H + 40 - s.yc) * e;
      css();
      ctx.save();
      ctx.beginPath();
      ctx.rect(-40, top, W + 80, bot - top);
      ctx.clip();
      ctx.drawImage(B.buf, 0, 0, W, H);
      ctx.restore();
    }
    // the robot goes behind the letters while it passes them
    const robot = s.bot && (s.toLv ? anaOut : anaIn),
      back = robot && (s.toLv ? t >= s.bot.tB : t < s.bot.tB);
    if (back) robot(t, s);
    // the letters ride the knock as one picture, or they would jump a pixel at a time as all else glides
    const fy = FY;
    slid(fy, dy => {
      FY = dy;
      for (const q of s.L) anaLetter(q, t, s);
    });
    FY = fy;
    if (robot && !back) robot(t, s);
  },
};
// how tall the stem is, as a part of its size. To Levels: it lands in the l's place, gives, shoots up past an l and
// settles. To Home: an l until the eye drops on it, then it squashes down under it into an i
function anaStem(q, t, s) {
  const K2 = s.K2;
  if (s.toLv) {
    const dip = E.io(seg(t, q.te - 0.03, q.te + 0.05)),
      snap = E.o4(seg(t, q.te + 0.05, q.te + 0.13)),
      back = E.io(seg(t, q.te + 0.13, q.te + 0.32));
    return lerp(lerp(K2.i * (1 - 0.18 * dip), K2.l * 1.28, snap), K2.l, back);
  }
  if (!s.bot) return lerp(K2.l, K2.i, E.io(seg(t, q.ts, q.te)));
  return lerp(K2.l, K2.i, E.backOut(seg(t, s.bot.t1, s.bot.t1 + 0.24), 2.6));
}
// one letter part way: a hop from its place in the old name to its place in the new one. It crouches before it goes,
// turns over into its new letter at the top if it changes, and squashes as it lands
function anaAt(q, t, s) {
  const { a, b } = q,
    u = seg(t, q.ts, q.te),
    v = sm(u),
    dip = Math.sin(Math.PI * seg(t, q.ts - 0.1, q.ts + 0.04)),
    land = q.stem && s.toLv ? 0 : E.wobble(t - q.te, 8, 24) * taper(t, s.dur, 0.2),
    turn = q.flip ? Math.cos(Math.PI * v) : 1;
  return {
    x: lerp(a.x, b.x, u),
    y: lerp(a.base, b.base, u) - q.hop * 4 * u * (1 - u),
    size: lerp(a.size, b.size, v),
    sx: (1 + 0.06 * dip + 0.1 * land) * Math.abs(turn),
    sy: 1 - 0.1 * dip - 0.15 * land,
    rot: q.flip || q.stem ? 0 : (q.over ? 0.22 : 0.08) * (Math.sign(b.x - a.x) || 1) * Math.sin(Math.PI * u),
    ch: q.stem ? 'l' : q.flip && v >= 0.5 ? b.ch : a.ch,
  };
}
function anaLetter(q, t, s) {
  const p = anaAt(q, t, s);
  if (p.sx < 0.02) return;
  // the stem is an l, squashed down to the height it is now
  const sy = q.stem ? (p.sy * anaStem(q, t, s)) / s.K2.l : p.sy;
  setM(DF());
  font(p.size, { st: q.b.st });
  ctx.fillStyle = q.b.col;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const w = measure(p.ch, p.size, q.b.st);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, sy);
  ctx.fillText(p.ch, -w / 2, 0);
  ctx.restore();
}
// the eye sitting on top of the stem, as the dot of the i
function anaEyeAt(q, t, s) {
  const p = anaAt(q, t, s),
    h = p.sy * anaStem(q, t, s) * p.size;
  return { x: p.x + s.eR.x * p.size, y: p.y - h + s.eR.y * p.size, R: s.eR.R * p.size };
}
// the robot in the air: its body grown to k of its size out from behind its eye (k = 0 is just the eye)
function anaBot(cx, cy, S, pose, k, R, lk) {
  const m = botMetrics(S, pose);
  drawBot(cx, cy - m.cy, S, pose);
  if (k < 1) {
    const er = S * 0.23 * pose.open,
      ep = botEye(cx, cy - m.cy, S, pose);
    eyeDraw(ep[0], ep[1], lerp(R, er, k), lerp(R * 0.74, er, k), lk, k, pose.rot);
  }
}
// to Levels: the eye rides the i across, is flung off as the stem shoots up, and unfolds into the robot on its way
// down to its stop
function anaOut(t, s) {
  const b = s.bot,
    st = s.st,
    q = s.L.find(l => l.stem),
    // it glances down at where it is going before it goes
    lk0 = (follows.iEye && follows.iEye.v) || [0, 1],
    lk = lerpDir(lk0, b.look, E.io(seg(t, 0, 0.16)));
  setM(DF());
  if (t < b.t0) {
    const e = anaEyeAt(q, t, s);
    eyeDraw(e.x, e.y, e.R, e.R * 0.74, lk, 0, 0);
    return;
  }
  const P = levelBotPose(st);
  if (t < b.t1) {
    const u = seg(t, b.t0, b.t1),
      [cx, cy, vy] = b.fly(t),
      k = sm(seg(u, Math.min(b.uT - 0.08, 0.7), Math.min(b.uT + 0.3, 0.95))),
      lg = E.io(seg(u, b.uT, 0.92)), // legs and antenna out, reaching for the stop
      sp = Math.sin(Math.PI * u),
      S = lerp(b.S0, st.S, k),
      pose = Object.assign({}, P, {
        legs: lg,
        antL: lg,
        tuck: 1 - lg,
        crouch: 0,
        lift: 0,
        rot: 0.2 * Math.sign(st.x - q.b.x) * sp,
        sx: 1 - 0.06 * sp * sat(Math.abs(vy) / 1800),
        sy: 1 + 0.1 * sp * sat(Math.abs(vy) / 1800),
        look: lk,
        open: 1.1,
        blink: 1,
        squint: 0,
        shadow: false,
        dust: 0,
        feet: [
          [0, 0],
          [0, 0],
        ],
      });
    anaBot(cx, cy, S, pose, k, b.R, lk);
    return;
  }
  // down on its stop: a squash, and it stands up into the robot that waits there
  const lt = t - b.t1,
    Ld = landing(lt, 1),
    land = Object.assign({}, P, {
      lift: 0,
      rot: 0,
      sx: 1 + (Ld ? 0.2 * Ld.sq : 0),
      sy: 1 - (Ld ? 0.26 * Ld.sq : 0),
      crouch: Ld ? 0.6 * Ld.cr : 0,
      look: lk,
      open: 1.1,
      blink: 1,
      dust: lt < 0.4 ? lt / 0.4 : 0,
      feet: [
        [0, 0],
        [0, 0],
      ],
    });
  drawBot(st.x, st.yb, st.S, poseMix(land, P, E.io(seg(lt, 0.1, 0.38))));
}
// to Home: the robot crouches, springs off its stop, curls up into its eye at the top and drops onto the l
function anaIn(t, s) {
  const b = s.bot,
    st = s.st,
    q = s.L.find(l => l.stem),
    P = levelBotPose(st),
    E1 = [b.p1[0] + eyeOff(b.S0)[0], b.p1[1] + eyeOff(b.S0)[1]],
    // it looks at where it will land, then at the robot on the title once it is in
    lkI = (x, y) => unit(E1[0] - x, E1[1] + 2 * b.R - y),
    crouch = { crouch: 0.7, sx: 1.12, sy: 0.84, lift: 0, rot: 0 };
  setM(DF());
  if (t < b.t0) {
    const k = E.io(seg(t, 0, b.t0 * 0.92));
    drawBot(
      st.x,
      st.yb,
      st.S,
      poseMix(
        P,
        Object.assign({}, crouch, {
          look: lkI(st.x, st.yb - st.S),
          open: 1.15,
          feet: [
            [0, 0],
            [0, 0],
          ],
        }),
        k
      )
    );
    return;
  }
  if (t < b.t1) {
    const u = seg(t, b.t0, b.t1),
      [cx, cy, vy] = b.fly(t),
      k = 1 - sm(seg(u, Math.max(0.04, b.uT - 0.22), Math.max(0.36, b.uT + 0.1))), // it shrinks in behind its eye
      lg = 1 - E.io(seg(u, Math.max(0.02, b.uT - 0.3), Math.max(0.3, b.uT))), // legs and antenna fold away
      un = E.o4(seg(u, 0, 0.14)), // the crouch springs straight
      sp = Math.sin(Math.PI * u),
      S = lerp(b.S0, st.S, k),
      lk = lkI(cx, cy),
      pose = Object.assign({}, P, {
        legs: lg,
        antL: lg,
        tuck: 1 - lg,
        crouch: 0.7 * (1 - un),
        lift: 0,
        rot: 0.18 * Math.sign(E1[0] - st.x) * sp,
        sx: lerp(1.12, 1 - 0.08 * sat(-vy / 1800) * sp, un),
        sy: lerp(0.84, 1 + 0.14 * sat(-vy / 1800) * sp, un),
        look: lk,
        open: 1.15,
        blink: 1,
        squint: 0,
        shadow: false,
        dust: 0,
        feet: [
          [0, 0],
          [0, 0],
        ],
      });
    anaBot(cx, cy, S, pose, k, b.R, lk);
    return;
  }
  // in: the dot of the i, riding the stem down as it squashes
  const G = b.G,
    e = anaEyeAt(q, t, s),
    lk = lerpDir(lkI(b.p1[0], b.p1[1]), unit(G.hx - e.x, G.hy + G.ey - e.y), E.io(seg(t, b.t1 + 0.08, s.dur - 0.05)));
  eyeDraw(e.x, e.y, e.R, e.R * 0.74, lk, 0, 0);
}
