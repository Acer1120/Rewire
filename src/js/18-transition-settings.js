'use strict';

/* ---- Into Settings and back out. Settings is a black header with the title, over six full-width bands: five
   settings, and Start over, whose empty band is the header's own black. Each page has its own way in, made of what
   that page is made of, and its own way back out:
     Home    the robot jumps up to the menu button and catches its top bar by its antenna. Its weight swings back and
             the bars slide out across the screen like drawers, the rest following, and grow into the header and the
             bands; it lets go and sails off the left, and the Speed band's own little runner pops up into its band.
             Back out, it swings in from the left and catches the header's corner, its swing carries the drawers home
             into the menu button, and it lets go and drops onto its spot.
     Mind    the wires come out of the chip and snap tight across the screen, then swell into the bands, each lit up
             to its own level; the Hints band opens out of a line after them. Back out, the bands thin back into
             wires that go slack and plug back into the chip, and the Hints band shuts to a line.
     Test    a gap opens in the floor under the robot. It hangs there a moment and drops, the camera falls with it
             through the floor, and it lands on the Speed band as the little robot that runs there.
             Back out, it jumps back up through the floor and lands on its spot on the course.
     Levels  the page flips over in slats, like a departure board, with Settings on their backs: from the bottom
             up, so the map's robot has gone over before the Speed band's runner comes round. Back out, the board flips
             over again, from the top down.
   Each starts from the old page exactly as it is and ends on the new page exactly at rest. ---- */

const SET_PARTS = [...SET_K.map((_, i) => 'band' + i), 'close']; // the parts these draw themselves while they play
const setLayer = document.createElement('canvas'); // a clear layer, for parts faded as one picture
// the page's own matrix, moved across by ox and down by oy page units
const setM0 = (oy, ox) => {
  const M = DF();
  M[4] += (ox || 0) * K * DPR;
  M[5] += (oy || 0) * K * DPR;
  return M;
};
// some of a page's parts, drawn as they are on it, at strength a (overlapping parts fade as one picture)
function setFade(n, names, a) {
  drawFaded(
    a,
    () => {
      for (const k of names) drawProp(n, k);
    },
    setLayer
  );
}
// what fn draws, moved dy CSS pixels down as one picture: fn draws it a whole number of pixels down (the dy it is
// passed) and the picture slides the rest of the way. Words drawn on their own snap to whole pixels, so in a slow settle
// they would jump a pixel at a time while all else glides
function slid(dy, fn) {
  const px = dy * DPR,
    whole = Math.round(px);
  if (Math.abs(px - whole) < 0.01) return fn(whole / DPR);
  if (setLayer.width !== cv.width || setLayer.height !== cv.height) {
    setLayer.width = cv.width;
    setLayer.height = cv.height;
  }
  const saved = ctx;
  ctx = setLayer.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, setLayer.width, setLayer.height);
  try {
    fn(whole / DPR);
  } finally {
    ctx = saved;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(setLayer, 0, px - whole);
}
// the settings page's parts and when each is in: L = [header, band0, band1, ...]. Once a band is in, its
// words (and the Speed band's runner, and the sound's level) rise into it; once the header is in, the title rises a
// letter at a time and the close mark pops in. n: the settings page. rest: it is all there from the start (a way back
// out, or the drawers, which carry the page at rest)
function setTimes(s, n, rest) {
  s.G = setGeo();
  s.IG = iconGeo();
  s.titleL = Ldefs(n);
  if (rest) {
    s.L = Array(SET_NB + 1).fill(-9);
    s.titleAt = -9;
    return s;
  }
  s.titleAt = s.titleAt === undefined ? s.L[0] + 0.02 : s.titleAt;
  const riseEnd = s.titleAt + SET_STAG * (s.titleL.length - 1) + SET_RISE;
  s.dur = Math.max(...s.L.slice(1).map(L => L + 0.5), riseEnd + 0.04, s.L[0] + 0.5);
  s.kickAt = s.dur - 0.14;
  s.cues = [...(s.cues || []), [s.L[0] + 0.24, 'pop', { p: 1.1, v: 0.4 }]];
  return s;
}
const SET_STAG = 0.035, // the title's letters rise this far apart
  SET_RISE = 0.46; // and each takes this long
const setHideB = (t, s) => (s && t < s.dur - 1e-4 ? [...SET_PARTS, ...s.titleL] : []);
// how far band i's words have risen
const setWords = (t, s, i) => E.o4(seg(t, s.L[i + 1] + 0.04, s.L[i + 1] + 0.46));
// the header and the bands, moved by (ox, oy). Bands that are not in yet are left out, unless s.bare (they are
// there, empty, from the start). s.wide and s.tall carry the colours on past the page's sides and above its top, for
// a page that is moving. The Speed band's runner rises in with its word, unless s.ownBot (the way in brings its own)
function setBody(t, s, oy, ox) {
  const G = s.G,
    wx = s.wide || 0;
  setM(setM0(oy, ox));
  {
    const r = G.rects[0],
      up = s.tall || 0;
    ctx.fillStyle = SP.ink;
    ctx.fillRect(r[0] - wx, r[1] - up, r[2] - r[0] + 2 * wx, r[3] - r[1] + up);
  }
  for (let i = 0; i < SET_NB; i++) {
    if (t < s.L[i + 1] && !s.bare) continue;
    const r = G.rects[i + 1],
      v = setVal(i);
    if (wx) {
      ctx.fillStyle = v > 0 ? SET_C[i] : trackOf(i);
      ctx.fillRect(r[0] - wx, r[1], wx, r[3] - r[1]);
      ctx.fillStyle = v >= 1 ? SET_C[i] : trackOf(i);
      ctx.fillRect(r[2], r[1], wx, r[3] - r[1]);
    }
    drawBand(G, i, 1, setWords(t, s, i), true);
  }
  if (!s.ownBot) setRunner(s, setWords(t, s, 0), oy, ox);
}
// the Speed band's runner, risen k of the way into its band (k = 1: where it runs)
function setRunner(s, k, oy, ox) {
  if (k <= 0) return;
  const G = s.G,
    r = G.rects[1],
    b = speedBot(G);
  setM(setM0(oy, ox));
  ctx.save();
  ctx.beginPath();
  ctx.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
  ctx.clip();
  drawBot(b.x, b.y + (1 - k) * G.bh * 0.8, b.S, b.pose);
  ctx.restore();
}
// the title, a letter at a time, each clipped to its own line, and the close mark (n: the settings page)
function setTop(t, s, n, oy, ox) {
  const M = setM0(oy, ox);
  riseLetters(n, s.titleL, t, s.titleAt, SET_STAG, SET_RISE, M);
  const k = E.backOut(seg(t, s.L[0] + 0.18, s.L[0] + 0.48), 1.8);
  setM(M);
  if (k > 0) drawClose(s.IG.x, s.IG.y, k * (1 + hov.set * 0.1), SP.white);
}
// on the way out: the title sinks out of sight a letter at a time (the way it rose in) and the close mark shrinks away
function setSink(t, s, n, oy, ox) {
  const M = setM0(oy, ox);
  s.titleL.forEach((k, j) => {
    const u = 1 - E.io(seg(t, 0.015 * j, 0.015 * j + 0.2));
    if (u > 0) clipLetter(n, k, M, 1 - u);
  });
  setM(M);
  drawClose(s.IG.x, s.IG.y, 1 - E.io(seg(t, 0, 0.2)), SP.white);
}
const SET_BASE = { needA: false, needB: false, hideB: setHideB };

/* ---- Home: the drawers
   The title's menu button is four bars, and Settings is a header over six bands: seven rows. Each row slides out of
   the menu button like a drawer: the header out of its top bar, the first three bands out of the other three, and the
   last three out from behind the bottom one. drawerRect gives a row's box part of the way out, and the robot hangs by
   its antenna from the header's bottom corner, swinging as it goes (hangSwing). */
