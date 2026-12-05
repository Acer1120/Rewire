'use strict';

/* ---- Home or Levels to Test: the dash.
   The robot gets set, crouched and leaning in, and sprints off to the right. The camera runs with it: the floor and
   everything on it stream away under its feet while the camera eases from the page's size to the course camera's, and
   the pages' words and panels drift by more slowly, further back. A start line comes along the floor, and past it
   everything is the Test's blue. The robot crosses it, brakes into a skid, pitches forward as it stops, and stands up
   on the spot the test run starts from, in the course camera's framing, so the run carries on from there. From Levels
   it hops down off its stop first, and the camera tips down so the floor comes up to meet it. ---- */
// the robot as its page draws it right now, in that page's units: its feet, its size, its pose, and the floor under it
function dashFrom(jA) {
  if (jA !== 0) {
    const LB = levelBot(levelGeo());
    return { x: LB.x, yb: LB.yb, S: LB.S, gy: null, pose: levelBotPose(LB) };
  }
  const G = homeGeo(),
    Lay = homeLay(),
    S = Lay.RS,
    P = homePose(Lay),
    tI = HM.it < 0 ? 0 : clock - HM.it,
    loose = HM.wire.some(w => w < 0),
    good = !loose && HM.streak >= 3,
    joy = clock - HM.joyT;
  let lamp = HM.built || tI > HREV(3) + 0.7 ? SP.white : '#3A3A38';
  if (HM.stop >= 0 || good) lamp = SP.white;
  else if (loose && HM.fell) lamp = Math.sin(clock * 5.2) > 0 ? SP.red : '#5A1D18';
  return {
    x: G.hx,
    yb: Lay.GY,
    S,
    gy: Lay.GY,
    pose: Object.assign({}, P, {
      look: follows.hlook ? follows.hlook.v.slice() : [1, 0.35],
      blink: blinkAt(clock, 0),
      open: P.open || 1,
      lamp,
      ant: springs.home ? springs.home.a : -0.28,
      lights: homeLights(tI),
      lift: P.lift + S * 0.2 * Math.sin(Math.PI * sat(joy / 0.45)),
      squint: Math.max(P.squint || 0, 0.45 * Math.sin(Math.PI * sat(joy / 0.9))),
    }),
  };
}
// a pose with its lengths scaled by k
const dashScale = (p, k) =>
  Object.assign({}, p, {
    x: (p.x || 0) * k,
    lift: (p.lift || 0) * k,
    feet: (
      p.feet || [
        [0, 0],
        [0, 0],
      ]
    ).map(f => [f[0] * k, (f[1] || 0) * k]),
  });
