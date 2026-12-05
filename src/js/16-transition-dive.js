'use strict';

/* ---- Home or Levels to Mind: into the robot's head. There are four ways in, so going into a level never gets old
   (DIVE_WAYS). Each level starts from its own one (diveWayOf: the four levels of a chapter take all four), and a dive
   never goes the same way as the one before it:
     1 Inputs     its eye gets a blue iris; the camera swings in on a curve, through the blue, into the dark
     2 Debugging  the lid on top of its head pops open and the camera drops in through the top
     3 Sharing    the lamp on its antenna lights up in a wire's colour; you fly into it and ride that wire into the chip
     4 Combos     it pulls its antenna like a slot lever, its eye spins like a reel and stops on the mind, in you go
   Inside a chapter each level changes a small thing: which way the curve bends, which side the lid hinges on, which
   wire you ride, how far the reel spins. They all land the same way: the camera brakes with a bump, the chip squashes
   and its light pops on, a pulse runs down the wires, and the title rises.
   The way back (Mind to Home or Levels) is a move of its own: the camera is pulled back out through the pupil, and the
   robot flinches as you pop out of its eye, hops, lands and blinks, and is itself again. ---- */

// how a dive's zoom goes over L (a log): faster and faster, easing off the last stretch so the edge of the way in
// sweeps out over a few frames (it always arrives at the same speed in zoom terms, so further to go means a slower
// finish). dz(u) for u from 0 to 1, and dz1 its slope at the end
function diveCurve(L) {
  const ez = 1 - clamp(2.1 / (L + 0.015), 0.2, 2) / 2;
  return { dz: u => u * u * (1 + 2 * ez * (1 - u)), dz1: 2 - 2 * ez };
}