const HOME_REST = { dizzy: false, x: 0, duck: 0, flail: false, glow: 0, dust: 0, skid: false, tuck: 0 };
const DRAW_LAG = 0.032, // each drawer follows the one over it this far behind
  DRAW_T = 0.56, // and takes this long to come all the way out (or go all the way back)
  HANG = { lift: 0, crouch: 0.12, tuck: 0.3, sx: 0.96, sy: 1.05, squint: 0, shadow: false }; // hanging by its antenna
// what every way between the title and Settings shares: the robot (its size S, where it stands hx, GY), the drawers'
// boxes in the menu button (src) and on Settings (setTimes gives s.G), and the hang: D, from the antenna's ball to
// the middle of the body, and how far the feet are under that middle. n: the settings page
function drawerGeo(n) {
  const IG = iconGeo(),
    g = homeGeo(),
    Lay = homeLay(),
    S = g.hs,
    // the menu button may be swollen a little under the pointer: the drawers start the size it is
    hk = 1 + hov.set * 0.1,
    big = r => [
      IG.x + (r[0] - IG.x) * hk,
      IG.y + (r[1] - IG.y) * hk,
      IG.x + (r[2] - IG.x) * hk,
      IG.y + (r[3] - IG.y) * hk,
    ],
    s = setTimes({ S, hx: g.hx, GY: Lay.GY, hv: H / 2 / K, IG, ownBot: true }, n, true);
  s.src = [0, 1, 2, 3, 4, 5, 6].map(k => {
    const r = big(barRect(IG, Math.min(k, 3)));
    if (k < 4) return r;
    const m = (r[1] + r[3]) / 2;
    return [r[0] + 4, m, r[2] - 4, m];
  });
  s.rad = IG.bh * hk * 0.5;
  s.br = S * 0.085; // the antenna's ball
  s.D = (S * HANG.sy) / 2 + S * 0.3;
  s.under = S * BOT_LEG * (1 - 0.82 * HANG.crouch) + (S * HANG.sy) / 2;
  return s;
}
// row k's box (x0, y0, x1, y1, in page units) e of the way out of the menu button: its far end leads, and it grows
// into its row as it goes, so a thin bar becomes a band
function drawerRect(s, k, e) {
  const a = s.src[k],
    b = s.G.rects[k],
    ex = e * e * e * (e * (6 * e - 15) + 10),
    ey = E.io(sat(e * 1.08)),
    er = E.o4(e);
  return [lerp(a[0], b[0], ex), lerp(a[1], b[1], ey), lerp(a[2], b[2], er), lerp(a[3], b[3], ey)];
}
// how far row k is out at time t, for a pull that starts at t0 (back: they all go home, in the same order)
const drawerE = (t, t0, k, back) => {
  const u = seg(t, t0 + k * DRAW_LAG, t0 + k * DRAW_LAG + DRAW_T);
  return back ? 1 - u : u;
};
// the seven drawers, e[k] of the way out (null: not drawn), then the words in the bands that have landed, w[i] of the
// way risen. dy: how far the header is pushed down (its bar gives under the robot's weight)
function drawersDraw(s, e, w, dy) {
  setM(DF());
  for (let k = SET_NB; k >= 0; k--) {
    if (e[k] === null) continue;
    const r = drawerRect(s, k, e[k]),
      wd = r[2] - r[0],
      h = r[3] - r[1],
      y0 = r[1] + (k ? 0 : dy || 0);
    if (h < 0.3 || wd < 0.3) continue;
    if (e[k] >= 1) {
      if (k === 0) {
        ctx.fillStyle = SP.ink;
        ctx.fillRect(r[0], y0, wd, h);
      } else drawBand(s.G, k - 1, 1, 0, true);
      continue;
    }
    // on the way: the bar's black takes on the band's colours, its level filled in from the left like the band's
    const c = k === 0 ? 0 : sm(sat(e[k] / 0.45)),
      rad = Math.min(s.rad * (1 - sat(e[k] * 5)), h / 2),
      i = k - 1;
    ctx.save();
    rr(r[0] + wd / 2, y0 + h / 2, wd, h, rad);
    ctx.clip();
    ctx.fillStyle = k === 0 ? SP.ink : mixH(SP.ink, trackOf(i), c);
    ctx.fillRect(r[0], y0, wd, h);
    if (k > 0) {
      ctx.fillStyle = mixH(SP.ink, SET_C[i], c);
      ctx.fillRect(r[0], y0, wd * setVal(i), h);
    }
    ctx.restore();
  }
  for (let i = 0; i < SET_NB; i++)
    if (e[i + 1] !== null && e[i + 1] >= 1 && w[i] > 0) drawBand(s.G, i, 1, w[i], true, true);
}
// the robot hanging by its antenna from a point that moves (hook(t), the ball's middle): how far it has swung (th,
// in radians, the way the body turns: positive leans its body left of the hook) and how fast, from t0 to t1, starting
// at th0 and w0. A swing has memory, so it is worked out once here, a step at a time, and looked up after
function hangSwing(hook, D, t0, t1, th0, w0) {
  const dt = 1 / 480,
    g = 5600,
    h = 1 / 240,
    out = [];
  let th = th0,
    w = w0;
  for (let t = t0; t <= t1 + dt; t += dt) {
    out.push([th, w]);
    const p0 = hook(t - h),
      p1 = hook(t),
      p2 = hook(t + h),
      ax = (p0[0] - 2 * p1[0] + p2[0]) / (h * h),
      ay = (p0[1] - 2 * p1[1] + p2[1]) / (h * h);
    // (it is a stiff little robot: the pull swings it a good deal less than it would a weight on a string)
    w += ((-(g + 0.2 * ay) * Math.sin(th) + 0.2 * ax * Math.cos(th)) / D - 3 * w) * dt;
    th += w * dt;
  }
  return t => {
    const f = clamp((t - t0) / dt, 0, out.length - 1.001),
      i = Math.floor(f),
      a = out[i],
      b = out[i + 1];
    return [lerp(a[0], b[0], f - i), lerp(a[1], b[1], f - i)];
  };
}
// the robot hanging from hook point p, swung th: where its feet go (its body turns about its middle)
function hangAt(s, p, th) {
  const cx = p[0] - s.D * Math.sin(th),
    cy = p[1] + s.D * Math.cos(th);
  return [cx, cy + s.under];
}
// where the robot's antenna takes hold of row 0 (the header) e of the way out: just in from its left end, on its underside
function hookOf(s, e, inset) {
  const r = drawerRect(s, 0, e);
  return [r[0] + inset, r[3] + s.br * 0.8];
}
// the title robot drawn by its own page, its feet at (x, y), with the pose in params
function homeBotAt(n, x, y, s, params) {
  drawProp(n, 'hero', { dx: x - s.hx, dy: y - s.GY }, { params });
}