// the parts of each page that are on the floor and move with it; everything else stays put
const DASH_FLOOR = { home: ['course', 'over'], test: ['floor', 'ground', 'spikes', 'moment'], levels: [] };
// a page drawn in two layers: its floor parts through matrix MF, the rest at their own size, moved by (dx, dy)
function dashPage(n, MF, dx, dy, hide, params) {
  const Wd = buildWorld(n, { params }),
    fl = DASH_FLOOR[Wd.w.name] || [];
  Wd.items.sort((A, Bq) => Bq.L - A.L || A.i - Bq.i);
  for (const it of Wd.items) {
    if (hide.includes(it.name)) continue;
    setM(fl.includes(it.name) ? MF : mul(DF(), [1, 0, 0, 1, dx, dy]));
    ctx.globalAlpha = 1;
    it.fn();
  }
  ctx.globalAlpha = 1;
}
// the floor up to the start line, with the course's marks on it so you can see it go by
function dashFloor(s, C, MG) {
  setM(MG);
  ctx.fillStyle = SP.ink;
  ctx.fillRect(s.xL - 1e5, s.gy, 1e5, 1e5);
  const d = (s.x1 - s.x0) / (HOPS * 4),
    v0 = C.x - W / K / 2 / C.z,
    v1 = Math.min(s.xL, C.x + W / K / 2 / C.z);
  for (let k = Math.ceil((v0 - s.x0) / d); s.x0 + k * d < v1; k++) {
    const x = s.x0 + k * d,
      big = k % 4 === 0;
    ctx.fillStyle = rgba(SP.white, big ? 0.22 : 0.1);
    ctx.fillRect(x - 1, s.gy + 10, 2, big ? 14 : 8);
  }
}
// Home or Levels to the Test
const DASH = {
  name: 'dash',
  needA: false,
  needB: false,
  hideA: (t, s) => (s ? s.hideA : []),
  hideB: ['hopper', 'cog'],
  // the title stops its run while you are away, and the track ahead of the robot sinks away so it has a clear run
  events: [
    [
      0,
      () => {
        if (!TR || pageOf(TR.A.n) !== 0) return;
        if (HM.stop < 0) HM.away = clock;
        const Lay = homeLay(),
          k = Lay.k || 1;
        for (const o of HM.obs) {
          const x = Lay.RX + (o.cx - HM.x);
          if (!o.done && !o.gone && x > Lay.RX - 90 * k && x < Lay.hw + 240 * k) {
            o.done = true;
            o.goneT = clock;
          }
        }
      },
    ],
  ],
  setup(A, B) {
    const jA = pageOf(A.n),
      lev = jA !== 0,
      TG = testGeo(),
      x0 = TG.x0,
      x1 = -x0,
      gy = TG.gy,
      hw = W / K / 2,
      hv = H / K / 2,
      tmp = tempo(),
      a = dashFrom(jA),
      R = testRun,
      PL = plan(),
      cNow = lapC(pt, PL);
    // where it stops: a plain stride near the start of the course, where the test run carries on from
    let best = null;
    for (const hL of [1, 1.5, 0.5, 2]) {
      if (lerp(x0, x1, hL / HOPS) < -hw + 40) continue;
      const i = PL.segs.findIndex(
        q => q.kind === 'arc' && !q.mv && !q.y0 && q.H <= 30 && hL >= q.h0 - 1e-9 && hL < q.h1 - 1e-9
      );
      if (i < 0) continue;
      const q = PL.segs[i],
        nx = PL.segs[i + 1];
      if (nx && nx.kind === 'arc' && nx.mv && q.h1 - hL < 0.5) continue;
      // only plain running before it: never past the first thing on the course, or partway through getting over it
      if (q.low || !PL.segs.slice(0, i).every(z => z.kind === 'arc' && !z.mv && !z.y0 && !z.low && z.H <= 30)) continue;
      best = { t: segT(q, hL), h: hL };
      break;
    }
    if (!best) best = { t: 0, h: 0 };
    const xS = lerp(x0, x1, best.h / HOPS);
    // the test run stands there from the moment the robot stops and sets off a beat later, and its camera is already in
    // on it, so the dash ends in exactly the framing the run is watched in. Set up for a guess at the stop first, to get
    // that framing (it does not depend on when), and moved on to the real stop below
    const wait = 0.7 * tmp,
      tS0 = 1;
    pt += (((best.t - wait - cNow - tS0 * tmp) % PL.T) + PL.T) % PL.T;
    R.lastC = null;
    R.landPt = pt + tS0 * tmp;
    R.holdT = R.landPt + wait;
    R.hL = best.h;
    R.camT0 = clock - 9;
    const CC = courseCam(R.landPt, TG, null) || { z: 1, F: [0, 0], Fs: [0, 0] },
      zc = CC.z,
      // the floor camera: a course point x lands at design point (x - cx) * z. It ends on the course camera
      cxE = CC.F[0] - CC.Fs[0] / zc,
      cyE = CC.F[1] - CC.Fs[1] / zc,
      z0 = a.S / RB, // it starts with the robot the size its page draws it
      fy0 = lev ? hv + 60 : a.gy, // the floor on screen at the start (Levels: just under the bottom edge)
      xL = cxE - (hw * 1.22 + 30) / zc, // the start line: off the left edge of the course at rest, so it is gone in time
      sx1 = (xS - cxE) * zc,
      fy1 = (gy - cyE) * zc,
      tGo = lev ? 0.2 : 0.17, // set, then go
      Tsk = 0.3; // the skid
    // the whole run, with the robot starting G further back than it has to for the line to be off the screen
    const motion = G => {
      const xr0 = xL - (hw - a.x) / z0 - G,
        yr0 = gy - (fy0 - a.yb) / z0,
        Dx = xS - xr0,
        Ta = lev ? clamp(0.34 + (fy1 - a.yb) / 1500, 0.36, 0.46) : 0, // in the air, off its stop
        tL = tGo + Ta,
        Tr = Math.max(clamp(0.5 + Dx / 1500, 0.66, lev ? 1.08 : 1.05), Ta + 0.55),
        tS = tGo + Tr, // stopped
        tB = tS - Tsk, // brakes on
        dur = tS + 0.36,
        lam = 0.4;
      // how fast it goes, as a share of its top speed: a hard push off, flat out, then a skid that bleeds it all away
      const vAt = t => {
        if (t <= tGo - (lev ? 0 : 0.02)) return 0;
        let v = lev
          ? t < tL
            ? lam * sm(seg(t, tGo, tGo + 0.05))
            : lerp(lam, 1, E.io(seg(t, tL, tL + 0.22)))
          : 1 - Math.pow(1 - seg(t, tGo, tGo + 0.3), 2.2);
        if (t > tB) v *= Math.pow(1 - seg(t, tB, tS), 1.25);
        return v;
      };
      const N = 1200,
        h = tS / N,
        cum = [0];
      for (let i = 0; i < N; i++) cum.push(cum[i] + vAt((i + 0.5) * h) * h);
      const vmax = Dx / cum[N],
        X = t => {
          if (t >= tS) return xS;
          if (t <= 0) return xr0;
          const f = t / h,
            i = Math.min(N - 1, Math.floor(f));
          return xr0 + vmax * lerp(cum[i], cum[i + 1], f - i);
        };
      // the camera's zoom, and where it holds the floor on the screen. From Levels it waits for the hop, then tips
      // down as the robot drops, so the floor comes up under it, then settles to the test's floor as it runs
      const fr = t => E.io(seg(t, lev ? tGo : tGo - 0.06, tS + 0.1)),
        zAt = t => Math.exp(lerp(Math.log(z0), Math.log(zc), fr(t))),
        fyL = Math.min(lerp(fy0, fy1, 0.45), hv - 70),
        fyAt = t =>
          !lev
            ? lerp(fy0, fy1, fr(t))
            : t < tL
              ? lerp(fy0, fyL, E.o4(seg(t, tGo, tL)))
              : lerp(fyL, fy1, E.io(seg(t, tL, tS + 0.1)));
      // off its stop: an arc on the screen, up off the stop and down onto the floor just as the floor gets there
      const hR = RB * z0 * 0.7,
        Dh = Math.max(0, fyAt(tL) - a.yb),
        ca = Dh + 2 * hR + 2 * Math.sqrt(hR * (Dh + hR)),
        Y = t => {
          if (!lev || t <= tGo) return yr0;
          if (t >= tL) return gy;
          const u = seg(t, tGo, tL);
          return gy - (fyAt(t) - (a.yb + Dh * u - ca * u * (1 - u))) / zAt(t);
        };
      // it follows the robot on a spring, so the robot gets away from it for a moment as it bursts off and it catches
      // up as the robot brakes; meanwhile it brings the robot across the screen from where it stood to where it stops
      const NC = Math.ceil(dur * 240),
        hc = dur / NC,
        qs = [xr0];
      {
        const w = 11;
        let q = xr0,
          v = 0;
        for (let i = 1; i <= NC; i++) {
          v += (w * w * (X(i * hc) - q) - 2 * w * v) * hc;
          q += v * hc;
          qs.push(q);
        }
      }
      const Q = t => {
          const f = clamp(t / hc, 0, NC),
            i = Math.min(NC - 1, Math.floor(f));
          return lerp(qs[i], qs[i + 1], f - i);
        },
        cam = t => {
          // how far ahead of its place on the screen the robot has got: never so far that it nears the right edge
          const z = zAt(t),
            sx = lerp(a.x, sx1, fr(t)),
            m = Math.max(30, hw * 0.78 - sx),
            lag = (X(t) - Q(t)) * z,
            lg = (lag > 0 ? m * Math.tanh(lag / m) : lag) * (1 - sm(seg(t, dur - 0.24, dur)));
          return { x: X(t) - (sx + lg) / z, y: gy - fyAt(t) / z, z };
        };
      let tX = tS;
      for (let i = 0; i <= N; i++)
        if (X(i * h) >= xL) {
          tX = i * h;
          break;
        }
      return { G, xr0, yr0, tL, tS, tB, dur, vmax, X, Y, cam, tX };
    };
    let M = motion(0);
    // from Levels the line stays out of sight until it has landed, so it never hangs at the edge of the screen
    for (let k = 0; lev && k < 4; k++) {
      const c = M.cam(M.tL + 0.08),
        lr = (xL - c.x) * c.z;
      if (lr >= hw + 6) break;
      M = motion(M.G + (hw + 14 - lr) / c.z);
    }
    const { xr0, yr0, tL, tS, tB, dur, cam, tX } = M;
    pt += (tS0 - tS) * tmp;
    // (its own landing is long over by then: the stop is the dash's to draw)
    R.landPt = pt + (tS - 0.75) * tmp;
    R.holdT = pt + tS * tmp + wait;
    const cues = [
      [0, 'blip', { p: 1.15, v: 0.35 }],
      [0.02, 'creak', { d: tGo + 0.05, v: 0.25 }],
      [tGo, lev ? 'boing' : 'whoosh', lev ? { p: 1.25, v: 0.4 } : { d: 0.25, v: 0.3 }],
      [tGo + 0.03, 'whoosh', { d: tS - tGo, at: 0.5, v: 0.5 }],
      [tX, 'tick', { p: 1.5, v: 0.45 }],
      [tB, 'scratch', { d: Tsk + 0.05 }],
      [tS, 'thud', { v: 0.6 }],
    ];
    if (lev) cues.push([tL, 'thud', { v: 0.45 }]);
    // its feet pattering on the floor, a step each half stride, until it brakes
    {
      const t0 = lev ? tL : tGo,
        step = RB * 0.75;
      let n = 1;
      for (let t = t0; t < tB - 0.03; t += 1 / 240)
        if (M.X(t) - M.X(t0) >= n * step) {
          cues.push([t, 'tick', { p: n % 2 ? 1.25 : 1.4, v: 0.13 }]);
          n++;
        }
    }
    return Object.assign(M, {
      lev,
      a,
      P0: dashScale(a.pose, 1 / z0),
      Ainv: [1 / z0, 0, 0, 1 / z0, xr0 - a.x / z0, yr0 - a.yb / z0], // page A's units to course units
      CC,
      xL,
      x0,
      x1,
      gy,
      xS,
      tGo,
      pt0: pt,
      tmp,
      hideA: lev ? ['bot', 'cog'] : ['hero', 'cog'],
      cogX: W / 2 + iconGeo().x * K,
      // the pages' words and panels ride along with the start line and the floor, more slowly (they are further back):
      // where the line and the floor are at the start and at the end
      lr0: (xL - cam(0).x) * cam(0).z,
      lr1: (xL - cam(dur).x) * cam(dur).z,
      par: 0.55,
      parY: 0.35,
      fy0,
      fy1,
      cues,
      tLand: tS, // the test starts keeping track of the run once it is standing on it
      kickAt: tS,
    });
  },
  // the robot: where its feet are in the world, and its pose
  bot(t, s) {
    const S = RB,
      x = s.X(t),
      v = (s.X(t + 0.005) - s.X(t - 0.005)) / 0.01,
      sp = clamp(v / s.vmax, 0, 1);
    // getting set: down into a crouch, leaning in, back foot out behind
    const SET = Object.assign({}, HOME_REST, {
      lift: 0,
      rot: 0.3,
      sx: 1.08,
      sy: 0.86,
      crouch: 0.55,
      squint: 0.25,
      open: 1.05,
      blink: 1,
      look: [1, 0.08],
      ant: -0.12,
      lights: [0, 0, 0, 0],
      feet: [
        [S * 0.16, 0],
        [-S * 0.22, 0],
      ],
    });
    if (t < s.tGo) return { x, y: s.yr0, pose: poseMix(s.P0, SET, E.io(seg(t, 0, s.tGo * 0.95))) };
    const u = t - s.tGo,
      pu = Math.sin(Math.PI * sat(u / 0.2)), // stretched as it pushes off
      t0 = s.lev ? s.tL : s.tGo,
      g = gait(Math.max(0, x - s.X(t0)), S * 1.5, 0.3, S * 0.22),
      ea = sat(sp * 1.4) * (s.lev ? sat((t - s.tL) / 0.08) : 1);
    // flat out: a long quick stride, leaning into it, the antenna laid back
    let pose = Object.assign({}, SET, {
      lift: S * 0.1 * g.air * ea,
      rot: 0.1 + 0.2 * sp + 0.04 * g.down,
      sx: 1 + 0.04 * g.down - 0.02 * g.air - 0.06 * pu,
      sy: 1 - 0.06 * g.down + 0.04 * g.air + 0.12 * pu,
      crouch: 0.16 * g.down + 0.1 * sp,
      tuck: 0.25 * g.air,
      squint: 0.15,
      open: 1.08,
      ant: -0.35 - 0.4 * sp,
      feet: g.feet.map(f => [f[0] * ea, f[1] * ea]),
    });
    pose = poseMix(SET, pose, E.o4(sat(u / 0.12)));
    let y = s.gy;
    if (s.lev && t < s.tL) {
      // off its stop: stretched as it springs, knees up over the top, then legs down reaching for the floor
      const f = seg(t, s.tGo, s.tL),
        up = 1 - sm(sat(f / 0.3)),
        dn = sm(seg(f, 0.5, 1));
      pose = poseMix(
        pose,
        {
          tuck: 0.65 * Math.sin(Math.PI * sat(f / 0.75)) * (1 - dn),
          crouch: 0,
          sy: 1 + 0.14 * up + 0.06 * dn,
          sx: 1 - 0.08 * up - 0.03 * dn,
          rot: 0.04 + 0.2 * dn,
          look: [0.6, lerp(0.2, 0.9, sm(f))],
          open: 1 + 0.2 * dn,
          ant: -0.3 - 0.3 * up + 0.25 * dn,
          feet: [
            [S * 0.12 * dn, 0],
            [-S * 0.06 * dn, 0],
          ],
        },
        sat(u / 0.06)
      );
      y = s.Y(t);
      pose.shadow = false;
    } else if (s.lev) {
      const L = landing(t - s.tL, 0.9);
      if (L) {
        pose.sy -= 0.22 * L.sq;
        pose.sx += 0.14 * L.sq;
        pose.crouch += 0.55 * L.cr;
      }
    }
    // the brakes: it sits back on its heels, front foot out, and slides
    if (t > s.tB - 0.04) {
      const u = t - s.tS,
        L = landing(u, 1),
        SK = Object.assign({}, pose, {
          lift: 0,
          // sat back on its heels; once it stops, its own weight pitches it forward over its front foot and back
          // (juddering a little as it scrapes along)
          rot:
            u < 0
              ? -0.42 + 0.04 * Math.sin(t * 75) * sat(-u / 0.1)
              : lerp(-0.42, 0, sm(sat(u / 0.1))) + 0.42 * E.wobble(u, 6.5, 12),
          sx: 1.1 + (L ? 0.14 * L.sq : 0),
          sy: 0.88 - (L ? 0.2 * L.sq : 0),
          crouch: 0.4 + (L ? 0.45 * L.cr : 0),
          tuck: 0,
          squint: 0,
          open: 1.22,
          look: [1, 0.35],
          ant: 0.6,
          feet: [
            [S * 0.5, 0],
            [-S * 0.02, 0],
          ],
        });
      pose = poseMix(pose, SK, E.io(seg(t, s.tB - 0.04, s.tB + 0.08)));
      if (t < s.tS) {
        pose.skid = true;
        pose.dust = ((t - s.tB) * 4) % 1;
      }
    }
    if (t >= s.tS) {
      // then it stands up as the test's own robot, looking along the course
      const hp = runnerPose(s.pt0 + t * s.tmp, s.x0, s.x1),
        lt = clock - (st.legT === undefined ? -9 : st.legT),
        page = Object.assign({}, hp, {
          x: 0,
          lift: hp.hy,
          legs: lt < 0 ? 0 : E.backOut(sat(lt / 0.32), 2.2),
          look: follow('tlook', hp.look, 26),
          blink: blinkAt(clock, 1.3),
          ant: sprung('run', -0.3 - 1.25 * hp.duck, hp.hy),
          lights: hp.lights,
          skid: false,
        }),
        w = E.io(seg(t, s.tS + 0.04, s.dur - 0.01));
      pose = poseMix(pose, page, w);
    }
    pose.lamp = t < s.tX ? s.P0.lamp : undefined; // the title's lamp goes out as it crosses the line
    return { x, y, pose };
  },
  draw(t, A, B, s) {
    const C = s.cam(t),
      kz = K * C.z;
    // the knock as it stops: the screen jolts the way it was going
    frame(9 * E.wobble(t - s.tS, 9, 30) * taper(t, s.dur, 0.2), 0);
    // the floor layer: course units to the screen
    const MG = [kz * DPR, 0, 0, kz * DPR, (W / 2 + FX - kz * C.x) * DPR, (H / 2 + FY - kz * C.y) * DPR],
      lr = (s.xL - C.x) * C.z, // the start line, in design units from the middle of the screen
      fl = (s.gy - C.y) * C.z, // and the floor
      lx = W / 2 + FX + lr * K,
      CC = s.CC;
    fillAll(B.bg);
    // page A, up to the start line; its floor runs on past its edges
    if (lx > 0) {
      ctx.save();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.beginPath();
      ctx.rect(-20, -20, lx + 20, H + 40);
      ctx.clip();
      ctx.fillStyle = A.bg;
      ctx.fillRect(-20, -20, lx + 20, H + 40);
      const sq = s.lev
        ? 0.1 * E.io(seg(t, 0.03, s.tGo)) * (t < s.tGo ? 1 : Math.exp(-12 * (t - s.tGo)) * Math.cos(26 * (t - s.tGo)))
        : 0;
      if (!s.lev) dashFloor(s, C, MG);
      dashPage(
        A.n,
        mul(MG, s.Ainv),
        (lr - s.lr0) * s.par,
        (fl - s.fy0) * s.parY,
        s.hideA,
        s.lev ? { heroSq: sq } : null
      );
      if (s.lev) dashFloor(s, C, MG);
      ctx.restore();
    }
    // the test, from the start line on: its floor through the course camera undone, as it draws it with that on
    if (lx < W) {
      ctx.save();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.beginPath();
      ctx.rect(lx, -20, W - lx + 20, H + 40);
      ctx.clip();
      const iz = 1 / CC.z;
      dashPage(
        B.n,
        mul(MG, [iz, 0, 0, iz, CC.F[0] - CC.Fs[0] * iz, CC.F[1] - CC.Fs[1] * iz]),
        (lr - s.lr1) * s.par,
        (fl - s.fy1) * s.parY,
        ['hopper', 'cog']
      );
      ctx.restore();
    }
    // the start line, painted on the floor
    setM(MG);
    ctx.fillStyle = SP.white;
    ctx.fillRect(s.xL - 3, s.gy, 6, 26);
    const b = this.bot(t, s);
    setM(MG);
    drawBot(b.x, b.y, RB, b.pose);
    // the corner icon stays put and takes the colour of the page behind it
    setM(DF());
    drawProp(lx > s.cogX ? A.n : B.n, 'cog');
  },
};

/* ---- reduced motion: a calm fade. Nothing moves or zooms: the old page fades into the new page's colour, and the new
   page fades up out of it, overlapping a little so it never sits on a blank screen and never shows both at once. ---- */
const WIPE = {
  name: 'wipe',
  dur: 0.45,
  kickAt: null,
  needA: false,
  cues: [[0, 'flick', { v: 0.5 }]],
  draw(t, A, B) {
    const f = u => 0.5 - 0.5 * Math.cos(Math.PI * sat(u)),
      u = t / 0.45,
      a = 1 - f(u / 0.6),
      b = f((u - 0.4) / 0.6);
    frame(0, 0);
    fillAll(B.bg);
    css();
    for (const [buf, k] of [
      [A.buf, a],
      [B.buf, b],
    ]) {
      if (k <= 0.002) continue;
      ctx.globalAlpha = k;
      ctx.drawImage(buf, 0, 0, W, H);
    }
    ctx.globalAlpha = 1;
  },
};
