'use strict';

/* test: the small square runs the course. At each thing it does the move that thing's wire is plugged into; a wrong one is a crash.
   It runs the course once, at one steady speed, and stops at the end. Each thing shows how it went on the course
   itself: one it got past settles out of the way, one it crashed into keeps the dent. The white disc by the title keeps
   score: a slot for each thing, ticked or crossed as the robot gets to it, and once the run is over one big check
   (all clean) or cross (it crashed). */
// the big disc: white, and once the run is over (d, 0 to 1, draws it in) a green disc swells out of the middle with a
// white check for a clean run (m 0), or a red one with a cross for a crash (m 1), the mark drawn in like a pen stroke.
// sh: how long since it crashed (it sways once, gently)
function drawCheck(x, y, r, m, d, sh, grow) {
  if (grow <= 0) return;
  r *= grow;
  x += r * 0.04 * E.wobble(sh, 3.5, 9);
  circ(x, y, r, SP.white);
  if (d <= 0) return;
  const ok = m < 0.5;
  circ(x, y, r * 0.84 * E.backOut(sat(d * 1.7), 1.8), ok ? OK_GREEN : SP.red);
  markStroke(x, y, r * 0.42, ok, SP.white, r * 0.17, E.io(sat(d * 1.9 - 0.45)));
}
/* ---- the course camera
   The run is what you are watching, so the camera comes in on it once the robot has landed: the robot drawn big, a
   little left of centre with the course coming at it, and the floor where it was. It moves like a calm camera operator.
   Before a jump it has already eased back far enough that the top of the jump clears the brain panel, and it holds
   that wider view between jumps that come close together rather than going in and out again. It follows the robot on
   a smoothed path, so a knock back never jolts it. Once the robot is past the last thing it eases out to the whole
   course, and the run is over only when it is out (overC), so every page change finds it wide. Its zoom never changes
   faster than about CAM_V a second, and changes speed smoothly. Learning runs and reduced motion keep it wide. */
const CAM_Z = () => P2(1.45, 1.3),
  CAM_IN = 2.2, // seconds to come in on the robot once it has landed
  CAM_OUT = 1.8, // lap seconds to ease out to the whole course after the last thing
  CAM_V = 0.26, // the fastest the zoom changes for a jump, a lap second
  CAM_HOLD = 2.4, // jumps closer together than this (lap seconds) are filmed from one wider view
  CAM_DT = 1 / 30; // the camera's path is worked out at this step
