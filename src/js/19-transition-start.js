'use strict';

/* ============================================================ the opening
   The game opens face to face with the robot. The camera starts right up against it, so all you see is its dark
   face. Its eye opens and looks at you, the camera pulls back to show it standing on its floor in an empty page, and
   it stamps. The page builds itself out of that stamp: the Wiring panel springs out of the robot's antenna and the
   four wires snap into the chip, the letters of Rewire roll in on reels and land one after another like a slot
   machine, the lines under the title roll up into place, and Start and How to play pop up out of the page. The Eye
   and the links come in as it lands, so when it ends the title is simply there, at rest, and the robot gets set and
   runs. A click or a key hurries it to its end; with reduced motion it is a plain fade up.
   It draws the title itself, part by part, each frame (drawsB), from one build of the page with the robot's pose and
   the panel's build-in passed as params, so the title page and the opening can never disagree about where anything
   is. ---- */

// when each beat happens, in seconds from the start
const ST = {
  open: [0.02, 0.34], // the eye opens
  blink: 0.66, // and blinks once as the camera pulls back
  cam: [0.28, 0.98], // the camera pulls back from its face to the page
  stamp: 0.95, // its foot hits the floor
  pop: [0.99, 1.27], // the Wiring panel springs out of its antenna
  tag: 1.06, // the sensor tags slide in, one after another
  wire: 1.13, // the first wire sets off for its pin (the rest follow WIRE_GAP apart)
  reel: [1.06, 1.3], // the letters' reels start spinning, and the first one lands (the rest LAND_GAP apart)
  words: 1.36, // the lines under the title roll up into place, one after another
  keys: 1.46, // Start pops up, then How to play
  hand: 1.5, // the links come in
  rest: [1.55, 1.85], // the robot is handed back to its page
  dur: 1.9,
};
const WIRE_GAP = 0.07,
  WIRE_T = 0.2, // how long a wire takes from its tag to its pin
  LAND_GAP = 0.06; // between one letter landing and the next

// the camera: how far in it starts, so the robot's face covers the whole screen and the dark it opens on is its face.
// The camera holds the eye in the middle of the screen; the body is worked out from the robot's own numbers (drawBot's
// rounded square, S its size), and a little margin keeps its corners well off the screen
function stFaceZoom(S) {
  const body = (z, px, py) => {
    // the point (px, py), from the eye, inside the body at zoom z? The eye sits a little right of and above its middle
    const k = z * K,
      h = (S * k) / 2,
      r = S * 0.24 * k,
      dx = Math.abs(px + S * 0.04 * k),
      dy = Math.abs(py - S * 0.06 * k);
    if (dx > h || dy > h) return false;
    const ex = dx - (h - r),
      ey = dy - (h - r);
    return ex <= 0 || ey <= 0 || Math.hypot(ex, ey) <= r;
  };
  const m = 1.06,
    ok = z => [-1, 1].every(sx => [-1, 1].every(sy => body(z, (sx * W * m) / 2, (sy * H * m) / 2)));
  let lo = 1,
    hi = 64;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}
// the reel a letter lands on: a few other letters of about its width go by first, a capital for a capital. k: which
// letter, ch: the letter itself, w and size: its width and type size
function stFillers(k, ch, w, size) {
  // (no letters that hang below the line, which the reel's window would cut off)
  const pool = (ch === ch.toUpperCase() ? 'ABCDEFHKMNOSTUVXZ' : 'abcdehkmnosuvxz').split('').filter(c => c !== ch),
    near = pool.sort((a, b) => Math.abs(measure(a, size, BIG) - w) - Math.abs(measure(b, size, BIG) - w)).slice(0, 5),
    n = 2 + (k % 2),
    out = [];
  // a fixed shuffle, so the same letters go by every time
  for (let i = 0; i < n; i++) out.push(near[(i * 3 + k * 5) % near.length]);
  return out;
}
// a reel's place from 0 to 1 as it spins, u of the way through: it picks up speed, runs flat out, catches, runs a touch
// past and settles back
const stSpin = u => (u <= 0 ? 0 : u >= 1 ? 1 : E.backOut(u * u * (2 - u), 1.3));
// a key or button popping up out of the page, u of the way in: up past its height, back a little, and settled
const stPop = u => (u <= 0 ? 0 : u >= 1 ? 1 : E.backOut(u, 2.1));