const SET_HOME = Object.assign({}, SET_BASE, {
  name: 'set-home',
  // the run on the title stops while you are away; it sets off again from standing when you come back
  events: [
    [
      0,
      () => {
        if (pageOf(TR.A.n) === 0 && HM.stop < 0) HM.away = clock;
      },
    ],
  ],
  hideA: ['hero', 'cog'],
  setup(A, B) {
    const s = drawerGeo(B.n),
      tJ = 0.2, // it springs
      tC = 0.56, // its antenna takes hold of the top bar
      tP = tC + 0.06, // its weight swings back and the drawers come out
      inset = s.br * 0.9,
      p0 = hookOf(s, 0, inset),
      f0 = hangAt(s, p0, 0),
      // it lets go once the header is most of the way out, and flies on off the left of the screen
      tR = tP + DRAW_T * 0.72,
      // the top bar gives a little under the robot's weight as it takes hold
      dip = t => 6 * E.wobble(t - tC, 7, 20) * (1 - sat(drawerE(t, tP, 0) * 4)),
      hook = t => {
        const p = hookOf(s, drawerE(t, tP, 0), inset);
        return [p[0], p[1] + dip(t)];
      },
      // it arrives drifting a little right, so it swings on under the bar before its weight comes back
      vx = (0.14 * (f0[0] - s.hx)) / (tC - tJ),
      swing = hangSwing(hook, s.D, tC, tR, 0, -vx / s.D),
      land = [0, 1, 2, 3, 4, 5, 6].map(k => tP + k * DRAW_LAG + DRAW_T);
    Object.assign(s, { tJ, tC, tP, tR, inset, p0, f0, dip, hook, swing, land });
    // its flight once it lets go: from where it was, as fast as it was going, under gravity
    {
      const [th, w] = swing(tR),
        p = hook(tR),
        q = hook(tR + 0.004),
        v = [(q[0] - p[0]) / 0.004, (q[1] - p[1]) / 0.004];
      s.fly = {
        p: hangAt(s, p, th),
        v: [v[0] - s.D * Math.cos(th) * w, v[1] - s.D * Math.sin(th) * w],
        th,
        w,
      };
    }
    // the header's title rises as the header lands, the close mark pops into the empty button, and the Speed band's
    // own little runner pops up once the robot has gone
    s.titleAt = land[0] - 0.12;
    s.L[0] = land[3] - 0.5;
    s.tRun = land[1] + 0.12;
    s.dur = Math.max(land[SET_NB] + 0.38, s.titleAt + SET_STAG * (s.titleL.length - 1) + SET_RISE, s.tRun + 0.4);
    s.kickAt = null;
    s.cues = [
      [0.02, 'squeak', { p: 1.4, v: 0.22 }],
      [tJ, 'boing', { p: 1.15, v: 0.45 }],
      [tC, 'clunk', { p: 1.3, v: 0.5 }],
      [tP, 'whoosh', { d: DRAW_T + 0.2, at: 0.5, v: 0.45 }],
      ...land.map((t, k) => [t, 'clack', { v: 0.3 - 0.025 * k, p: 1 + 0.05 * k }]),
      [s.tRun, 'pop', { p: 1.3, v: 0.3 }],
    ];
    return s;
  },
  // the robot: where its feet are, and its pose (worked on by its own page)
  bot(t, s) {
    const sd = Math.sign(s.f0[0] - s.hx) || 1, // which way it jumps
      see = E.io(seg(t, 0.02, 0.14)), // it looks up at the button and takes it over from its page
      cr = E.io(seg(t, 0.05, s.tJ)) * (1 - E.o4(seg(t, s.tJ, s.tJ + 0.08))), // it gets ready, and springs
      st = Math.sin(Math.PI * seg(t, s.tJ, s.tJ + 0.18)), // stretched as it leaves the floor
      look = [lerp(0.15, 0.55 * sd, see), lerp(0, -0.95, see)];
    if (t < s.tC) {
      // on the floor, then the jump: up to the bar, slowing as it gets there, so it takes hold at the top of the jump
      const u = seg(t, s.tJ, s.tC),
        air = t >= s.tJ,
        x = lerp(s.hx, s.f0[0], u * (1.86 - 0.86 * u)),
        y = lerp(s.GY, s.f0[1], 1 - (1 - u) * (1 - u)),
        k = sm(u);
      const pose = Object.assign({}, HOME_REST, {
        lift: 0,
        crouch: lerp(0.05 + 0.55 * cr, HANG.crouch, k),
        sx: lerp(1 + 0.1 * cr - 0.07 * st, HANG.sx, k),
        sy: lerp(1 - 0.14 * cr + 0.16 * st, HANG.sy, k),
        rot: sd * (0.1 * cr + 0.16 * Math.sin(Math.PI * u)),
        tuck: lerp(0, HANG.tuck, k) + (air ? 0.25 * Math.sin(Math.PI * u) : 0),
        open: 1 + 0.2 * see,
        squint: 0,
        shadow: !air,
      });
      return { x, y, params: { hold: see, look, blink: 1, pose, ant: 0 } };
    }
    if (t < s.tR) {
      // hanging: it swings under the bar, and trails the header as it comes out
      const [th] = s.swing(t),
        f = hangAt(s, s.hook(t), th),
        Ld = landing(t - s.tC, 0.7);
      const pose = Object.assign({}, HOME_REST, HANG, {
        rot: th,
        sx: HANG.sx - (Ld ? 0.1 * Ld.sq : 0),
        sy: HANG.sy + (Ld ? 0.12 * Ld.sq : 0),
        open: 1.2,
      });
      return { x: f[0], y: f[1], params: { hold: 1, look: [-0.85, 0.15], blink: 1, pose, ant: 0 } };
    }
    // let go: it sails on off the left of the screen, turning as it goes
    const F = s.fly,
      tau = t - s.tR,
      pose = Object.assign({}, HOME_REST, HANG, {
        rot: F.th + F.w * 0.5 * tau,
        tuck: HANG.tuck + 0.3 * sat(tau / 0.2),
        open: 1.2,
      });
    return {
      x: F.p[0] + F.v[0] * tau,
      y: F.p[1] + F.v[1] * tau + 0.5 * 5600 * tau * tau,
      params: { hold: 1, look: [-1, 0.3], blink: 1, pose, ant: 0 },
    };
  },
  draw(t, A, B, s) {
    frame(0, 0);
    fillAll(A.bg);
    full(A.buf);
    drawersDraw(
      s,
      [0, 1, 2, 3, 4, 5, 6].map(k => drawerE(t, s.tP, k)),
      SET_K.map((_, i) => E.o4(seg(t, s.land[i + 1] - 0.06, s.land[i + 1] + 0.34))),
      s.dip(t)
    );
    setTop(t, s, B.n, 0);
    setRunner(s, E.backOut(seg(t, s.tRun, s.tRun + 0.36), 1.4), 0);
    const b = this.bot(t, s);
    if (b.x + s.S > -s.G.half - 20 && b.y - s.S * 2 < s.hv + 10) homeBotAt(A.n, b.x, b.y, s, b.params);
  },
});

/* ---- Mind: the wires pull tight and swell into the bands */
const MIND_UNDER = ['mark0', 'mark1', 'mark2', 'mark3', 'tags', 'pinglow'], // drawn over the wires, under the chip
  MIND_OVER = ['kicker', 'program', 'coach']; // drawn over everything