let lastCam = null; // the camera as last drawn, for the tests and the page changes that start from it
let camC = { key: '', T: null };
// the camera's zoom and aim through a whole run, worked out once per plan, start and screen: at each lap time (from
// c0, where the robot sets off), how close it can be with the top of the robot under the brain panel, with close dips
// joined, every change slowed to CAM_V and eased, and how it pans (the robot's place, smoothed). Gives back at(c)
function camTrack(P, G, c0) {
  const key = planC.key + '|' + c0.toFixed(4) + '|' + W + 'x' + H;
  if (camC.key === key) return camC.T;
  const x0 = G.x0,
    x1 = -x0,
    room = G.gy - G.brain[3] - 18,
    tall = RB * 1.8,
    ZM = CAM_Z(),
    E0 = endOf(P),
    cLast = Math.max(...P.slots.map(q => q.tr)),
    c1 = Math.max(E0.c + STOP_T + 1, cLast + CAM_OUT + 1),
    N = Math.ceil((c1 - c0) / CAM_DT) + 1,
    z = new Float64Array(N),
    xs = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const p = runnerPoseC(c0 + i * CAM_DT, x0, x1);
    z[i] = clamp(room / (Math.max(0, p.hy) + tall), 1, ZM);
    xs[i] = p.x;
  }
  // after the last thing it stays as wide as it was then: it is about to ease out anyway
  const iL = Math.max(0, Math.min(N - 1, Math.round((cLast - c0) / CAM_DT)));
  for (let i = iL + 1; i < N; i++) z[i] = Math.min(z[i], z[iL]);
  // jumps close together: the dips between them are joined (the closing of the zoom by a window CAM_HOLD wide)
  const win = Math.round(CAM_HOLD / 2 / CAM_DT),
    slide = (v, f) => {
      const o = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        let m = v[i];
        for (let j = Math.max(0, i - win); j <= Math.min(N - 1, i + win); j++) m = f(m, v[j]);
        o[i] = m;
      }
      return o;
    };
  const zo = slide(slide(z, Math.min), Math.max);
  // no faster than CAM_V: a dip is reached in good time and left slowly, with a flat stretch either side of it as wide
  // as the easing below, so the easing can never take it closer than it may be
  // (a flat stretch: the lowest within flat either side; then the slope: no more than CAM_V a second from the next)
  const flat = 0.5,
    win2 = Math.round(flat / CAM_DT),
    zr = new Float64Array(N),
    dz = CAM_V * CAM_DT;
  for (let i = 0; i < N; i++) {
    let m = zo[i];
    for (let j = Math.max(0, i - win2); j <= Math.min(N - 1, i + win2); j++) m = Math.min(m, zo[j]);
    zr[i] = m;
  }
  for (let i = 1; i < N; i++) zr[i] = Math.min(zr[i], zr[i - 1] + dz);
  for (let i = N - 2; i >= 0; i--) zr[i] = Math.min(zr[i], zr[i + 1] + dz);
  // eased: two passes of a running average, each a quarter of a second wide
  const box = (v, w) => {
    const o = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      let sum = 0,
        n = 0;
      for (let j = i - w; j <= i + w; j++) {
        sum += v[clamp(j, 0, N - 1)];
        n++;
      }
      o[i] = sum / n;
    }
    return o;
  };
  const wz = Math.round(flat / 4 / CAM_DT),
    zs = box(box(zr, wz), wz),
    wx = Math.round(0.3 / CAM_DT),
    xf = box(box(box(xs, wx), wx), wx);
  const at = c => {
    const f = clamp((c - c0) / CAM_DT, 0, N - 1),
      i = Math.min(N - 2, Math.floor(f)),
      u = f - i,
      // out to the whole course after the last thing
      out = 1 - sm(sat((c - cLast - 0.15) / CAM_OUT));
    return { z: 1 + (lerp(zs[i], zs[i + 1], u) - 1) * out, x: lerp(xf[i], xf[i + 1], u) };
  };
  camC = { key, T: { at, c0 } };
  return camC.T;
}
// the camera at page time t on the Test page with geometry G: { z, F, Fs } (a course point F lands on screen point Fs,
// and it is z times bigger), or null when it is wide
function courseCam(t, G) {
  const R = testRun;
  if (!R || RM || !loaded || R.train) return (lastCam = null);
  // it comes in once the robot has landed and the page is still (on Run again, once its wire is home: camPt)
  const inPt = R.camPt !== undefined ? R.camPt : R.landPt;
  if (R.camT0 === undefined && !busy && (inPt === undefined || t >= inPt)) R.camT0 = clock;
  let e = R.camT0 === undefined ? 0 : sm(sat((clock - R.camT0) / CAM_IN));
  // leaving the page, the camera pulls back out, unless the way out takes the robot with it (keepCam)
  if (TR && pageOf(TR.A.n) === 2 && !TR.tr.keepCam) e *= 1 - sm(sat((clock - TR.t0) / 0.3));
  if (e <= 0.0005) return (lastCam = null);
  const P = plan(),
    c0 = R.holdT === undefined ? 0 : lapT(R.holdT, P),
    T = camTrack(P, G, c0),
    at = T.at(Math.max(c0, lapT(t, P))),
    z = lerp(1, at.z, e),
    x0 = G.x0,
    x1 = -x0,
    hop = (x1 - x0) / HOPS,
    hw = W / K / 2,
    m = sat((z - 1) / (CAM_Z() - 1));
  // a little ahead of the robot, and never past either end of the course: as it nears an end it slows into it
  // rather than stopping dead, and the nearer the camera is to the whole course the less it can move off the middle
  const v = at.x + hop * 1.1,
    // (how far it may aim off the middle; on a wide screen nearly out, that runs smoothly down to nothing)
    room = 40 * Math.log1p(Math.exp((x1 + 90 - hw / z) / 40)) + 1e-6,
    fx = v / Math.pow(1 + Math.pow(Math.abs(v) / room, 4), 0.25);
  return (lastCam = { z, F: [fx, G.gy], Fs: [lerp(fx, 0, m), G.gy] });
}
// course point to screen point, under the camera
const camPt = (C, x, y) => (C ? [C.Fs[0] + (x - C.F[0]) * C.z, C.Fs[1] + (y - C.F[1]) * C.z] : [x, y]);
// draws fn with the course camera on
function withCam(C, fn) {
  if (!C) return fn();
  ctx.save();
  ctx.transform(C.z, 0, 0, C.z, C.Fs[0] - C.z * C.F[0], C.Fs[1] - C.z * C.F[1]);
  fn();
  ctx.restore();
}
// the score while it runs: a slot for each thing on the course, in a row across the disc. A thing still to come shows
// faintly; the one the robot is heading for is drawn full and a little bigger; one it has got to turns into a check
// or a cross with a pop. When the run is over they shrink away as the big mark draws in, and when it goes again
// (R.was) they come back as the mark goes
function drawRing(px, py, pr, R, P) {
  const vv = R.verdict ? clock - R.vT : -1,
    d0 = R.verdict === 'pass' ? 0.16 : 0,
    fade = vv >= 0 ? E.io(sat((vv - d0) / 0.3)) : R.was ? 1 - E.io(sat((clock - R.was.t0 - 0.12) / 0.45)) : 0;
  if (fade >= 1) return;
  const n = P.slots.length,
    gap = pr * (n > 2 ? 0.58 : 0.7),
    pip = pr * 0.24 * (1 - fade),
    next = P.slots.find(q => !R.seen[q.k]),
    a0 = ctx.globalAlpha;
  P.slots.forEach((q, i) => {
    const x = px + (i - (n - 1) / 2) * gap,
      si = SENS.indexOf(q.type),
      st = R.seen[q.k] && R.seenT && R.seenT[q.k] !== undefined ? clock - R.seenT[q.k] : R.seen[q.k] ? 9 : -1,
      big = ease1('ringNext' + i, q === next && !R.verdict ? 1 : 0, 24),
      r = pip * (1 + 0.14 * big);
    if (st < 0.12) {
      // still to come: its picture, faint until the robot is heading for it
      ctx.globalAlpha = a0 * (0.35 + 0.65 * big) * (st >= 0 ? 1 - st / 0.12 : 1);
      circ(x, py, r, mixH(SP.white, CABC[si], 0.18));
      thingGlyph(q.type, x, py, r * 0.8, CABC[si]);
      ctx.globalAlpha = a0;
    }
    if (st >= 0) {
      const k = E.backOut(sat(st / 0.3), 2.4);
      ctx.save();
      ctx.translate(x, py);
      ctx.scale(k, k);
      resultMark(0, 0, pip, q.ok);
      ctx.restore();
    }
  });
}
// the stars under the check, stamped in one after another (and shrinking away when the run goes again)
function drawStars(px, py, pr, R) {
  const was = !R.verdict && R.was && R.was.verdict === 'pass' ? 1 - E.io(sat((clock - R.was.t0) / 0.3)) : 0;
  if ((R.verdict !== 'pass' || R.passPt === undefined) && was <= 0) return;
  const k = Math.sqrt(pr / P2(118, 110)), // a smaller ring (a phone on its side) gets smaller stars, closer in
    n = was > 0 ? R.was.stars : R.stars || 1,
    y = py + pr + P2(62, 48) * k,
    gap = P2(86, 100) * k,
    sz = P2(30, 36) * k;
  for (let k = 0; k < 3; k++) {
    const v = was > 0 ? 9 : clock - R.vT - 0.5 - 0.12 * k;
    if (v <= 0) continue;
    const q = sat(v / 0.34),
      e = E.backOut(q, 2.6) * (was > 0 ? was : 1),
      x = px + (k - 1) * gap;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((1 - q) * -0.9);
    ctx.scale(e, e);
    star(0, 0, sz, k < n, k < n ? SP.white : rgba(SP.white, 0.45));
    ctx.restore();
    if (k < n && v < 0.5) ring(x, y, sz * (1 + 2 * E.o4(v / 0.5)), 5 * (1 - v / 0.5), SP.white);
  }
}
// where things sit on the test page: the result ring (px, py, pr), the course (x0 to -x0, floor at gy), the brain
// panel, and the title (tx, ty, ts: its left, baseline and size before big text)
const testGeo = () => {
  const hv = H / 2 / K,
    gy = Math.min(P2(335, 600), hv - DOCKW - P2(86, 40)),
    ts = fit('Test', P2(240, 480), P2(120, 300), BIG);
  // a phone on its side: under the title there is only room for a squashed brain, so the title, a slim brain and
  // the ring share one row along the top, and the course gets everything under it
  if (!PORT && (gy + 50) * K < 130) {
    const backB = clamp(H * 0.034, 14, 34) + clamp(Math.min(W, H) * 0.018, 14, 17) * 2.3,
      top = Math.max(-hv + 70, (backB + 10) / K - hv),
      bh = 140,
      mid = top + bh / 2,
      pr = 74,
      ig = iconGeo(),
      px = ig.x - ig.L / 2 - 30 - pr,
      bx = -730 + measure('Test', ts * (1 + 0.25 * bigA), BIG) + 50;
    return {
      px,
      py: mid,
      pr,
      x0: -730,
      gy: Math.min(335, hv - DOCKW - 74),
      brain: [bx, top, px - pr - 48, top + bh],
      tx: -730,
      ty: mid + ts * 0.36,
      ts,
      slim: true,
    };
  }
  return {
    px: P2(590, 250),
    // on a short phone the result ring comes down a little, clear of the settings icon in the corner
    py: P2(-90, Math.max(-560, -hv + 266)),
    pr: P2(118, 110),
    x0: P2(-730, -400),
    gy,
    brain: PORT ? [-400, -330, 400, gy - 230] : [-730, -265, 400, Math.min(125, gy - 215)],
    tx: P2(-730, -400),
    ty: P2(-300, -470),
    ts,
    slim: false,
  };
};
const PIT = [-0.15, 1.15]; // a gap's edges, in hops from the start of the hop it sits in
// the colours of the faint grid behind the course and of the ticks along its floor, made once
const GRID_C = [
    [false, rgba(SP.white, 0.045)],
    [true, rgba(SP.white, 0.09)],
  ],
  TICK_C = [rgba(SP.white, 0.1), rgba(SP.white, 0.22)];