// the robot whose head you go into and the mind inside it, for Home or Levels. Shared by every way in and the way out
function eyeRig(nA) {
  const MG = mindGeo(),
    home = pageOf(nA) === 0,
    LB = home ? null : levelBot(levelGeo()),
    G = home ? homeGeo() : null,
    bx = home ? G.hx : LB.x,
    byb = home ? G.hy + G.hs * (BOT_LEG + 0.5) : LB.yb,
    S = home ? G.hs : LB.S,
    // the title robot is the page's hero, drawn a touch bigger while the pointer is on it
    hk = home ? 1 + hov.portal * 0.04 : 1,
    big = q => (home ? [G.hx + (q[0] - G.hx) * hk, G.hy + (q[1] - G.hy) * hk] : q);
  const core = toS(MG.cx, MG.cy),
    far = Math.max(...[0, W].flatMap(x => [0, H].map(y => Math.hypot(x - core[0], y - core[1])))),
    OPEN = 1.26,
    DIL = 1.72, // how far the pupil opens: to 0.86 of the eye, leaving a thin white rim
    qIn = 0.86, // how big the mind is, against its size at rest, as the way in swallows the screen
    DEEP = 0.62; // how much more slowly than the way in the mind grows: far off, it is a speck like a glint
  // the lean its antenna has right now, so a way in that moves the antenna starts from where it is
  const ant0 = (springs[home ? 'home' : 'lvbot'] || { a: -0.25 }).a;
  // a pose the transition holds the robot to: facing the camera, eye wide. more: other parts of the pose it sets
  // (the antenna, the pupil...), which only take over once the hold is full on the title
  const pose = o =>
    Object.assign({ look: [0, 0], open: OPEN, blink: 1, sx: 1, sy: 1, crouch: 0.04, lift: 0, rot: 0, tuck: 0 }, o);
  // the pose as the page draws it (lift is in robot sizes here, in page units there)
  const drawn = p => Object.assign({}, p, p.more, { lift: p.lift * S });
  // the eye in the page's world for a pose: its centre and radius, and the pupil's centre and radius (squashed by a blink)
  const eye = p => {
    const d = drawn(p),
      e = botEye(bx, byb, S, d),
      q = botPupil(bx, byb, S, d),
      c = big(e),
      pc = big([q.x, e[1] + (q.y - e[1]) * p.blink]);
    return { x: c[0], y: c[1], er: S * 0.23 * p.open * hk, px: pc[0], py: pc[1], r: q.r * hk };
  };
  // a point on the robot's body (from its middle, turned with it) in the page's world, and ctx moved into that frame
  const bodyPt = (p, lx, ly) => big(botPt(bx, byb, S, drawn(p), lx, ly));
  const toBody = p => {
    const d = drawn(p),
      c = botPt(bx, byb, S, d, 0, 0);
    if (home) {
      ctx.translate(G.hx, G.hy);
      ctx.scale(hk, hk);
      ctx.translate(-G.hx, -G.hy);
    }
    ctx.translate(c[0], c[1]);
    ctx.rotate(d.rot || 0);
  };
  const rc = far * 1.06, // the pupil's radius on screen when it has swallowed the screen
    Lc = Math.log(rc / (eye(pose()).r * K * DIL)), // how far the camera zooms in (as a log) to get there
    { dz, dz1 } = diveCurve(Lc);
  // the pupil opens as the eye grows on screen: not at all while it is small, all the way before it fills the screen
  const dil = (e, z) => lerp(1, DIL, sm(seg(Math.log((e.er * K * z) / far), Math.log(0.1), Math.log(0.7))));
  // the page params that hold the robot to pose p, with strength h (0 is the page's own robot), lens showing or not
  const params = (p, h, lens) => {
    const more = p.more || {};
    if (home)
      return {
        look: p.look,
        open: p.open,
        blink: p.blink,
        lensL: lens,
        hold: h,
        lamp: p.lamp,
        pose: Object.assign(
          {
            dizzy: false,
            flail: false,
            rot: p.rot,
            lift: p.lift * S,
            x: 0,
            sx: p.sx,
            sy: p.sy,
            crouch: p.crouch,
            tuck: p.tuck,
            squint: p.squint || 0,
          },
          h > 0.999 ? more : {}
        ),
      };
    const N = levelBotPose(LB),
      b = {};
    for (const k of ['open', 'blink', 'sx', 'sy', 'crouch', 'rot', 'tuck']) b[k] = lerp(N[k] || 0, p[k], h);
    b.lift = lerp(N.lift || 0, p.lift * S, h);
    b.look = [0, 1].map(i => lerp((N.look || [0, 0])[i], p.look[i], h));
    b.lens = lens;
    if (p.squint) b.squint = p.squint * h;
    for (const k in more) b[k] = typeof more[k] === 'number' && N[k] !== undefined ? lerp(N[k], more[k], h) : more[k];
    return { bot: b };
  };
  // the old page through the camera: zoomed by z and turned by rot about the point w (in the page's world), which is
  // moved to a on the screen, with the robot held to pose p. Gives back the camera, for drawing more on the page
  const cam = (n, p, h, lens, w, z, rot, a) => {
    const ps = toS(w[0], w[1]),
      Sm = zoomAt(ps[0], ps[1], z, rot, a[0], a[1]);
    drawPage(n, Sm, { params: params(p, h, lens), hide: asSet(['cog']) });
    return Sm;
  };
  // the old page through the camera: zoomed by z about the pupil, which is moved to (ax, ay); and with a window cut where
  // the pupil is, showing the mind at scale q, centred on the window
  const view = (n, p, h, lens, z, e0, win) => {
    const e = eye(p),
      ps = toS(e.px, e.py),
      ax = lerp(ps[0], core[0], e0),
      ay = lerp(ps[1], core[1], e0),
      Sm = cam(n, p, h, lens, [e.px, e.py], z, 0, [ax, ay]);
    if (!win) return;
    const rw = e.r * dil(e, z);
    setM(pageM(Sm));
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(e.px, e.py, rw, rw * p.blink, 0, 0, TAU);
    ctx.clip();
    win(ax, ay, qIn * Math.pow((rw * K * z) / rc, DEEP));
    ctx.restore();
  };
  // the mind at scale Z, turned by rot, with its point F (in its own world) at A on the screen
  const mindAt = (Z, F, A, rot) =>
    mul([DPR, 0, 0, DPR, DPR * FX, DPR * FY], mul(TRS(A[0], A[1], rot || 0, Z * K), [1, 0, 0, 1, -F[0], -F[1]]));
  // the mind at scale q with its core at (cx, cy) on screen
  const mindM = (q, cx, cy, rot) => mindAt(q, [MG.cx, MG.cy], [cx, cy], rot);
  return {
    MG,
    home,
    S,
    hk,
    ant0,
    core,
    far,
    rc,
    OPEN,
    DIL,
    qIn,
    DEEP,
    Lc,
    dz,
    dz1,
    dil,
    pose,
    drawn,
    eye,
    bodyPt,
    toBody,
    cam,
    view,
    mindAt,
    mindM,
  };
}
// the mind drawn whole through matrix M, the chip squashed by (sx, sy) about its centre: the chip and the coaching
// arrow over it are drawn on their own so the squash can be applied, everything else as the page draws it
function drawMindAt(n, M, hide, intro, sx, sy) {
  fillAll(world(n).bg);
  drawWorld(n, M, { hide: asSet([...hide, 'hero', 'coach', 'cog']), intro });
  drawProp(n, 'hero', { M, sx, sy }, { intro });
  if (!hide.includes('coach')) drawProp(n, 'coach', { M }, { intro });
}
// a camera point on screen, and a page point through camera Sm (both in CSS pixels)
const onCam = (Sm, q) => [Sm[0] * q[0] + Sm[2] * q[1] + Sm[4], Sm[1] * q[0] + Sm[3] * q[1] + Sm[5]];
// the smallest zoom (as a log, up to 9) for which ok(L) holds, ok being false below it and true above
function zoomFor(ok) {
  let lo = 0,
    hi = 9;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (ok(m)) hi = m;
    else lo = m;
  }
  return hi;
}

/* ---- the ways in, one per chapter. Each has setup(R, L) for rig R and level L, giving back its own s with at least
   tc (the screen is all mind), tA (the bump), tR (the title starts to rise), dur and cues; and draw(t, A, B, s, mind),
   which gives back whether it is in the mind yet. mind(M, w) draws the mind through matrix M, the chip squashed by w ---- */

// where the robot was looking when you clicked
const diveLook0 = R =>
  R.home ? [clamp(smx * 1.15, -1, 1), clamp(smy * 1.15, -1, 1)] : levelBotPose(levelBot(levelGeo())).look;