const MIND_WIRES = ['cab0', 'cab1', 'cab2', 'cab3', 'out0', 'out1', 'hero'];
const mindTag = n => [...MIND_WIRES, ...MIND_UNDER, ...MIND_OVER, ...Ldefs(n)];
// one of the four wires in, part way to its band: e is how straight it is (it can go a little past, as it twangs), w how
// thick, lit how far its colour has gone dark past its band's level (0: lit all along, as a wire is)
function mindWire(P, i, G, e, w, lit) {
  const r = G.rects[i + 1],
    cy = (r[1] + r[3]) / 2,
    bh = r[3] - r[1],
    xa = -G.half - bh / 2 - 40,
    xb = G.half + bh / 2 + 40,
    N = 48,
    pts = [];
  for (let j = 0; j <= N; j++) {
    const u = j / N,
      q = bez(P[i], u);
    pts.push([lerp(q[0], lerp(xa, xb, u), e), lerp(q[1], cy, e)]);
  }
  const col = CABC[i],
    fe = r[0] + (r[2] - r[0]) * setVal(i),
    dk = lit > 0 ? mix(col, trackOf(i), lit) : col;
  setM(DF());
  for (const [x0, x1, c] of [
    [-9999, fe, col],
    [fe, 9999, dk],
  ]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, -9999, x1 - x0, 19998);
    ctx.clip();
    ctx.beginPath();
    pts.forEach((q, j) => ctx[j ? 'lineTo' : 'moveTo'](q[0], q[1]));
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }
  return pts[N];
}
// band i as the page draws it, but only a strip k of its height about its middle line (0: shut to nothing): the Hint
// eye band, which has no wire of its own, opens out of a line and shuts back into one. tx: how far its words are in
function setShutter(G, i, k, tx) {
  if (k <= 0) return;
  const r = G.rects[i + 1],
    cy = (r[1] + r[3]) / 2,
    hw = ((r[3] - r[1] + 1) * k) / 2;
  setM(DF());
  ctx.save();
  ctx.beginPath();
  ctx.rect(r[0], Math.max(r[1], cy - hw), r[2] - r[0], Math.min(r[3], cy + hw) - Math.max(r[1], cy - hw));
  ctx.clip();
  drawBand(G, i, 1, tx, true);
  ctx.restore();
}
// the Mind's chip at size k of its own, about its middle
function setChipAt(MG, k, o) {
  if (k <= 0.005) return;
  setM(DF());
  ctx.translate(MG.cx, MG.cy);
  ctx.scale(k, k);
  ctx.translate(-MG.cx, -MG.cy);
  drawChip(MG, o);
}
// the little current running along a plugged-in wire, as the page draws it
function mindPulse(P, i, a, col) {
  if (a <= 0) return;
  const u = (clock * 0.42 + i * 0.29) % 1,
    r = 5 * a * sat((1 - u) / 0.06) * sat(u / 0.06);
  setM(DF());
  if (r > 0.2) comet(P[i], u, r, dotOn(col));
}
const SET_MIND = Object.assign({}, SET_BASE, {
  name: 'set-mind',
  hideA: (t, s) => (s ? s.hideA : []),
  setup(A, B) {
    // a band each 0.05 s, the four wires' first, then the Hints band; Start over's black is there all along, and
    // its words come up with the Hints band's
    const D = 0.62,
      t0 = i => 0.03 + 0.05 * Math.min(i, SET_HINT);
    const s = {
      MG: mindGeo(),
      titleA: Ldefs(A.n),
      hideA: mindTag(A.n),
      t0,
      D,
      L: [0.4, ...SET_K.map((_, i) => t0(i) + D)],
      cues: [
        [0.02, 'pop', { p: 0.9, v: 0.4 }],
        [0.04, 'whoosh', { d: 0.5, at: 0.4, v: 0.35 }],
        ...[0, 1, 2, 3].map(i => [t0(i) + 0.08, 'twang', { v: 0.3 }]),
        ...[0, 1, 2, 3, SET_HINT].map(i => [t0(i) + 0.42, 'thud', { p: 1.3 - 0.08 * i, v: 0.35 }]),
      ],
    };
    setTimes(s, B.n);
    return s;
  },
  draw(t, A, B, s) {
    const MG = s.MG,
      G = s.G,
      P = cablePts(MG, clock, 0, 0),
      fa = 1 - E.io(seg(t, 0, 0.3)), // the board, the words and the program go dark
      pv = 1 - E.io(seg(t, 0, 0.12)); // the current along the wires dies first
    // each band thumps as it fills out to its edges
    let ky = 0;
    for (let i = 0; i <= SET_HINT; i++) ky += 2.2 * E.wobble(t - s.t0(i) - 0.42, 10, 32);
    frame(0, ky * taper(t, s.dur, 0.3));
    fillAll(SP.ink);
    if (fa > 0) {
      css();
      ctx.globalAlpha = fa;
      ctx.drawImage(A.buf, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    setBody(t, s, 0);
    // the two wires out are pulled out of the chip, away off the right edge
    {
      const ro = E.io(seg(t, 0.02, 0.32));
      for (let k = 4; k < 6; k++) {
        setM(DF());
        drawCable(P[k], OUTC[k - 4], ro, 1);
        if ((clock * 0.42 + k * 0.29) % 1 > ro) mindPulse(P, k, pv, OUTC[k - 4]);
      }
    }
    // the four wires in: a tug back into the chip, then they come out and snap tight across, twanging, and swell
    for (let i = 0; i < 4; i++) {
      if (t >= s.L[i + 1]) continue;
      const a = s.t0(i),
        e = E.whip(seg(t, a, a + s.D)),
        ew = E.backOut(seg(t, a + 0.14, a + s.D - 0.04), 1.3),
        on = wireOn(i),
        col = CABC[i],
        r = G.rects[i + 1],
        end = mindWire(P, i, G, e, lerp(12, r[3] - r[1] + 1, ew), sat(ew));
      const ps = 1 - sat(e * 4);
      setM(DF());
      if (on) plugAt(end[0] - 14, end[1], 0, col, 1);
      else {
        plugAt(end[0], end[1], 0, col, 1);
        const u = (clock * 0.9 + i * 0.3) % 1;
        if (ps > 0) ring(end[0], end[1], 14 + 22 * E.o4(u), 4 * (1 - u) * ps, col);
      }
      if (on) mindPulse(P, i, pv * (1 - sat(e * 3)), col);
    }
    // the Hints band opens out of a line across the screen, as the wires do their last swell
    if (t < s.L[SET_HINT + 1]) {
      const a = s.t0(SET_HINT);
      setShutter(G, SET_HINT, E.backOut(seg(t, a + 0.14, a + s.D - 0.04), 1.3), 0);
    }
    setFade(A.n, MIND_UNDER, fa);
    // the chip lets go: it swells a touch as the plugs pull out of it, then shrinks away into its middle
    {
      const kc = seg(t, 0.02, 0.28),
        k = kc < 0.22 ? 1 + 0.06 * E.io(kc / 0.22) : 1.06 * (1 - E.io((kc - 0.22) / 0.78));
      setChipAt(MG, k, {
        labels: 1 - E.io(seg(t, 0, 0.1)),
        pins: 1 - E.io(seg(t, 0, 0.12)),
        boost: Math.min(1, mindBoost(clock)) * pv,
      });
    }
    setFade(A.n, [...MIND_OVER, ...s.titleA], fa);
    setTop(t, s, B.n, 0);
  },
});

/* ---- Test: the robot falls through the floor */
// the robot on the course exactly as the Test page draws it (with the run held still), in the page's units: where its
// feet are, how big it is, and its pose with every length in it scaled to match
function testBotNow() {
  const G = testGeo(),
    C = lastCam,
    z = C ? C.z : 1,
    p = runnerPose(pt, G.x0, -G.x0),
    lt = clock - (st.legT === undefined ? -9 : st.legT),
    at = camPt(C, p.x, G.gy);
  return {
    x: at[0],
    y: at[1],
    S: RB * z,
    pose: Object.assign({}, p, {
      x: 0,
      lift: p.hy * z,
      legs: lt < 0 ? 0 : E.backOut(sat(lt / 0.32), 2.2),
      look: follow('tlook', p.look, 26),
      blink: blinkAt(clock, 1.3),
      ant: sprung('run', -0.3 - 1.25 * p.duck, p.hy),
      lights: p.lights,
      feet: (
        p.feet || [
          [0, 0],
          [0, 0],
        ]
      ).map(f => [f[0] * z, (f[1] || 0) * z]),
    }),
  };
}
// the little robot that runs on the Speed band, exactly as the band draws it
function speedBot(G) {
  const r = G.rects[1],
    bh = r[3] - r[1],
    v = setVal(0),
    S = speedS(bh),
    fe = r[0] + (r[2] - r[0]) * v,
    g = gait(clock * lerp(60, 420, v), S * 0.9, 0.3, S * 0.18);
  return {
    x: speedX(G, S, fe),
    y: r[3] - bh * 0.16,
    S,
    pose: {
      feet: g.feet,
      lift: S * 0.08 * g.air,
      rot: 0.06 + 0.18 * v,
      look: [1, 0.2],
      blink: blinkAt(clock, 2.1),
      shadow: false,
    },
  };
}
// one pose part way to another: numbers and lists of numbers blend, anything else switches half way
function poseMix(P, Q, e) {
  const o = Object.assign({}, P);
  for (const k in Q) {
    const a = P[k],
      b = Q[k];
    if (typeof b === 'number') o[k] = lerp(typeof a === 'number' ? a : b, b, e);
    else if (Array.isArray(b) && Array.isArray(a))
      o[k] = b.map((v, i) => (Array.isArray(v) ? v.map((w, j) => lerp(a[i][j], w, e)) : lerp(a[i], v, e)));
    else o[k] = e > 0.5 ? b : a;
  }
  return o;
}
// the course and the settings under it, set out for a fall from one to the other (or a jump back up): the Test page at
// rest, and the settings page below it, its header where the floor is and slid along so the Speed band's runner is
// right under the robot. Everything in the Test page's units at rest: yF the floor line, Dm how far down the settings
// page sits, dx how far along
function shaftGeo(A, B, testN) {
  buildWorld(testN, {}); // draw the course once now, so the camera is the one it has this moment
  const b0 = testBotNow(),
    G = setGeo(),
    b1 = speedBot(G),
    yF = camPt(lastCam, 0, testGeo().gy)[1],
    Dm = yF + G.hv;
  return {
    b0,
    G,
    b1,
    yF,
    Dm,
    dx: b0.x - b1.x,
    hH: G.bt - G.top,
    bare: true,
    ownBot: true,
    wide: Math.abs(b0.x - b1.x) + 10,
  };
}
// the Test page, moved by (ox, oy): above the floor line as it is, and the floor, black at strength kf over the
// settings header (which is the same black: the floor is the header) with its own marks on it at strength fm (they go
// as the page leaves, and come back as it arrives), and sky carried on past its sides
function shaftTest(A, s, ox, oy, fm, kf) {
  const cut = H / 2 + (s.yF + oy) * K;
  css();
  ctx.fillStyle = A.bg;
  ctx.fillRect(-W, -H, 3 * W, cut + H);
  for (const [y0, y1, a] of [
    [-H, cut, 1],
    [cut, oy * K + H, fm],
  ]) {
    if ((a <= 0 && (y0 <= -H || kf <= 0)) || y1 <= y0) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W, y0, 3 * W, y1 - y0);
    ctx.clip();
    if (y0 > -H && kf > 0) {
      ctx.globalAlpha = kf;
      ctx.fillStyle = SP.ink;
      ctx.fillRect(-W, y0, 3 * W, y1 - y0);
    }
    ctx.globalAlpha = a;
    ctx.drawImage(A.buf, ox * K, oy * K, W, H);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
// the gap through the floor and the header under it, w either side of the robot's line, in the sky's blue (which is
// the Speed band's blue too), moved by (ox, oy)
function shaftGap(s, w, ox, oy) {
  if (w <= 0.3) return;
  setM(setM0(oy, ox));
  ctx.fillStyle = SP.blue;
  ctx.fillRect(s.b0.x - w, s.yF - 2, 2 * w, s.hH + 3);
}
const SET_TEST = Object.assign({}, SET_BASE, {
  name: 'set-test',
  holds: [[0, 9]], // the run stops where it is
  keepCam: true, // and the course camera stays put: the robot is about to leave it
  hideA: ['hopper'],
  setup(A, B) {
    const s = shaftGeo(A, B, A.n),
      tP = 0.24, // it drops
      tL = 0.74, // it lands on the Speed band
      fall = s.b1.y + s.Dm - s.b0.y;
    Object.assign(s, { tP, tL, g: (2 * fall) / ((tL - tP) * (tL - tP)) });
    // when the top of it is out of the bottom of the gap, so the gap can close behind it
    s.tX = tL;
    for (let t = tP; t < tL; t += 0.005)
      if (s.b0.y + 0.5 * s.g * (t - tP) * (t - tP) - s.b1.S * 1.6 > s.yF + s.hH) {
        s.tX = t;
        break;
      }
    s.L = [tL - 0.12, ...SET_K.map((_, i) => tL - 0.02 + 0.036 * i)];
    s.titleAt = tL - 0.08;
    s.cues = [
      [0.01, 'creak', { v: 0.4 }],
      [0.08, 'squeak', { p: 1.3, v: 0.3 }],
      [tP, 'whistle', { d: tL - tP, v: 0.35 }],
      [tL, 'thud', { v: 0.7 }],
      [s.tX, 'clunk', { p: 0.8, v: 0.35 }],
    ];
    setTimes(s, B.n);
    return s;
  },
  // how far the camera has gone down, and across: it falls with the robot, keeping it in view as it goes from its
  // place on the course to its place on the Speed band, and stops with it as it lands
  cam(t, s) {
    if (t <= s.tP) return { y: 0, x: 0 };
    const tt = Math.min(t, s.tL),
      tau = tt - s.tP,
      yw = s.b0.y + 0.5 * s.g * tau * tau,
      ys = lerp(s.b0.y, s.b1.y, E.io(seg(tt, s.tP, s.tL)));
    return { y: yw - ys, x: s.dx * E.io(seg(t, s.tP - 0.04, s.tL)) };
  },
  bot(t, s) {
    const b0 = s.b0,
      b1 = speedBot(s.G),
      C = this.cam(t, s);
    if (t < s.tP) {
      // the floor goes from under it: it hangs there a moment, looks down, and its legs start to go
      const e = E.io(seg(t, 0.01, 0.12)),
        p = poseMix(b0.pose, { look: [0.1, 1], open: 1.3, crouch: 0, sx: 1, sy: 1, rot: 0, lift: 0, tuck: 0 }, e);
      p.flail = t > 0.1;
      p.shadow = false;
      return { x: b0.x - C.x, y: b0.y, S: b0.S, pose: p };
    }
    if (t < s.tL) {
      // falling: legs up, looking down at where it is going, stretched by its speed
      const tau = t - s.tP,
        u = seg(t, s.tP, s.tL),
        sp = sat(tau / (s.tL - s.tP));
      return {
        x: b0.x - C.x,
        y: b0.y + 0.5 * s.g * tau * tau - C.y,
        S: lerp(b0.S, b1.S, E.io(u)),
        pose: Object.assign(
          poseMix(b0.pose, { look: [0.1, 1], open: 1.3, crouch: 0, lift: 0, tuck: 0, rot: 0, sx: 1, sy: 1 }, 1),
          {
            sx: 1 - 0.08 * sp,
            sy: 1 + 0.12 * sp,
            look: [0.1, lerp(1, 0.6, u)],
            rot: 0.12 * Math.sin(Math.PI * u),
            flail: true,
            dizzy: false,
            shadow: false,
          }
        ),
      };
    }
    // landed: a squash and a puff of dust, then it is the band's runner, off and running
    const lt = t - s.tL,
      Ld = landing(lt, 0.9),
      land = {
        look: [0.6, 0.3],
        open: 1.15,
        lift: 0,
        rot: 0.04,
        sx: 1 + (Ld ? 0.2 * Ld.sq : 0),
        sy: 1 - (Ld ? 0.26 * Ld.sq : 0),
        crouch: Ld ? 0.55 * Ld.cr : 0,
        feet: [
          [b1.S * 0.13, 0],
          [-b1.S * 0.1, 0],
        ],
        shadow: false,
        flail: false,
        dizzy: false,
      },
      pose = poseMix(land, Object.assign({ open: 1, sx: 1, sy: 1, crouch: 0 }, b1.pose), E.io(seg(lt, 0.12, 0.45)));
    pose.dust = lt < 0.4 ? lt / 0.4 : 0;
    return { x: b1.x, y: b1.y, S: b1.S, pose };
  },
  draw(t, A, B, s) {
    frame(0, 12 * E.wobble(t - s.tL, 9, 30) * taper(t, s.dur, 0.25));
    const C = this.cam(t, s),
      b = this.bot(t, s);
    fillAll(SP.ink);
    // settings, waiting under the floor
    setBody(t, s, s.Dm - C.y, s.dx - C.x);
    // (once it has landed the course is all off the top, and the landing's knock must not show the sky over it)
    if (t < s.tL) shaftTest(A, s, -C.x, -C.y, 1 - E.io(seg(t, 0, 0.3)), 1);
    // the gap snaps open under it, and once it is through, shuts behind it
    shaftGap(s, s.b0.S * 0.9 * E.backOut(seg(t, 0.01, 0.1), 1.6) * (1 - E.io(seg(t, s.tX, s.tX + 0.12))), -C.x, -C.y);
    setM(DF());
    drawBot(b.x, b.y, b.S, b.pose);
    setTop(t, s, B.n, s.Dm - C.y, s.dx - C.x);
  },
});

/* ---- Levels: the page flips over in slats, like a departure board */
// a flip board: the slats of the settings page (its header and each band), each turning over from front to back in
// turn. s: t0(j) when slat j starts to turn, Df how long it takes
const FLIP_N = SET_NB + 1, // how many slats
  FLIP_GAP = 0.4 / (FLIP_N - 1); // between one slat letting go and the next
function flipBoard(t, s, front, back) {
  const G = s.G;
  for (let j = 0; j < FLIP_N; j++) {
    const r = G.rects[j],
      u = seg(t, s.t0(j), s.t0(j) + s.Df),
      // over it goes, a little past flat, and back: the slat settles like a flap on its hinge
      th = Math.PI * E.io(u) + 0.22 * E.wobble(t - s.t0(j) - s.Df, 8, 26),
      c = Math.cos(th),
      sn = Math.sin(th),
      cy = (r[1] + r[3]) / 2,
      h = (r[3] - r[1]) / 2,
      img = c >= 0 ? front : back,
      f = (H / K) * 1.6, // how far the camera is from the board: sets how strong the perspective is
      shade = 0.5 * (1 - Math.abs(c));
    if (Math.abs(c) < 0.004) continue;
    // not turning (yet, or any more): that part of the page as it is, pixel for pixel
    if (Math.abs(sn) < 0.015) {
      const p = toS(r[0], r[1]),
        q = toS(r[2], r[3]);
      css();
      ctx.save();
      ctx.beginPath();
      ctx.rect(p[0], p[1], q[0] - p[0], q[1] - p[1]);
      ctx.clip();
      ctx.drawImage(img, 0, 0, W, H);
      ctx.restore();
      continue;
    }
    // in thin strips, each as wide as its distance from the camera makes it, so the slat has depth as it turns. About
    // one strip every two pixels of the slat as it shows, so its edges stay straight
    const N = clamp(Math.ceil((2 * h * K * Math.abs(c)) / 2), 8, 90);
    for (let k = 0; k < N; k++) {
      const v0 = -1 + (2 * k) / N,
        v1 = v0 + 2 / N,
        at = v => {
          // a point v (-1 top, 1 bottom) down the slat's face, as the camera sees it; the back face reads the other way
          const vv = c >= 0 ? v : -v,
            z = vv * h * sn,
            p = f / (f + z);
          return { y: cy + vv * h * c * p, w: p };
        },
        q0 = at(v0),
        q1 = at(v1),
        wq = (q0.w + q1.w) / 2,
        ya = Math.min(q0.y, q1.y),
        yb = Math.max(q0.y, q1.y) + 1.5 / K; // a pixel and a half of overlap, so no seams show between strips
      flipStrip(img, [r[0], cy + v0 * h, r[2], cy + v1 * h], [r[0] * wq, ya, r[2] * wq, yb], shade);
    }
  }
}
// box a of canvas src (page units, as it is on the screen) drawn into box r, with ink laid over it at strength ov
function flipStrip(src, a, r, ov) {
  const p = toS(r[0], r[1]),
    q = toS(r[2], r[3]),
    w = q[0] - p[0],
    h = q[1] - p[1];
  if (w < 0.2 || h < 0.2) return;
  const s0 = toS(a[0], a[1]),
    s1 = toS(a[2], a[3]),
    sx0 = clamp(s0[0], 0, W),
    sy0 = clamp(s0[1], 0, H),
    sx1 = clamp(s1[0], 0, W),
    sy1 = clamp(s1[1], 0, H);
  css();
  ctx.save();
  ctx.beginPath();
  ctx.rect(p[0], p[1], w, h);
  ctx.clip();
  if (sx1 - sx0 > 0.5 && sy1 - sy0 > 0.5)
    ctx.drawImage(
      src,
      sx0 * DPR,
      sy0 * DPR,
      (sx1 - sx0) * DPR,
      (sy1 - sy0) * DPR,
      p[0] + ((sx0 - s0[0]) / (s1[0] - s0[0])) * w,
      p[1] + ((sy0 - s0[1]) / (s1[1] - s0[1])) * h,
      ((sx1 - sx0) / (s1[0] - s0[0])) * w,
      ((sy1 - sy0) / (s1[1] - s0[1])) * h
    );
  if (ov > 0) {
    ctx.globalAlpha = ov;
    ctx.fillStyle = SP.ink;
    ctx.fillRect(p[0] - 1, p[1] - 1, w + 2, h + 2);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
// the board's timing, and its sounds: a clack as each slat lets go, a tick as each comes to rest. up: the slats go
// from the bottom up (into Settings: the map's robot goes over before the Speed band's runner comes round, so the two
// are never both there), else from the top down (back out, the runner goes before the robot comes back)
function flipSetup(up) {
  const t0 = j => 0.04 + FLIP_GAP * (up ? FLIP_N - 1 - j : j),
    Df = 0.52;
  return {
    G: setGeo(),
    t0,
    Df,
    dur: 0.44 + Df + 0.26,
    kickAt: 0.44 + Df,
    cues: [
      [0, 'whoosh', { d: 0.6, at: 0.5, v: 0.3 }],
      ...Array.from({ length: FLIP_N }, (_, k) => [
        [0.06 + FLIP_GAP * k, 'clack', { p: 0.9 + 0.05 * k, v: 0.35 }],
        [0.04 + FLIP_GAP * k + Df, 'tick', { p: 1.1 + 0.06 * k, v: 0.3 }],
      ]).flat(),
    ],
  };
}
const flipKick = (t, s) => {
  let ky = 0;
  for (let j = 0; j < FLIP_N; j++) ky += (j ? 1.5 : 3) * E.wobble(t - s.t0(j) - s.Df, 10, 30);
  frame(0, ky * taper(t, s.dur, 0.25));
};
const SET_LEVELS = {
  name: 'set-levels',
  needA: false,
  needB: true, // the settings page keeps living on the slats' backs (its runner runs)
  hideA: [],
  hideB: [],
  setup: () => flipSetup(true),
  draw(t, A, B, s) {
    flipKick(t, s);
    fillAll(SP.ink);
    flipBoard(t, s, A.buf, B.buf);
  },
};

// each page's way into Settings, by page (0 to 3)
const SET_INS = [SET_HOME, SET_MIND, SET_TEST, SET_LEVELS];

/* ---- the ways back out */
// Home: the robot swings in from the left and catches the header's corner by its antenna. Its swing carries the
// drawers home, the header first and the bands after it, back into the menu button as its bars. It hangs from the
// top bar a moment, swings back and lets go, and drops onto its spot
const OUT_HOME = {
  name: 'out-home',
  needA: false,
  needB: false,
  hideA: [],
  hideB: (t, s) => (s && t < s.dur - 1e-4 ? ['hero', 'cog'] : []),
  setup(A, B) {
    const s = drawerGeo(A.n),
      S = s.S,
      tC = 0.3, // it catches the header
      tP = tC + 0.05, // and the drawers start home
      far = S * 0.62, // how far in from the header's left end it holds on (all of it on screen)
      inset = e => lerp(s.br * 0.9, far, sm(e)),
      land = [0, 1, 2, 3, 4, 5, 6].map(k => tP + k * DRAW_LAG + DRAW_T),
      hook = t => {
        const e = drawerE(t, tP, 0, true);
        return hookOf(s, e, inset(e));
      },
      pC = hook(tC),
      fC = hangAt(s, pC, 0),
      // it comes in from off the left of the screen, rising, and catches the corner at the top of its swing in
      f0 = [-s.G.half - S * 0.75, fC[1] + S * 1.3],
      t0 = 0.02,
      vx = (0.35 * (fC[0] - f0[0])) / (tC - t0),
      tR = land[0] + 0.16, // it lets go as it swings back
      swing = hangSwing(hook, s.D, tC, tR + 0.02, 0, -vx / s.D);
    // its drop from the bar onto its spot: from where it lets go, as fast as it was going, landing at tL
    const [th, w] = swing(tR),
      p = hook(tR),
      fr = hangAt(s, p, th),
      vr = [-s.D * Math.cos(th) * w, -s.D * Math.sin(th) * w],
      T = 0.44,
      tL = tR + T;
    Object.assign(s, { tC, tP, t0, f0, fC, vx, land, hook, swing, tR, th, w, fr, vr, T, tL });
    s.g = (2 * (s.GY - fr[1] - vr[1] * T)) / (T * T);
    s.dur = tL + 0.42;
    s.kickAt = tL;
    s.cues = [
      [0.04, 'whoosh', { d: tC, at: 0.7, v: 0.3 }],
      [tC, 'clunk', { p: 1.25, v: 0.45 }],
      [tP, 'whoosh', { d: DRAW_T + 0.2, up: false, at: 0.6, v: 0.45 }],
      ...land.map((t, k) => [t, 'clack', { v: 0.32 - 0.02 * k, p: 1.3 - 0.04 * k }]),
      [tL, 'thud', { v: 0.6 }],
    ];
    return s;
  },
  bot(t, s) {
    if (t < s.tC) {
      // swinging in: rising, slowing as it gets to the header, so it catches it at the top of the swing
      const u = seg(t, s.t0, s.tC);
      const pose = Object.assign({}, HOME_REST, HANG, {
        tuck: HANG.tuck + 0.25 * Math.sin(Math.PI * u),
        rot: 0.2 * (1 - u) * (1 - u),
        open: 1.2,
      });
      return {
        x: lerp(s.f0[0], s.fC[0], u * (1.35 - 0.35 * u)),
        y: lerp(s.f0[1], s.fC[1], 1 - (1 - u) * (1 - u)),
        params: { hold: 1, look: [0.8, -0.5], blink: 1, pose, ant: 0 },
      };
    }
    if (t < s.tR) {
      const [th] = s.swing(t),
        f = hangAt(s, s.hook(t), th),
        Ld = landing(t - s.tC, 0.7);
      const pose = Object.assign({}, HOME_REST, HANG, {
        rot: th,
        sx: HANG.sx - (Ld ? 0.1 * Ld.sq : 0),
        sy: HANG.sy + (Ld ? 0.12 * Ld.sq : 0),
        open: 1.2,
      });
      return { x: f[0], y: f[1], params: { hold: 1, look: [0.8, -0.2], blink: 1, pose, ant: 0 } };
    }
    // let go: down onto its spot, turning upright as it falls, and it lands and hands itself back to its page
    const tau = Math.min(t, s.tL) - s.tR,
      u = tau / s.T,
      // across: from where it let go, as fast as it was going, easing onto its spot
      h1 = 2 * u * u * u - 3 * u * u + 1,
      h2 = u * u * u - 2 * u * u + u,
      x = h1 * s.fr[0] + (1 - h1) * s.hx + h2 * s.T * s.vr[0],
      y = s.fr[1] + s.vr[1] * tau + 0.5 * s.g * tau * tau,
      k = sm(u),
      Ld = landing(t - s.tL, 1),
      back = E.io(seg(t, s.tL + 0.1, s.dur - 0.02)), // it hands itself back to its page
      pose = Object.assign({}, HOME_REST, {
        lift: 0,
        rot: lerp(s.th, 0, k),
        crouch: lerp(HANG.crouch, 0.05, k) + (Ld ? 0.6 * Ld.cr : 0),
        tuck: lerp(HANG.tuck, 0, sm(sat(u * 1.3))) + 0.2 * Math.sin(Math.PI * u),
        sx: lerp(HANG.sx, 1, k) + (Ld ? 0.2 * Ld.sq : 0),
        sy: lerp(HANG.sy, 1, k) - (Ld ? 0.24 * Ld.sq : 0),
        open: 1.2,
        squint: 0,
        shadow: t >= s.tL - 0.15,
      });
    return {
      x,
      y,
      params: { hold: 1 - back, look: [lerp(-0.4, 0.2, k), lerp(0.4, 0.3, k)], blink: 1, pose, ant: 0 },
    };
  },
  draw(t, A, B, s) {
    frame(0, 10 * E.wobble(t - s.tL, 9, 30) * taper(t, s.dur, 0.2));
    fillAll(B.bg);
    full(B.buf);
    // the words drop out of their bands, the runner ducks out of sight, the title sinks and the close mark shrinks
    // away, then the drawers go home
    drawersDraw(
      s,
      [0, 1, 2, 3, 4, 5, 6].map(k => drawerE(t, s.tP, k, true)),
      SET_K.map((_, i) => 1 - E.io(seg(t, 0.02 + 0.025 * i, 0.2 + 0.025 * i))),
      -4 * E.wobble(t - s.tR, 7, 20)
    );
    setSink(t, s, A.n, 0);
    setRunner(s, 1 - E.io(seg(t, 0, 0.16)), 0);
    const b = this.bot(t, s);
    homeBotAt(B.n, b.x, b.y, s, b.params);
  },
};

// Mind: the bands go thin and slack and curl back into the wires they were, which plug back into the chip
const OUT_MIND = {
  name: 'out-mind',
  needA: false,
  needB: false,
  hideA: [],
  hideB: (t, s, n) => (s && t < s.dur - 1e-4 ? s.hideB : []),
  setup(A, B) {
    const t0 = i => 0.06 + 0.05 * i,
      s = { MG: mindGeo(), t0, hideB: mindTag(B.n), tP: i => t0(i) + 0.58 };
    setTimes(s, A.n, true);
    s.dur = s.tP(3) + 0.28;
    s.kickAt = s.dur - 0.05;
    s.cues = [
      [0, 'whoosh', { d: 0.5, up: false, at: 0.3, v: 0.35 }],
      [0.3, 'pop', { p: 1.1, v: 0.35 }],
      ...[0, 1, 2, 3].map(i => [s.tP(i), 'clunk', { p: 1.1 + 0.08 * i, v: 0.4 }]),
    ];
    return s;
  },
  draw(t, A, B, s) {
    const MG = s.MG,
      G = s.G,
      P = cablePts(MG, clock, 0, 0),
      fin = E.io(seg(t, 0.4, s.dur - 0.02)); // the board and the words come back
    fillAll(SP.ink);
    if (fin > 0) {
      css();
      ctx.globalAlpha = fin;
      ctx.drawImage(B.buf, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    // the two wires out slide back in from the right edge to the chip
    {
      const ro = 1 - E.io(seg(t, 0.28, 0.62));
      for (let k = 4; k < 6; k++) {
        setM(DF());
        drawCable(P[k], OUTC[k - 4], ro, 1);
        if ((clock * 0.42 + k * 0.29) % 1 > ro) mindPulse(P, k, fin, OUTC[k - 4]);
      }
    }
    // each band: thinner and thinner, darker past its level going back to its wire's colour, and bending back into
    // its curve as its end flies back to the chip
    for (let i = 0; i < 4; i++) {
      const a = s.t0(i),
        r = G.rects[i + 1],
        bh = r[3] - r[1],
        ew = 1 - E.io(seg(t, a, a + 0.34)),
        e = 1 - E.io(seg(t, a + 0.12, s.tP(i))),
        on = wireOn(i),
        col = CABC[i],
        tx = 1 - E.io(seg(t, 0, 0.2));
      // still the band, pixel for pixel, until it starts to thin
      if (t <= a) {
        setM(DF());
        drawBand(G, i, 1, tx, true);
        if (i === 0) setRunner(s, tx, 0);
        continue;
      }
      const end = mindWire(P, i, G, e, lerp(12, bh + 1, ew), ew);
      // its words (and runner) sink down out of it as its edges close in
      if (tx > 0 && e > 0.98) {
        const cy = (r[1] + r[3]) / 2,
          hw = ((bh + 1) * ew) / 2;
        setM(DF());
        ctx.save();
        ctx.beginPath();
        ctx.rect(r[0], Math.max(r[1], cy - hw), r[2] - r[0], Math.min(r[3], cy + hw) - Math.max(r[1], cy - hw));
        ctx.clip();
        drawBand(G, i, 1, tx, true, true);
        if (i === 0) setRunner(s, tx, 0);
        ctx.restore();
      }
      setM(DF());
      if (on) plugAt(end[0] - 14, end[1], 0, col, 1);
      else {
        plugAt(end[0], end[1], 0, col, 1);
        const u = (clock * 0.9 + i * 0.3) % 1;
        ring(end[0], end[1], 14 + 22 * E.o4(u), 4 * (1 - u) * fin, col);
      }
      if (on) mindPulse(P, i, fin, col);
    }
    // the Hints band shuts back into a line just after the wires let go, and Start over's words sink away like the
    // rest (its black is the black behind it all)
    {
      const a = s.t0(SET_HINT),
        tx = 1 - E.io(seg(t, 0, 0.2));
      setShutter(G, SET_HINT, 1 - E.io(seg(t, a, a + 0.34)), tx);
      setM(DF());
      drawBand(G, SET_GO, 1, tx, true, true);
    }
    setFade(B.n, MIND_UNDER, fin);
    // the chip comes back, a little too big and settling, as the wires come to it
    {
      const k = E.backOut(seg(t, 0.34, 0.6), 2.2);
      setChipAt(MG, k, {
        labels: E.io(seg(t, 0.55, s.dur - 0.02)),
        pins: E.io(seg(t, 0.5, 0.7)),
        boost: Math.min(1, mindBoost(clock)) * fin,
      });
    }
    setFade(B.n, [...MIND_OVER, ...Ldefs(B.n)], fin);
    // the settings' title sinks out of sight a letter at a time, like the words, and the close mark shrinks away
    setSink(t, s, A.n, 0);
  },
};

// Test: the runner crouches and jumps, up through a gap in the header and the floor over it; the camera rises with
// it, and it comes down on its spot on the course as the gap shuts under it
const OUT_TEST = {
  name: 'out-test',
  needA: false,
  needB: false,
  holds: [[0, 9]], // the run waits for it
  keepCam: true,
  hideA: [],
  hideB: (t, s) => (s && t < s.dur - 1e-4 ? ['hopper'] : []),
  setup(A, B) {
    const s = shaftGeo(B, A, B.n),
      tJ = 0.12, // it springs
      hA = Math.max(70, 1.5 * s.b0.S), // how far over the floor it gets
      up = s.b1.y + s.Dm - (s.b0.y - hA),
      // one jump under gravity, about 0.6 s long: up through the gap, over the floor, and down onto it
      T = 0.6,
      g = Math.pow((Math.sqrt(2 * up) + Math.sqrt(2 * hA)) / T, 2),
      v0 = Math.sqrt(2 * g * up),
      tL = tJ + T;
    Object.assign(s, { tJ, hA, g, v0, tL, ownBot: true });
    setTimes(s, A.n, true);
    // when its feet are up past the floor line, so the gap can shut under it
    s.tX = tL;
    for (let t = tJ; t < tL; t += 0.005)
      if (s.b1.y + s.Dm - v0 * (t - tJ) + 0.5 * g * (t - tJ) * (t - tJ) < s.yF - 4) {
        s.tX = t;
        break;
      }
    s.dur = tL + 0.42;
    s.kickAt = tL;
    s.cues = [
      [0, 'stretch', { d: 0.12, v: 0.3 }],
      [tJ, 'boing', { p: 1.1, v: 0.5 }],
      [tJ + 0.02, 'whoosh', { d: 0.4, up: true, at: 0.4, v: 0.45 }],
      [s.tX + 0.02, 'clunk', { p: 0.8, v: 0.35 }],
      [tL, 'thud', { v: 0.6 }],
    ];
    return s;
  },
  // where the robot's feet are, in the Test page's units at rest
  yw(t, s) {
    const tau = clamp(t, s.tJ, s.tL) - s.tJ;
    return s.b1.y + s.Dm - s.v0 * tau + 0.5 * s.g * tau * tau;
  },
  // the camera rides up with it, and comes to rest on the Test page just before it lands
  cam(t, s) {
    const e = E.io(seg(t, s.tJ - 0.06, s.tL - 0.1));
    return { y: s.Dm * (1 - e), x: s.dx * (1 - E.io(seg(t, s.tJ - 0.04, s.tL - 0.06))) };
  },
  bot(t, s) {
    const b0 = s.b0,
      b1 = speedBot(s.G),
      C = this.cam(t, s);
    if (t < s.tJ) {
      // it stops and crouches, looking up
      const e = E.io(seg(t, 0, s.tJ));
      return {
        x: b1.x,
        y: b1.y,
        S: b1.S,
        pose: poseMix(
          Object.assign({ open: 1, sx: 1, sy: 1, crouch: 0 }, b1.pose),
          {
            crouch: 0.6,
            sx: 1.12,
            sy: 0.84,
            look: [0.2, -0.9],
            open: 1.2,
            lift: 0,
            rot: 0,
            feet: [
              [b1.S * 0.13, 0],
              [-b1.S * 0.1, 0],
            ],
          },
          e
        ),
      };
    }
    const x = b0.x - C.x,
      y = this.yw(t, s) - C.y;
    if (t < s.tL) {
      // up it goes, stretched as it leaves, legs tucked, then reaching down for the floor
      const u = seg(t, s.tJ, s.tL),
        st = Math.exp(-(t - s.tJ) / 0.1);
      return {
        x,
        y,
        S: lerp(b1.S, b0.S, E.io(seg(u, 0, 0.7))),
        pose: {
          crouch: 0,
          lift: 0,
          sx: 1 - 0.1 * st,
          sy: 1 + 0.18 * st,
          tuck: Math.sin(Math.PI * u) * 0.7,
          rot: -0.15 * Math.sin(Math.PI * u),
          look: [0.2, u < 0.55 ? -0.8 : 0.8],
          open: 1.2,
          feet: [
            [b0.S * 0.05, 0],
            [-b0.S * 0.08, 0],
          ],
          shadow: false,
        },
      };
    }
    // down on its spot: a squash, then it is the course's robot again, as it was
    const lt = t - s.tL,
      Ld = landing(lt, 1),
      land = {
        lift: 0,
        rot: 0,
        tuck: 0,
        sx: 1 + (Ld ? 0.2 * Ld.sq : 0),
        sy: 1 - (Ld ? 0.26 * Ld.sq : 0),
        crouch: Ld ? 0.6 * Ld.cr : 0,
        look: [0.2, 0.8],
        open: 1.1,
        feet: [
          [b0.S * 0.05, 0],
          [-b0.S * 0.08, 0],
        ],
        shadow: true,
      };
    const pose = poseMix(land, b0.pose, E.io(seg(lt, 0.1, s.dur - s.tL - 0.02)));
    pose.dust = lt < 0.4 ? lt / 0.4 : 0;
    return { x: b0.x, y: b0.y, S: b0.S, pose };
  },
  draw(t, A, B, s) {
    frame(0, 10 * E.wobble(t - s.tL, 9, 30) * taper(t, s.dur, 0.2));
    const C = this.cam(t, s),
      b = this.bot(t, s);
    fillAll(SP.ink);
    // the settings page, its title sinking away as the floor comes down over the header
    setBody(9, s, s.Dm - C.y, s.dx - C.x);
    setSink(t, s, A.n, s.Dm - C.y, s.dx - C.x);
    shaftTest(B, s, -C.x, -C.y, E.io(seg(t, s.tL - 0.3, s.dur - 0.02)), 0);
    shaftGap(s, s.b0.S * 0.9 * E.backOut(seg(t, 0.02, 0.12), 1.6) * (1 - E.io(seg(t, s.tX, s.tX + 0.12))), -C.x, -C.y);
    setM(DF());
    drawBot(b.x, b.y, b.S, b.pose);
  },
};

// Levels: the board flips over again, settings on the front now and the map on the backs
const OUT_LEVELS = {
  name: 'out-levels',
  needA: true, // the settings page keeps living on the slats' fronts
  needB: false,
  hideA: [],
  hideB: [],
  setup: () => flipSetup(false),
  draw(t, A, B, s) {
    flipKick(t, s);
    fillAll(SP.ink);
    flipBoard(t, s, A.buf, B.buf);
  },
};

// and its way back out, by the page it goes back to
const SET_OUTS = [OUT_HOME, OUT_MIND, OUT_TEST, OUT_LEVELS];