// the robot's scuff on something it crashed into: two short white scrapes centred on (x, y), turned by a, k 0 to 1
function scuff(x, y, a, k) {
  if (k <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.globalAlpha *= sat(k);
  ctx.strokeStyle = SP.white;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-8, -3.5);
  ctx.lineTo(7, -3.5);
  ctx.moveTo(-5, 3.5);
  ctx.lineTo(9, 3.5);
  ctx.stroke();
  ctx.restore();
}
/* one thing on the course, standing on the floor at gy. s: 0..1 grows it in; c: lap time (for the bug). fx (from
   thingFx, the Test page only) is how it went, shown on the thing itself: one the robot got past settles out of the
   way (the spike's tip flops over, the bar swings up, a step rises in the hole, the bug is zapped flat), one it
   crashed into keeps the dent and the robot's white scuff, and on the way back it springs back up as new once the
   wire has gone over it (sp). Without fx it is drawn the way the run plays it, as the stages show it */
function drawThing(q, x, gy, s, c, x0, x1, fx) {
  if (s <= 0) return;
  const hop = (x1 - x0) / HOPS,
    ok = fx && fx.k === 'ok' ? fx.a : 0,
    hit = fx && fx.k === 'hit' ? fx.a : 0,
    jolt = hit > 0 ? E.wobble(fx.ht, 7, 26) : 0, // knocked as it is hit
    pop = fx && fx.sp >= 0 ? E.wobble(fx.sp, 6, 20) : 0; // and a springy wobble as it comes back up as new
  ctx.save();
  ctx.translate(x, gy);
  ctx.scale(s * (1 - 0.06 * pop), s * (1 + 0.16 * pop));
  ctx.fillStyle = SP.ink;
  if (q.type === 'spike') {
    // bent over: its top third folds forward like a bent nail. Broken: the tip knocked off, leaving a notched stump,
    // the spike leaning back the way the robot came
    const b = E.backOut(ok, 1.5),
      A = lerpPt(lerpPt([-6.5, -24.5], [-7, -27], b), [-6, -25], hit),
      T = lerpPt(lerpPt([0, -38], [15, -31], b), [0.5, -20], hit),
      B = lerpPt(lerpPt([6.5, -24.5], [3, -19], b), [6, -26], hit);
    ctx.rotate(-0.2 * hit + 0.06 * jolt);
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(A[0], A[1]);
    ctx.lineTo(T[0], T[1]);
    ctx.lineTo(B[0], B[1]);
    ctx.lineTo(18, 0);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = SP.ink;
    ctx.fill();
    if (b > 0.01) ctx.stroke(); // (a bent tip is rounded off a little)
    scuff(-7, -13, -1.05, hit);
  } else if (q.type === 'bar') {
    ctx.fillStyle = '#2A2A28';
    ctx.fillRect(31, -80, 7, 80);
    ctx.fillRect(25, -4, 19, 4);
    // the beam turns on the top of its post: swung up out of the way, or knocked crooked, its free end drooping
    const ang = 1.2 * E.backOut(ok, 1.6) - 0.16 * hit + 0.1 * jolt;
    ctx.translate(34.5, -61);
    ctx.rotate(ang);
    ctx.translate(-34.5, 61);
    rr(0, -61, 84, 18, 6);
    ctx.fillStyle = SP.ink;
    ctx.fill();
    ctx.fillStyle = SP.yellow;
    for (let k = -2; k <= 2; k++) ctx.fillRect(k * 15 - 4, -65, 8, 8);
    // the dent where its head hit: a bite out of the beam's end, and the scuff beside it
    if (hit > 0) circ(-42, -61, 8 * hit, SP.blue);
    scuff(-20, -61, 0.1, hit);
  } else if (q.type === 'gap') {
    const l = (PIT[0] - 0.5) * hop,
      r = (PIT[1] - 0.5) * hop;
    ctx.fillStyle = SP.blue;
    ctx.fillRect(l, -2, r - l, 46);
    if (hit > 0) {
      // the far lip chipped where it clawed its way out, and its scrapes down the wall
      ctx.beginPath();
      ctx.moveTo(r - 1, -2);
      ctx.lineTo(r + 13 * hit, -2);
      ctx.lineTo(r - 1, 12 * hit);
      ctx.closePath();
      ctx.fill();
      scuff(r - 9, 18, Math.PI / 2, hit);
    }
    ctx.fillStyle = SP.ink;
    ctx.fillRect(l, 44, r - l, 4);
    // a step up out of the hole on its far side
    const sw = 0.34 * (r - l) * sat(ok * 2.5),
      top = lerp(46, 20, E.backOut(ok, 1.3));
    if (sw > 0.5 && top < 45.5) ctx.fillRect(r - sw, top, sw, 46 - top);
  } else {
    // a bug: it sits, wiggles, and jumps at the robot unless it was zapped first
    const zapped = q.tz !== undefined && q.tz !== null,
      flat = fx ? sm(ok) : 0,
      gone = !fx && zapped && c > q.tz + 0.08,
      burst = zapped ? c - q.tz : -1;
    if (burst > 0 && burst < 0.35 && (!fx || fx.k === 'ok')) {
      const u = burst / 0.35;
      ctx.save();
      ctx.globalAlpha *= 1 - u;
      ring(0, -12, 10 + 40 * E.o4(u), 6 * (1 - u), SP.white);
      if (!fx)
        for (let k = 0; k < 6; k++) {
          const an = (k * TAU) / 6 + 0.4;
          circ(Math.cos(an) * 34 * E.o4(u), -12 + Math.sin(an) * 34 * E.o4(u), 4 * (1 - u), SP.white);
        }
      ctx.restore();
    }
    if (!gone && !(!fx && burst > 0.08 && burst < 0.35)) {
      const j = zapped ? 0 : Math.max(0, Math.sin(Math.PI * seg(c, q.tr - 0.22, q.tr + 0.12))) * (q.jh || 78),
        wg = Math.sin(c * 15) * 2 * (1 - flat);
      ctx.translate(wg, -j);
      // zapped flat: squashed onto the floor, legs out to the sides
      ctx.scale(1 + 0.4 * flat, 1 - 0.66 * flat);
      ctx.rotate(0.12 * hit + 0.08 * jolt);
      ctx.beginPath();
      ctx.ellipse(0, -11, 17, 12, 0, Math.PI, 0);
      ctx.lineTo(17, -2);
      ctx.lineTo(-17, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = SP.ink;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const sd of [-1, 1])
        for (let k = 0; k < 3; k++) {
          const lx = sd * (6 + k * 5);
          ctx.beginPath();
          ctx.moveTo(lx, -3);
          ctx.lineTo(lx + sd * (5 + 4 * flat), 2 + Math.sin(c * 20 + k) * 2 * (1 - flat));
          ctx.stroke();
        }
      // its eyes: shut once it is zapped
      if (ok > 0.5) {
        ctx.strokeStyle = SP.white;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-9, -14);
        ctx.lineTo(-3, -14);
        ctx.moveTo(3, -14);
        ctx.lineTo(9, -14);
        ctx.stroke();
        ctx.strokeStyle = SP.ink;
        ctx.lineWidth = 3;
      } else {
        circ(-6, -14, 3, SP.white);
        circ(6, -14, 3, SP.white);
      }
      ctx.beginPath();
      ctx.moveTo(-6, -22);
      ctx.lineTo(-11 - 4 * flat, -31 + 6 * flat);
      ctx.moveTo(6, -22);
      ctx.lineTo(11 + 4 * flat, -31 + 6 * flat);
      ctx.stroke();
      scuff(-4, -12, -0.3, hit);
    }
  }
  ctx.restore();
}
// a five-point star, filled or as an outline
function star(x, y, r, on, col) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const an = -Math.PI / 2 + (k * Math.PI) / 5,
      rr2 = k % 2 ? r * 0.45 : r;
    ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(an) * rr2, y + Math.sin(an) * rr2);
  }
  ctx.closePath();
  if (on) {
    ctx.fillStyle = col;
    ctx.fill();
  } else {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.5, r * 0.16);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