// the zoom of a dive: a small pull back as it gets set, then faster and faster for Lc (a log) from T0 to tc
function diveZoom(Lc, T0, tc) {
  const { dz } = diveCurve(Lc);
  return t => (t < T0 ? lerp(1, 0.985, sm(t / T0)) : 0.985 * Math.exp((Lc + 0.015) * dz(seg(t, T0, tc))));
}
// inside: the mind through M, its chip squashing on the bump at s.tA, and the title rising, all in place by the end
function diveLand(t, B, s, M, mind) {
  mind(M, 0.14 * E.wobble(t - s.tA, 7.5, 21) * taper(t, s.dur, 0.15));
  const n = s.titleL.length;
  riseLetters(B.n, s.titleL, t, s.tR, 0.045, s.dur - 0.02 - s.tR - 0.045 * (n - 1), M);
}
// the mind's camera after the swallow: it carries on growing, brakes past its size and settles back
const diveBump = (R, tc) => t => lerp(R.qIn, 1, E.backOut(seg(t, tc, tc + 0.38), 2.2));
// the sounds every way in ends on: the screen lighting, the bump, and the pulse running down the wires
const diveEndCues = (tc, tA) => [
  [tc, 'crtOn'],
  [tA, 'pop', { p: 0.7, v: 0.75 }],
  [tA + 0.02, 'thud', { v: 0.35 }],
  ...[0, 1, 2, 3].map(i => [tA + 0.08 + 0.06 * i, 'tick', { p: 0.9 + 0.12 * i, v: 0.35 }]),
];

// 1 Inputs: the blue iris. It blinks, and its eye opens wide with a blue iris round a dark middle where the mind is.
// The camera swings in on a curve (bending one way on odd levels, the other on even), banking a little into it,
// through the blue and into the dark
const DIVE_IRIS = {
  setup(R, L) {
    const side = L % 2 ? 1 : -1,
      tCl = 0.075, // the eye is shut
      T0 = 0.16, // the camera sets off
      tc = 0.84, // the dark middle has swallowed the screen
      tA = tc + 0.1,
      dur = tc + 0.46;
    // the robot: a blink (the iris is there when the eye opens), a bob down, and a stretch up at the camera
    const look0 = diveLook0(R),
      act = t => {
        const sq = Math.sin(Math.PI * seg(t, 0, 0.2)),
          up = Math.sin(Math.PI * seg(t, 0.13, 0.42));
        return R.pose({
          look: t < tCl ? look0.map(v => v * (1 - E.io(t / tCl))) : [0, 0],
          open: t < tCl ? 1 : lerp(1, R.OPEN, E.backOut(seg(t, tCl, tCl + 0.22), 2.2)),
          blink: t < tCl ? 1 - 0.94 * E.i2(t / tCl) : 0.06 + 0.94 * E.o4(seg(t, tCl, tCl + 0.12)),
          crouch: 0.04 + 0.32 * sq - 0.04 * up,
          sx: 1 + 0.06 * sq - 0.04 * up,
          sy: 1 - 0.08 * sq + 0.07 * up,
          lift: 0.05 * up,
        });
      };
    // how much of the pupil the dark middle takes: half at first, all of it once the blue has filled the screen
    const fi = rs => lerp(0.5, 1, sm(seg(Math.log(rs / R.far), Math.log(0.25), Math.log(1.4)))),
      eE = R.eye(act(tc)),
      inner = L => {
        const z = Math.exp(L),
          rs = eE.r * R.dil(eE, z) * K * z;
        return rs * fi(rs);
      },
      Lc = zoomFor(L => inner(L) >= R.rc);
    // the curve: off to one side of the straight line from the eye to the mind, most of all halfway
    const p0 = R.eye(act(0)),
      ps0 = toS(p0.px, p0.py),
      d = [R.core[0] - ps0[0], R.core[1] - ps0[1]],
      len = Math.hypot(d[0], d[1]),
      nrm = len > 1 ? [(-d[1] / len) * side, (d[0] / len) * side] : [side, 0],
      bend = Math.max(0.2 * len, 0.07 * Math.min(W, H));
    return {
      col: CH_BG[0],
      act,
      fi,
      tCl,
      tc,
      tA,
      tR: tc + 0.12,
      dur,
      hold: t => sm(seg(t, 0, tCl * 0.9)),
      zAt: diveZoom(Lc, T0, tc),
      e0: t => E.io(seg(t, 0.05, tc)),
      path: (u, ps) => [0, 1].map(i => lerp(ps[i], R.core[i], u) + nrm[i] * bend * Math.sin(Math.PI * u)),
      // the camera banks into the curve and levels out again as you land
      roll: t => side * 0.09 * Math.sin(Math.PI * seg(t, T0, tc + 0.3)) ** 2,
      qAt: diveBump(R, tc),
      cues: [
        [0, 'blip', { v: 0.5 }],
        [T0, 'whoosh', { d: tc - T0, at: 0.9, v: 0.65 }],
        [tc - 0.22, 'swell', { d: 0.4, v: 0.5 }],
        ...diveEndCues(tc, tA),
      ],
    };
  },
  draw(t, A, B, s, mind) {
    const R = s.R;
    if (t >= s.tc) {
      diveLand(t, B, s, R.mindM(s.qAt(t), R.core[0], R.core[1], s.roll(t)), mind);
      return true;
    }
    const p = s.act(t),
      e = R.eye(p),
      z = s.zAt(t),
      rot = s.roll(t),
      a = s.path(s.e0(t), toS(e.px, e.py)),
      Sm = R.cam(A.n, p, s.hold(t), t < s.tCl, [e.px, e.py], z, rot, a);
    if (t >= s.tCl) {
      // the pupil is blue, with the dark middle in it, and the mind far off in that
      const rw = e.r * R.dil(e, z),
        ri = rw * s.fi(rw * K * z);
      setM(pageM(Sm));
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(e.px, e.py, rw, rw * p.blink, 0, 0, TAU);
      ctx.fillStyle = s.col;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(e.px, e.py, ri, ri * p.blink, 0, 0, TAU);
      ctx.clip();
      mind(R.mindM(R.qIn * Math.pow((ri * K * z) / R.rc, R.DEEP), a[0], a[1], rot), 0);
      ctx.restore();
    }
    return false;
  },
};