const START = {
  name: 'start',
  needA: false,
  needB: false,
  drawsB: true,
  kickAt: null,
  setup(A, B) {
    const D = RM ? 0.5 : ST.dur;
    // the title as this leaves it: every wire in, the robot standing, and setting off a moment after it lands
    homeOpen(clock + D);
    // the chip's pins start dim and light up as their wires go in, every time
    ['wiringPin0', 'wiringPin1', 'wiringPin2', 'wiringPin3'].forEach(k => delete follows[k]);
    const Lay = homeLay(),
      G = homeGeo(),
      S = Lay.RS,
      PG = panelGeo(Lay),
      p = PG.p,
      Wd = buildWorld(B.n, {}),
      P = Wd.props,
      eye = botEye(G.hx, Lay.GY, S, {}),
      eS = toS(eye[0], eye[1]),
      z0 = stFaceZoom(S);
    // the antenna's tip at rest, and the point of the panel right over it: the panel springs out from one to the other
    const tip = [G.hx, Lay.GY - S * BOT_LEG - S * 1.3],
      over = [clamp(G.hx, p.x + 60, p.x + p.w - 60), p.y + p.h];
    // the letters: each lands LAND_GAP after the one before, with its own few letters going by first
    const keys = Ldefs(B.n).filter(k => P[k]),
      letters = keys.map((k, i) => {
        const g = P[k].g;
        return {
          k,
          fill: stFillers(i, g.ch, g.w, g.size),
          t0: ST.reel[0] + 0.03 * i,
          t1: ST.reel[1] + LAND_GAP * i,
        };
      });
    // the lines under the title, each rolling up into a window of its own: [part, top, bottom] in page units
    const px = lblPx,
      lines = [];
    lines.push(['tag', Lay.tagY - P2(42, 56) * 0.9, Lay.tagY + P2(42, 56) * 0.3]);
    {
      const fs = P2(21, 30);
      lines.push(['sub', Lay.subY - px(fs) * 0.95, Lay.subY + px(fs) * 0.32]);
    }
    if (P.strip) {
      const fs = P2(15, 22),
        y = Lay.btnY + P2(78, 124) / 2 + P2(52, 62);
      lines.push(['strip', y - px(fs) * 0.95, y + fs * 1.4 + fs * 0.4]);
    }
    const wordsAt = lines.map((l, i) => ST.words + 0.06 * i),
      keyT = [ST.keys, ST.keys + 0.08],
      wireIn = [0, 1, 2, 3].map(i => ST.wire + WIRE_GAP * i + WIRE_T),
      // the dot on the i is an eye: it lands shut, a plain dot, and opens once its reel has settled
      iT = (letters.find(l => P[l.k].g.ch === 'i') || { t1: ST.reel[1] }).t1 + 0.2;
    const cues = RM
      ? [[0, 'flick', { v: 0.4 }]]
      : [
          [ST.open[0], 'blip', { v: 0.4 }],
          [ST.cam[0], 'whoosh', { d: 0.7, at: 0.35, v: 0.3 }],
          [ST.stamp, 'thud', { v: 0.9 }],
          [ST.pop[0], 'pop', { p: 0.85, v: 0.55 }],
          [letters[0].t0, 'ratchet', { v: 0.3 }],
          ...wireIn.map((t, i) => [t, 'clunk', { p: 1.05 + 0.1 * i, v: 0.45 }]),
          ...letters.map((l, i) => [l.t1, 'clack', { v: 0.32 + 0.03 * i }]),
          ...keyT.map((t, i) => [t + 0.12, 'clack', { v: 0.35 - 0.1 * i }]),
        ];
    return {
      dur: D,
      Lay,
      G,
      S,
      p,
      eS,
      z0,
      tip,
      over,
      letters,
      lines,
      wordsAt,
      keyT,
      wireIn,
      iT,
      cues,
      handAt: RM ? D * 0.5 : ST.hand,
      // the parts it brings in itself: until it does, the page leaves them out
      own: new Set(['panel', 'tag', 'sub', 'strip', 'start', 'how', 'cog', ...keys]),
    };
  },
  // hurried to its end by a click or a key at time end: the robot sets off from there instead
  skip(s, end) {
    HM.run0 = HM.go1 = end + (RM ? 0 : HGO);
    sfx('whoosh', { d: 0.3, v: 0.25 });
  },
  // the camera: the zoom z and the matrix (in CSS pixels, before the page's own fit) that pulls it back from the
  // robot's eye to the page at rest. It pulls straight back, so the eye drifts from the middle of the screen to its
  // place as it goes
  cam(t, s) {
    const u = seg(t, ST.cam[0], ST.cam[1]),
      c = u * u * u * (u * (6 * u - 15) + 10), // smootherstep: it gets going gently and brakes gently
      z = Math.exp(Math.log(s.z0) * (1 - c)),
      f = (s.z0 - z) / (s.z0 - 1);
    return zoomAt(s.eS[0], s.eS[1], z, 0, lerp(W / 2, s.eS[0], f), lerp(H / 2, s.eS[1], f));
  },
  // what it asks of the title for time t: the robot's pose and how strongly it holds it, and how far the panel's
  // tags and wires have come in
  params(t, s) {
    const S = s.S,
      hold = 1 - sm(seg(t, ST.rest[0], ST.rest[1]));
    // the eye: shut, then open with a little stretch, and one blink as the camera pulls back
    const bo = seg(t, ST.open[0], ST.open[1]),
      bu = seg(t, ST.blink, ST.blink + 0.16),
      blink = (bo <= 0 ? 0 : E.backOut(bo * bo * (2 - bo), 1.6)) * (1 - 0.92 * Math.sin(Math.PI * bu));
    // it opens looking off to one side and finds you, then looks down at its feet as it is pulled back, then up at
    // its panel as it springs out
    const fy = E.backOut(seg(t, 0.2, 0.38), 1.6),
      dn = sm(seg(t, 0.5, 0.75)),
      lk = [lerp(lerp(-0.4, 0, fy), 0.15, dn), lerp(lerp(-0.2, 0, fy), 0.55, dn)],
      look = lerpPt(lk, [-0.15, -1], E.io(seg(t, ST.stamp - 0.02, ST.stamp + 0.2)));
    // the stamp: a little dip, up onto its toes, and down hard
    const pose = { lift: 0, sy: 1, sx: 1, crouch: 0, rot: 0, tuck: 0, squint: 0 },
      dip = Math.sin(Math.PI * seg(t, 0.7, 0.8)),
      up = seg(t, 0.8, ST.stamp);
    pose.crouch = 0.3 * dip;
    pose.sy = 1 - 0.06 * dip;
    if (up > 0 && up < 1) {
      pose.lift = S * 0.13 * Math.sin(Math.PI * Math.pow(up, 0.8));
      pose.sy = 1 + 0.08 * Math.sin(Math.PI * Math.min(1, up * 1.6));
      pose.sx = 1 - 0.05 * Math.sin(Math.PI * Math.min(1, up * 1.6));
      pose.tuck = 0.35 * Math.sin(Math.PI * up);
    }
    const L = landing(t - ST.stamp, 1.15);
    if (L) {
      pose.sy -= 0.22 * L.sq;
      pose.sx += 0.15 * L.sq;
      pose.crouch += 0.7 * L.cr;
      pose.squint = 0.5 * L.cr;
    }
    // its antenna whips as the panel springs out of it; its lights flash as each wire goes in, and its lamp comes on
    // once they are all in
    const ant = 0.9 * Math.sin(Math.PI * seg(t, ST.pop[0] - 0.05, ST.pop[0] + 0.1)),
      lights = s.wireIn.map(ti => (t < ti ? 0 : Math.max(0.03, 1 - (t - ti) / 0.5)));
    // the panel: its tags slide in, then each wire whips across to its pin
    const tags = [0, 1, 2, 3].map(i => E.o4(seg(t, ST.tag + 0.05 * i, ST.tag + 0.05 * i + 0.3))),
      rv = [0, 1, 2, 3].map(i => E.io(seg(t, ST.wire + WIRE_GAP * i, ST.wire + WIRE_GAP * i + WIRE_T)));
    return {
      hold,
      pose,
      look,
      blink,
      open: 1,
      ant: ant * hold,
      lamp: t < s.wireIn[3] ? '#3A3A38' : SP.white,
      lights,
      tags,
      rv,
      iLid: E.backOut(seg(t, s.iT, s.iT + 0.2), 1.4),
    };
  },
  draw(t, A, B, s) {
    // the stamp jolts the screen
    frame(0, 9 * E.wobble(t - ST.stamp, 9, 30) * taper(t, s.dur, 0.3));
    // one build of the title a frame, with what this asks of it. It is built as the page on screen, so its buttons'
    // places are known while it lands (so anything on top can keep clear of them as it comes in)
    hits = [];
    const params = RM ? { hold: 0 } : this.params(t, s),
      Wd = buildWorld(B.n, { params, main: true });
    cur.p = Wd.p;
    cur.cx = cur.cy = 0;
    if (RM) {
      // reduced motion: the title fades up out of the dark, nothing moving
      fillAll(C.ink);
      drawFaded(sm(t / s.dur), () => {
        fillAll(B.bg);
        stPage(Wd, DF(), () => true);
      });
      return;
    }
    const M = pageM(this.cam(t, s)),
      R = DF();
    fillAll(B.bg);
    // the page, its parts in depth order: what is already there through the camera, the rest as it comes in
    stPage(Wd, M, it => {
      if (!s.own.has(it.name)) return true;
      if (it.name === 'panel') stPanel(t, s, it, R);
      else if (it.name[0] === 'L' && /^L\d+$/.test(it.name)) stLetter(t, s, it, R);
      else if (it.name === 'start' || it.name === 'how') stKey(t, it, R, s.keyT[it.name === 'start' ? 0 : 1]);
      else if (it.name === 'cog') stCog(t, it, R);
      else stLine(t, s, it, R);
      return false;
    });
  },
};