// the wire on the way back (rewindWire gives WR), over the floor at gy: one ink cable with a plug at its head
function wireDraw(WR, gy) {
  const { pts, wd, plug } = WR;
  ctx.strokeStyle = SP.ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pts.length > 1) {
    ctx.lineWidth = wd;
    ctx.beginPath();
    pts.forEach(([x, h], k) => ctx[k ? 'lineTo' : 'moveTo'](x, gy - h));
    ctx.stroke();
  }
  if (plug[3] > 0.01) plugHead(plug[0], gy - plug[1], plug[2], SP.ink, wd * plug[3], 1);
}
// the reel the robot rounds into on the way back (p.coil, 0 to 1): a groove that winds in from the edge of its body to
// the middle, turning with it, so the body reads as wire wound up tight
function drawCoil(x, gy, S, p) {
  const m = botMetrics(S, p),
    r = Math.min(m.bw, m.bh) * 0.5,
    N = 48;
  ctx.save();
  ctx.translate(x, gy + m.cy);
  ctx.rotate(p.rot || 0);
  ctx.globalAlpha *= sat(p.coil * 2);
  ctx.strokeStyle = SP.blue;
  ctx.lineWidth = S * 0.05 * p.coil;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k <= N; k++) {
    const f = k / N,
      an = f * 2.25 * TAU,
      d = r * lerp(0.18, 0.78, f) * p.coil; // (winding in tight to the middle as it goes)
    ctx[k ? 'lineTo' : 'moveTo'](Math.cos(an) * d, Math.sin(an) * d);
  }
  ctx.stroke();
  ctx.restore();
}
const test = {
  name: 'test',
  live: true,
  bg: SP.blue,
  dock: SP.ink,
  chrome: SP.white,
  title: ['Test'],
  build(a) {
    const t = a.t,
      G = testGeo(),
      { px, py, pr } = G,
      gy = G.gy,
      R = TR_(),
      P = plan(),
      x0 = G.x0,
      x1 = -x0,
      c = lapT(t, P);
    const vv = R.verdict ? clock - R.vT : -1,
      pass = R.verdict === 'pass',
      vk = R.verdict ? E.io(seg(vv, pass ? 0.25 : 0.1, pass ? 0.95 : 0.75)) : 0,
      rp = runnerPose(t, x0, x1),
      CAM = courseCam(t, G),
      WR = rewindWire(R, t, x0, x1), // the wire, on the way back
      // the result going away as the run goes again: the mark shrinks back into the white
      un = !R.verdict && R.was ? 1 - E.io(sat((clock - R.was.t0) / 0.35)) : 0;
    a.hero({
      x: px,
      y: py,
      r: pr,
      draw: () => {
        const g = a.intro('check');
        drawCheck(
          px,
          py,
          pr,
          (R.verdict || (un > 0 ? R.was.verdict : '')) === 'fail' ? 1 : 0,
          un > 0 ? un : vk,
          R.verdict === 'fail' ? vv : -1,
          g * (pass ? 1 + 0.08 * E.wobble(vv - 0.3, 4, 10) : 1)
        );
        if (g > 0.02) drawRing(px, py, pr * g, R, P);
      },
    });
    a.prop('stars', 1, { x: px, y: py + pr }, () => drawStars(px, py, pr, R));
    if (pass && vv < 0.5)
      a.prop('moment', 0.84, { x: rp.x, y: gy }, () =>
        withCam(CAM, () => {
          const u = vv / 0.5;
          ring(rp.x, gy - rp.hy - RB * 0.6, RB * (0.7 + 2.6 * E.o4(u)), 6 * (1 - u), SP.white);
        })
      );
    title(a, 'Test', G.tx, G.ty, G.ts * a.big, SP.white, 0, BIG, 0.9);
    // the robot's brain, running its rules one step at a time, in step with the robot
    a.prop('brain', 1, { x: 0, y: 0 }, () => drawBrain(G.brain, R, P, c, a.intro('brain')));
    setIcon(a, SP.white);
    a.prop('grid', 2.4, { x: 0, y: 0 }, () => {
      const g = 40,
        hw = (W / K) * 1.6 + 80,
        top = -H / 2 / K - 80;
      // the faint lines first, then the every-fifth ones, so the colour is set twice a frame, not per line
      for (const [five, col] of GRID_C) {
        ctx.fillStyle = col;
        for (let k = Math.ceil(-hw / g); k * g < hw; k++)
          if (!(k % 5) === five) ctx.fillRect(k * g - 1, top, 2, gy - top);
        for (let k = Math.floor((gy - top) / g); k >= 0; k--)
          if (!(k % 5) === five) ctx.fillRect(-hw, gy - k * g - 1, 2 * hw, 2);
      }
    });
    a.prop('floor', 0.84, { x: 0, y: gy + 300 }, () => {
      withCam(CAM, () => {
        ctx.fillStyle = SP.ink;
        ctx.fillRect(-4000, gy, 8000, 4000);
        for (const big of [false, true]) {
          ctx.fillStyle = big ? TICK_C[1] : TICK_C[0];
          for (let k = 0; k <= HOPS * 4; k++)
            if ((k % 4 === 0) === big) ctx.fillRect(lerp(x0, x1, k / (HOPS * 4)) - 1, gy + 10, 2, big ? 14 : 8);
        }
      });
    });
    a.prop('ground', 0.84, { x: 0, y: gy }, () =>
      withCam(CAM, () => {
        ctx.fillStyle = SP.ink;
        ctx.fillRect(x0, gy, x1 - x0, 4);
      })
    );
    // each thing shows how it went on the course itself (thingFx)
    a.prop('spikes', 0.84, { x: 0, y: gy - 13 }, () =>
      withCam(CAM, () =>
        P.things.forEach((q, i) =>
          drawThing(q, lerp(x0, x1, q.x / HOPS), gy, a.intro('bug' + q.q.k), c, x0, x1, thingFx(R, P, q, i, t, c))
        )
      )
    );
    a.prop('hopper', 0.84, { x: 0, y: gy }, () =>
      withCam(CAM, () => {
        const p = rp,
          lt = clock - (st.legT === undefined ? -9 : st.legT),
          legs = lt < 0 ? 0 : E.backOut(sat(lt / 0.32), 2.2),
          size = p.size === undefined ? 1 : p.size;
        // on the way back: the wire under the reel, and no robot at all while it is all wire
        if (WR) wireDraw(WR, gy);
        if (size > 0.02) {
          const q = Object.assign({}, p, {
            x: 0,
            lift: p.hy,
            legs: legs * (p.legs === undefined ? 1 : p.legs),
            look: follow('tlook', p.look, 26),
            blink: blinkAt(clock, 1.3),
            ant: sprung('run', -0.3 - 1.25 * p.duck, p.hy),
            lights: p.lights,
          });
          drawBot(p.x, gy, RB * size, q);
          if (p.coil > 0.01) drawCoil(p.x, gy, RB * size, q);
        }
        // a zap: a beam from the eye to what it is aimed at (a combo's zap on open floor shoots ahead), for a moment
        for (const q of P.zaps) {
          const u = (c - q.zt) / 0.16;
          if (u < 0 || u > 1) continue;
          const bx = lerp(x0, x1, q.bx / HOPS),
            [ex0, ey] = botEye(p.x, gy, RB, Object.assign({}, p, { x: 0, lift: p.hy }));
          ctx.strokeStyle = rgba(SP.white, 1 - u);
          ctx.lineWidth = 7 * (1 - u) + 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex0, ey);
          ctx.lineTo(bx, gy - (q.ghost ? 40 : 12));
          ctx.stroke();
          circ(ex0, ey, 8 * (1 - u), SP.white);
        }
      })
    );
  },
};