// 2 Debugging: the hatch. It braces, the lid on top of its head pops open on a hinge (on the left on odd levels, the
// right on even) and swings over, antenna and all, and it peeks up at it. The opening is lined in red with the mind
// inside. It shuts its eye tight as the camera rises over its head and drops in through the top, the floor of the
// opening falling away under you
const DIVE_HATCH = {
  setup(R, L) {
    const side = L % 2 ? 1 : -1, // 1: the hinge is on the left
      S = R.S,
      HL = 0.27, // how much of the head the lid is
      WALL = 0.09, // how thick the head's walls are, against its size
      RIM = 0.035, // how thick the red lining is
      PH = 1.95, // how far the lid swings open
      tH = 0.07, // the hold is full: the antenna is the robot's from here
      tPop = 0.17, // the lid pops
      tShut = 0.36, // it starts to shut its eye
      T0 = 0.2,
      tc = 0.98,
      tA = tc + 0.1,
      dur = tc + 0.46;
    const look0 = diveLook0(R),
      act = t => {
        const brace = sm(seg(t, 0.02, tPop)) * (1 - sm(seg(t, tPop, tPop + 0.12))),
          up = Math.sin(Math.PI * seg(t, tPop, tPop + 0.3)),
          peek = E.io(seg(t, tPop - 0.04, tPop + 0.24));
        return R.pose({
          look: lerpPt(
            look0.map(v => v * (1 - E.io(seg(t, 0, 0.12)))),
            [-side * 0.3, -0.85],
            peek
          ),
          open: 1,
          blink: 1 - 0.94 * E.io(seg(t, tShut, tShut + 0.14)),
          squint: 0.38 * peek,
          crouch: 0.04 + 0.24 * brace - 0.03 * up,
          sx: 1 + 0.05 * brace - 0.03 * up,
          sy: 1 - 0.07 * brace + 0.06 * up,
          more: { ant: R.ant0, antL: t >= tPop ? 0 : 1 },
        });
      };
    // the opening and the lid, in the head's own frame (its middle, turned with it)
    // (its floor drops away once its eye is shut, deep: 0 to 1)
    const geo = (p, deep) => {
      const d = R.drawn(p),
        bw = S * d.sx,
        bh = S * d.sy,
        yl = -bh / 2 + HL * bh,
        y1 = lerp(yl, bh / 2 - WALL * S, deep),
        // the part of the opening the camera has to fill the screen with: inside the lining, below the head's
        // rounded top corners
        iy0 = -bh / 2 + 0.06 * S,
        iy1 = y1 - RIM * S;
      return {
        bw,
        bh,
        cr: Math.min(S * 0.24, bw / 2, bh / 2),
        yl,
        y1,
        x0: -bw / 2 + WALL * S,
        x1: bw / 2 - WALL * S,
        ix: bw / 2 - (WALL + RIM) * S,
        iy0,
        iy1,
        wy: (iy0 + iy1) / 2,
      };
    };
    // how far it zooms: until that part covers the screen, its middle on the mind's core
    const deep = t => E.io(seg(t, tShut + 0.08, tShut + 0.44)),
      pE = act(tc),
      gE = geo(pE, 1),
      w = R.bodyPt(pE, 0, gE.wy),
      tl = R.bodyPt(pE, -gE.ix, gE.iy0),
      br = R.bodyPt(pE, gE.ix, gE.iy1),
      c = R.core,
      zc = Math.max(
        (c[0] + 2) / ((w[0] - tl[0]) * K),
        (W - c[0] + 2) / ((br[0] - w[0]) * K),
        (c[1] + 2) / ((w[1] - tl[1]) * K),
        (H - c[1] + 2) / ((br[1] - w[1]) * K)
      ),
      Lc = Math.log(zc),
      hs = ((gE.iy1 - gE.iy0) / 2) * K * R.hk,
      // the mind is a room below the opening: it grows more nearly with the camera than the far-off mind in the eye
      DEEP = 0.4;
    return {
      side,
      S,
      RIM,
      col: CH_BG[1],
      act,
      geo,
      deep,
      DEEP,
      tPop,
      tc,
      tA,
      tR: tc + 0.12,
      dur,
      zc,
      hold: t => sm(seg(t, 0, tH)),
      zAt: diveZoom(Lc, T0, tc),
      e0: t => E.io(seg(t, 0.05, tc)),
      // the camera rises over its head first (the page sinks), then drops in
      dip: 0.07 * Math.min(W, H),
      // the mind comes up into the opening as you drop in
      slide: (u, z) => 0.6 * hs * z * (1 - u),
      phi: t => PH * E.backOut(seg(t, tPop, tPop + 0.34), 1.5),
      qAt: diveBump(R, tc),
      cues: [
        [0, 'blip', { v: 0.45 }],
        [tPop - 0.01, 'clack', { p: 0.85, v: 0.5 }],
        [tPop + 0.02, 'lid', { v: 0.8 }],
        [T0 + 0.05, 'whoosh', { d: tc - T0 - 0.05, at: 0.9, v: 0.6 }],
        ...diveEndCues(tc, tA),
      ],
    };
  },
  draw(t, A, B, s, mind) {
    const R = s.R;
    if (t >= s.tc) {
      diveLand(t, B, s, R.mindM(s.qAt(t), R.core[0], R.core[1]), mind);
      return true;
    }
    const p = s.act(t),
      g = s.geo(p, s.deep(t)),
      z = s.zAt(t),
      u = s.e0(t),
      w = R.bodyPt(p, 0, g.wy),
      ps = toS(w[0], w[1]),
      a = [lerp(ps[0], R.core[0], u), lerp(ps[1], R.core[1], u) + s.dip * Math.sin(Math.PI * u)],
      Sm = R.cam(A.n, p, s.hold(t), true, w, z, 0, a);
    if (t < s.tPop) return false;
    const S = s.S,
      ph = s.phi(t),
      op = sat(ph / 0.6);
    setM(pageM(Sm));
    ctx.save();
    R.toBody(p);
    // the opening: the top of the head inside its walls, with the mind in it and a red lining
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-g.bw / 2, -g.bh / 2, g.bw, g.bh, g.cr);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(g.x0, -g.bh, g.x1 - g.x0, g.y1 + g.bh);
    ctx.clip();
    ctx.save();
    mind(R.mindM(R.qIn * Math.pow(z / s.zc, s.DEEP), a[0], a[1] + s.slide(u, z)), 0);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(g.x0, -g.bh);
    ctx.lineTo(g.x0, g.y1);
    ctx.lineTo(g.x1, g.y1);
    ctx.lineTo(g.x1, -g.bh);
    ctx.strokeStyle = s.col;
    ctx.lineWidth = 2 * s.RIM * S * op;
    ctx.stroke();
    ctx.restore();
    // the lid, swung open on its hinge with the antenna on it, red underneath
    const hx = -s.side * (g.bw / 2);
    ctx.translate(hx, g.yl);
    ctx.rotate(-s.side * ph);
    ctx.translate(-hx, -g.yl);
    ctx.beginPath();
    ctx.roundRect(-g.bw / 2, -g.bh / 2, g.bw, g.yl + g.bh / 2, [g.cr, g.cr, 0, 0]);
    ctx.fillStyle = SP.ink;
    ctx.fill();
    if (op > 0.01) {
      ctx.fillStyle = s.col;
      ctx.fillRect(g.x0, g.yl - s.RIM * S * op, g.x1 - g.x0, s.RIM * S * op);
    }
    ctx.strokeStyle = SP.ink;
    ctx.lineCap = 'round';
    botAntenna(S, { ant: R.ant0, lamp: R.home ? SP.white : null }, g.bh, SP.ink, S * 0.1);
    ctx.restore();
    return false;
  },
};