// draws the parts of a built page Wd in depth order, each through matrix M, but only those draw(it) says yes to (it
// draws the rest itself)
function stPage(Wd, M, draw) {
  const items = Wd.items.slice().sort((a, b) => b.L - a.L || a.i - b.i);
  for (const it of items) {
    if (!draw(it)) continue;
    setM(M);
    ctx.globalAlpha = 1;
    it.fn();
  }
  ctx.globalAlpha = 1;
}
// the Wiring panel springs out of the robot's antenna: from a dot on its tip it stretches up into its box, a touch too
// far, and settles. Its own build-in (tags and wires) is the params'
function stPanel(t, s, it, R) {
  const u = seg(t, ST.pop[0], ST.pop[1]);
  if (u <= 0) return;
  setM(R);
  if (u < 1) {
    // it leaves the tip quickly, stretched tall and thin, and its width catches up, so it lands with a squash
    const mv = E.o4(u),
      sy = E.backOut(Math.min(1, u * 1.15), 1.6),
      sx = E.backOut(u, 1.2) * 0.85 + 0.15 * u,
      x = lerp(s.tip[0], s.over[0], mv),
      y = lerp(s.tip[1], s.over[1], mv);
    ctx.translate(x, y);
    ctx.scale(Math.max(0.02, sx), Math.max(0.02, sy));
    ctx.translate(-s.over[0], -s.over[1]);
  }
  it.fn();
}
// a letter of the title on its reel: the window is the letter's own line, the letters going by come down from above,
// and the reel lands on the letter itself and settles
function stLetter(t, s, it, R) {
  const l = s.letters.find(q => q.k === it.name);
  if (!l || t < l.t0) return;
  // entry 0 is blank (the window starts empty), then the letters going by, then the letter itself
  const u = seg(t, l.t0, l.t1 + 0.16),
    g = it.g,
    n = l.fill.length + 1,
    pos = n * stSpin(u);
  setM(R);
  if (u >= 1) return it.fn();
  const cy = g.base - g.size * 0.37,
    w = g.w + g.size * 0.2,
    h = g.size * 0.9;
  drawReel(
    g.x,
    cy,
    w,
    h,
    pos,
    n + 1,
    k => {
      if (k === n) {
        ctx.translate(-g.x, -cy);
        it.fn();
      } else if (k > 0) {
        const c = l.fill[k - 1];
        text(c, -measure(c, g.size, g.st) / 2, g.size * 0.37, g.size, g.col, { st: g.st });
      }
    },
    { down: true, drum: 0.6 }
  );
}
// a line under the title rolls up into its own window, a touch too far, and settles back
function stLine(t, s, it, R) {
  const i = s.lines.findIndex(l => l[0] === it.name);
  if (i < 0) return;
  const u = seg(t, s.wordsAt[i], s.wordsAt[i] + 0.34);
  if (u <= 0) return;
  setM(R);
  if (u >= 1) return it.fn();
  const [, y0, y1] = s.lines[i],
    hw = s.Lay.hw;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw - 50, y0, hw * 2 + 100, y1 - y0);
  ctx.clip();
  ctx.translate(0, (y1 - y0) * (1 - E.backOut(u, 1.5)));
  it.fn();
  ctx.restore();
}
// Start and How to play pop up out of the page from their bottom edge, like keys let go
function stKey(t, it, R, t0) {
  const u = seg(t, t0, t0 + 0.3);
  if (u <= 0) return;
  setM(R);
  if (u >= 1) return it.fn();
  const g = it.g,
    by = g.y + P2(78, 124) / 2 + P2(6, 9),
    k = stPop(u);
  ctx.translate(g.x, by);
  ctx.scale(lerp(0.7, 1, Math.min(1, k)), Math.max(0.01, k));
  ctx.translate(-g.x, -by);
  it.fn();
}
// the settings mark in the corner springs open
function stCog(t, it, R) {
  const u = seg(t, ST.hand - 0.04, ST.hand + 0.28);
  if (u <= 0) return;
  setM(R);
  if (u >= 1) return it.fn();
  const g = it.g,
    k = stPop(u);
  ctx.translate(g.x, g.y);
  ctx.scale(k, k);
  ctx.translate(-g.x, -g.y);
  it.fn();
}