// 3 Sharing: the wire. It looks up, the lamp on its antenna lights in a wire's colour (a different wire from level to
// level), and the camera flies into the lamp. Inside, the colour is that wire seen from right up close: the camera
// pulls back along it, riding it across the mind into its pin on the chip
const DIVE_WIRE = {
  setup(R, L) {
    const S = R.S,
      on = [0, 1, 2, 3].filter(i => game.wire[i] >= 0),
      ci = on.length ? on[L % on.length] : L % 4,
      // where on the wire you come in: halfway along, clear of its tag, and on a corner of its drawn line (44 pieces)
      // so the wire is exactly there
      u0 = 21 / 44,
      tH = 0.07,
      tLit = 0.1, // the lamp starts to light
      T0 = 0.16,
      tc = 0.8, // the lamp has swallowed the screen
      tE = tc + 0.74, // the ride is over
      dur = tE + 0.04,
      tA = tE - 0.16;
    const look0 = diveLook0(R),
      act = t => {
        const up = E.io(seg(t, 0, 0.22)),
          lit = Math.sin(Math.PI * seg(t, tLit, tLit + 0.32));
        return R.pose({
          look: lerpPt(look0, [0, -0.95], up),
          open: lerp(1, 1.12, up),
          crouch: 0.04 - 0.03 * lit,
          sx: 1 - 0.03 * lit,
          sy: 1 + 0.05 * lit,
          // the antenna stands up straight as its lamp lights
          more: { ant: lerp(R.ant0, 0, E.backOut(seg(t, tH, tH + 0.3), 2)) },
        });
      };
    // the lamp: the ball at the antenna's tip, in the page's world
    const tip = p => {
        const d = R.drawn(p),
          ah = S * 0.3;
        return R.bodyPt(p, Math.sin(d.ant) * ah, (-S * d.sy) / 2 - Math.cos(d.ant) * ah);
      },
      rb1 = 0.12 * S * R.hk, // the lit lamp's radius: a little bigger than the ball
      rcC = 1.06 * Math.hypot(W / 2, H / 2),
      Lc = Math.log(rcC / (rb1 * K)),
      wire = () => cablePts(R.MG, clock, 0, 0)[ci];
    // how close the wire is inside the lamp: its 12 units just wider than the screen across the way it runs, so its
    // edges come in as soon as the lamp has filled the screen
    const P0 = wire(),
      da = bez(P0, u0 - 1 / 44),
      db = bez(P0, u0 + 1 / 44),
      dl = Math.hypot(db[0] - da[0], db[1] - da[1]) || 1,
      across = Math.max(
        ...[0, W].flatMap(x =>
          [0, H].map(y => Math.abs(((x - W / 2) * (da[1] - db[1]) + (y - H / 2) * (db[0] - da[0])) / dl))
        )
      ),
      L1 = Math.log((1.04 * across) / (6 * K)),
      // the pull back: off at once (the dive in carries on into it), easing to a stop at rest
      a1 = clamp((3.2 * (tE - tc)) / L1, 0.3, 1.2),
      f = u => a1 * u + (3 - 2 * a1) * u * u + (a1 - 2) * u * u * u;
    return {
      act,
      tip,
      ci,
      u0,
      L1,
      f,
      tc,
      tE,
      tA,
      tR: tE - 0.36,
      tP: tE - 0.3,
      dur,
      hold: t => sm(seg(t, 0, tH)),
      zAt: diveZoom(Lc, T0, tc),
      e0: t => E.io(seg(t, 0.05, tc)),
      rb: t => rb1 * E.backOut(seg(t, tLit, tLit + 0.26), 1.8),
      wire,
      cues: [
        [tLit, 'blip', { p: 1.2, v: 0.5 }],
        [T0, 'whoosh', { d: tc - T0, at: 0.9, v: 0.6 }],
        [tc, 'crtOn'],
        [tc + 0.05, 'slide', { v: 0.4 }],
        [tA, 'pop', { p: 0.8, v: 0.7 }],
        [tA + 0.02, 'thud', { v: 0.3 }],
        ...[0, 1, 2].map(i => [tA + 0.08 + 0.06 * i, 'tick', { p: 1 + 0.12 * i, v: 0.3 }]),
      ],
    };
  },
  draw(t, A, B, s, mind) {
    const R = s.R;
    if (t < s.tc) {
      const p = s.act(t),
        w = s.tip(p),
        z = s.zAt(t),
        u = s.e0(t),
        ps = toS(w[0], w[1]),
        a = [lerp(ps[0], W / 2, u), lerp(ps[1], H / 2, u)],
        Sm = R.cam(A.n, p, s.hold(t), true, w, z, 0, a),
        r = s.rb(t);
      if (r > 0.01) {
        setM(pageM(Sm));
        ctx.save();
        ctx.beginPath();
        ctx.arc(w[0], w[1], r, 0, TAU);
        ctx.clip();
        mind(R.mindAt(Math.exp(s.L1), bez(s.wire(), s.u0), a), 0);
        ctx.restore();
      }
      return false;
    }
    // the ride: pulling back along the wire, to the point where it plugs in, which comes to rest where it lives
    const u = seg(t, s.tc, s.tE),
      g = sm(u),
      P = s.wire(),
      end = toS(P[3][0], P[3][1]);
    diveLand(
      t,
      B,
      s,
      R.mindAt(Math.exp(s.L1 * (1 - s.f(u))), bez(P, lerp(s.u0, 1, g)), [
        lerp(W / 2, end[0], g),
        lerp(H / 2, end[1], g),
      ]),
      mind
    );
    return true;
  },
};

// 4 Combos: the reel. It pulls its antenna down like a slot machine's lever, and its eye spins like a reel: the pupil
// rolls away and the wires' colours roll past, a few more on later levels, until the mind rolls into place, runs a
// touch past and settles. The camera dives into it
const DIVE_REEL = {
  setup(R, L) {
    const n = 4 + (L % 3), // how many places the reel rolls on
      c0 = L % 4, // the colour it starts on
      tH = 0.06,
      tPull = 0.2, // the lever is all the way down
      t1 = 0.16, // the reel sets off
      t2 = 0.86, // and has settled
      T0 = 0.1,
      tc = 1.1,
      tA = tc + 0.1,
      dur = tc + 0.46;
    const look0 = diveLook0(R),
      act = t => {
        const dn = Math.sin(Math.PI * seg(t, tH, 0.36)),
          // the lever: pulled down to one side, then let go: it springs back up and wobbles still
          ant = t < tPull ? lerp(R.ant0, 1.2, sm(seg(t, tH, tPull))) : 1.2 * (1 - E.spring(t - tPull, 8, 15));
        return R.pose({
          look: look0.map(v => v * (1 - E.io(seg(t, 0, 0.13)))),
          open: lerp(1, R.OPEN, E.backOut(seg(t, 0.06, 0.32), 2)),
          crouch: 0.04 + 0.2 * dn,
          sx: 1 + 0.04 * dn,
          sy: 1 - 0.05 * dn,
          rot: 0.05 * dn,
          more: { ant, squint: 0, pupil: 1 },
        });
      },
      // where the reel is, in places: it picks up speed, slows, runs a touch past and settles back (as reelRoll)
      pos = t => {
        const u = seg(t, t1, t2),
          w = Math.min(1, u / 0.8),
          v = sat((u - 0.45) / 0.55);
        return n * w * w * (3 - 2 * w) + 0.36 * Math.sin(Math.PI * v) * (1 - v);
      };
    const cues = [
      [tH, 'creak', { d: 0.14, v: 0.3 }],
      [tPull, 'clunk', { p: 1.3, v: 0.35 }],
      [T0 + 0.6, 'whoosh', { d: tc - T0 - 0.6, at: 0.9, v: 0.6 }],
      ...diveEndCues(tc, tA),
    ];
    // a click as each place rolls by, and a clack as it catches
    for (let k = 1, t = t1; t < t2 && k <= n; t += 1 / 240)
      if (pos(t) >= k - 0.5) cues.push([t, 'ratchet', { p: 0.9 + 0.05 * k++, v: 0.35 }]);
    cues.push([t1 + (t2 - t1) * 0.8, 'clack', { p: 1.1, v: 0.45 }]);
    return {
      n,
      c0,
      act,
      pos,
      t1,
      t2,
      tc,
      tA,
      tR: tc + 0.12,
      dur,
      hold: t => sm(seg(t, 0, tH)),
      zAt: diveZoom(R.Lc, T0, tc),
      e0: t => E.io(seg(t, 0.05, tc)),
      qAt: diveBump(R, tc),
      cues,
    };
  },
  draw(t, A, B, s, mind) {
    const R = s.R;
    if (t >= s.tc) {
      diveLand(t, B, s, R.mindM(s.qAt(t), R.core[0], R.core[1]), mind);
      return true;
    }
    const p = s.act(t),
      e = R.eye(p),
      z = s.zAt(t),
      u = s.e0(t),
      ps = toS(e.px, e.py),
      a = [lerp(ps[0], R.core[0], u), lerp(ps[1], R.core[1], u)],
      Sm = R.cam(A.n, p, s.hold(t), true, [e.px, e.py], z, 0, a);
    if (t < s.t1) return false;
    // the reel, behind the eye's white: each place a pupil-sized disc, squeezed as it rolls round the drum
    const pos = s.pos(t),
      D = e.er * 1.3,
      rw = e.r * R.dil(e, z);
    setM(pageM(Sm));
    ctx.save();
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.er, 0, TAU);
    ctx.fillStyle = SP.white;
    ctx.fill();
    ctx.clip();
    for (let k = Math.max(0, Math.floor(pos - 1.3)); k <= Math.min(s.n, Math.ceil(pos + 1.3)); k++) {
      const f = k - pos,
        y = e.py - f * D,
        sq = Math.cos(clamp(f * 0.8, -1.5, 1.5));
      if (k < s.n) {
        // once it has settled, the places round the mind shrink away and leave the eye to it
        const r = e.r * (1 - sm(seg(t, s.t2 - 0.1, s.t2 + 0.16)));
        if (r < 0.01) continue;
        ctx.beginPath();
        ctx.ellipse(e.px, y, r, r * sq, 0, 0, TAU);
        ctx.fillStyle = k ? CABC[(s.c0 + k) % 4] : SP.ink;
        ctx.fill();
        continue;
      }
      // the last place is the mind, and it opens as the camera comes in
      const c = onCam(Sm, toS(e.px, y));
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(e.px, y, rw, rw * sq, 0, 0, TAU);
      ctx.clip();
      mind(R.mindM(R.qIn * Math.pow((rw * K * z) / R.rc, R.DEEP), c[0], c[1]), 0);
      ctx.restore();
      setM(pageM(Sm));
    }
    ctx.restore();
    return false;
  },
};
const DIVE_WAYS = [DIVE_IRIS, DIVE_HATCH, DIVE_WIRE, DIVE_REEL];
// the way into level L: its own way (each chapter starts one further round, so level 5 is not level 1 again), moved
// on one if the last dive went that way
let lastDive = -1;
function diveWayOf(L) {
  const k = (chapterOf(L) + L) % DIVE_WAYS.length;
  return k === lastDive ? (k + 1) % DIVE_WAYS.length : k;
}

// Home or Levels to the Mind: into the robot's head, a different way from last time (diveWayOf)
// (DIVE.way, if set, picks one for the bench and the tests)
const DIVE = {
  name: 'dive',
  way: -1,
  needA: false,
  needB: false,
  hideB: (t, s) => (s ? s.titleL : []),
  introB: (k, t, s) => {
    if (!s) return 1;
    if (k === 'pulse') return seg(t, s.tP, s.tP + 0.5);
    // the chip's light is off on the way in and pops on as you land
    if (k === 'core') return E.backOut(seg(t, s.tA - 0.03, s.tA + 0.26), 2.6);
    return 1;
  },
  setup(A, B) {
    const R = eyeRig(A.n),
      L = game.cur,
      k = DIVE.way >= 0 ? DIVE.way : diveWayOf(L),
      s = DIVE_WAYS[k].setup(R, L);
    lastDive = k;
    return Object.assign(s, {
      R,
      k,
      titleL: Ldefs(B.n),
      tP: s.tP === undefined ? s.tc - 0.05 : s.tP,
      kickAt: s.tA,
    });
  },
  draw(t, A, B, s) {
    frame(0, 0);
    const intro = k => DIVE.introB(k, t, s),
      hide = DIVE.hideB(t, s),
      inside = DIVE_WAYS[s.k].draw(t, A, B, s, (M, w) => drawMindAt(B.n, M, hide, intro, 1 + w, 1 - w));
    setM(DF());
    drawProp(inside ? B.n : A.n, 'cog');
  },
};

// the dive pinned to one way in (k: 0 to 3), whatever level is on: for the transition bench
const diveAs = k =>
  Object.assign({}, DIVE, {
    setup(A, B) {
      const was = DIVE.way;
      DIVE.way = k;
      try {
        return DIVE.setup(A, B);
      } finally {
        DIVE.way = was;
      }
    },
  });

/* ---- Mind back to Home or Levels: pulled back out of the eye.
   The mind shrinks away into the pupil at once and the camera pulls back from the robot, braking as the whole page comes
   into view. As you pop out of its eye the robot flinches, squeezing its eye shut, springs up in a little hop, lands,
   blinks once more, and goes back to what it was doing. ---- */
const DIVE_OUT = {
  name: 'dive-out',
  needA: false,
  needB: false,
  setup(A, B) {
    const R = eyeRig(B.n),
      tw = 0.62, // how long the pull out takes
      tF = 0.4, // the flinch, as you pop out of the eye
      tB1 = 0.48, // the eye is squeezed shut
      tB2 = 0.83, // the flicker
      dur = 0.98;
    // how deep the camera is, as a log: Lm of mind ahead of the window, then Lc of zoom on the page. It is the dive in
    // played the other way: it sets off at once, runs out through the iris at the speed the dive came in,
    // and brakes as the page comes into view, overshooting a touch
    const Lm = -Math.log(R.qIn),
      Lt = R.Lc + Lm,
      v1 = (R.Lc * R.dz1) / tw,
      ta = (2 * Lm) / v1,
      tz = ta + tw,
      depth = t =>
        t < ta
          ? Lt - (v1 * t * t) / (2 * ta)
          : R.Lc * R.dz(1 - seg(t, ta, tz)) - 0.035 * Math.sin(Math.PI * seg(t, tz - 0.16, tz + 0.2));
    // the mind shrinks at full rate while it fills the screen, and more slowly once the pupil's edge is in view
    const NQ = 80,
      lq = [0];
    for (let i = 1; i <= NQ; i++) {
      const L = Lt * ((i - 0.5) / NQ);
      lq.push(lq[i - 1] + (Lt / NQ) * lerp(R.DEEP, 1, sm(seg(L, R.Lc - 0.3, R.Lc + 0.15))));
    }
    const qAt = L => {
      const f = clamp((L / Lt) * NQ, 0, NQ),
        i = Math.min(NQ - 1, Math.floor(f));
      return Math.exp(lerp(lq[i], lq[i + 1], f - i) - lq[NQ]);
    };
    // the robot: wide-eyed while you come out. As you pop out of its eye it flinches, squashing down with the eye
    // squeezed shut, springs up in a little hop, lands, and flickers its eye once more
    const tUp = tF + 0.14,
      tL = tUp + 0.15,
      // a blink that is shut (as far as depth2) at time a and takes d all told, quick to shut and slower to open
      blinkAt2 = (t, a, d, depth2) => {
        const u = seg(t, a - d * 0.4, a + d * 0.6);
        return u <= 0 || u >= 1 ? 1 : 1 - depth2 * Math.sin(Math.PI * Math.pow(u, 0.7));
      },
      act = t => {
        const dn = Math.sin(Math.PI * seg(t, tF, tUp)),
          u = seg(t, tUp, tL),
          air = u > 0 && u < 1 ? 1 : 0,
          L = landing(t - tL, 1),
          lq = L ? L.sq : 0;
        return R.pose({
          open: lerp(R.OPEN, 1, E.io(seg(t, tB1, tB1 + 0.12))),
          blink: blinkAt2(t, tB1, 0.17, 0.94) * blinkAt2(t, tB2, 0.11, 0.5),
          lift: 0.26 * jumpY(u) * air,
          tuck: 0.45 * Math.sin(Math.PI * u),
          sy: 1 - 0.12 * dn + 0.08 * Math.sin(Math.PI * seg(t, tUp - 0.04, tUp + 0.08)) - 0.15 * lq,
          sx: 1 + 0.08 * dn - 0.04 * Math.sin(Math.PI * seg(t, tUp - 0.04, tUp + 0.08)) + 0.1 * lq,
          crouch: 0.04 + 0.45 * dn + 0.45 * (L ? L.cr : 0),
        });
      },
      hold = t => 1 - sm(seg(t, tL, dur - 0.03));
    const cues = [
      [0, 'whoosh', { d: 0.5, up: false, at: 0.15, v: 0.6 }],
      [tF, 'pop', { p: 1.1, v: 0.6 }],
      [tUp, 'boing', { p: 1.4, v: 0.3 }],
      [tL, 'clack', { p: 1.2, v: 0.35 }],
      [tB2 - 0.03, 'blip', { p: 1.4, v: 0.25 }],
    ];
    return { R, depth, qAt, act, hold, ta, tz, tB1, cues, dur, kickAt: tL };
  },
  draw(t, A, B, s) {
    frame(0, 0);
    const R = s.R,
      L = s.depth(t),
      q = s.qAt(L),
      mind = (cx, cy, qq) => drawMindAt(A.n, R.mindM(qq, cx, cy), [], null, 1, 1);
    if (L >= R.Lc) mind(R.core[0], R.core[1], q);
    else {
      // through the pupil until the first blink shuts it; when the eye opens it is just an eye. The pupil slides from the
      // middle back to the robot just as it slid in, so every depth is framed the way the dive framed it
      const p = s.act(t),
        u = 1 - seg(t, s.ta, s.tz),
        e0 = E.io(0.15 + 0.85 * u) - E.io(0.15) * (1 - u);
      R.view(B.n, p, s.hold(t), t >= s.tB1, Math.exp(L), e0, t < s.tB1 ? (cx, cy) => mind(cx, cy, q) : null);
    }
    setM(DF());
    drawProp(L >= R.Lc ? A.n : B.n, 'cog');
  },
};
