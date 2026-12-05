'use strict';

/* ---- Test to Levels, after a clean run: the leap.
   The robot turns to the right, gets set and sprints off along the course, the way it always runs. The camera eases
   along with it, and the test page turns out to end a little way past the edge of the screen. Past its edge is the
   Levels page, with the next stop waiting a jump away. At the edge the robot jumps, tucks into a front flip over the
   gap and comes down on the stop. It brakes in the air as it reaches for the stop, so its feet meet it going straight
   down and stay put; the stop gives under its feet at the speed it came down at and eases back, and its body squashes
   once and eases out. Its push sends the test page sliding away to the left, and the camera settles on Levels with
   the robot already standing on its stop. ---- */
const LEAP_G = 4600, // gravity in the jump, in page units a second squared
  LEAP_DIP = 0.05; // how quickly the stop gives under the landing and comes back (the time to its lowest, in seconds)
// how far along a push is at u (0 to 1): quick to get going, slow to finish, no jolt at either end
const leapEase = u => 1 - (1 - u) ** 3 * (1 + 3 * u);

// the jump from the edge of the test onto the stop. o: xT, fy (where it leaves from, on the screen at rest), dR (how far
// it ran to get there), S0 and k0 (its size then, and the course camera's zoom), G and LB (the Levels page and its
// robot), hv, dark (boxes on Levels it must not cross) and done (the stops it has fixed, which it jumps over). It tries
// rise (how much higher the stop is than the floor: the Levels page sits up or down to make it so), hA (how far it goes
// over the higher end), and gives back the jump that crosses least, then moves the page least and is quickest:
// { T, vx (its speed off the edge), xL, DX, DY (where the Levels page sits), x(u), y(u) (its feet u seconds after the
// edge, from where it left) }
function leapJump(o) {
  const g = LEAP_G,
    { xT, fy, dR, S0, k0, G, LB } = o,
    rise0 = clamp(fy - LB.yb, P2(80, 100), P2(190, 230)), // a plain hop up onto it
    make = (rise, hA) => {
      const top = Math.max(0, rise) + hA,
        up = Math.sqrt((2 * top) / g),
        T = up + Math.sqrt((2 * (top - rise)) / g),
        v0 = (P2(460, 300) * k0) / T,
        // it leaves the edge at the speed it was running, so the run and the jump are one motion (a longer run up is
        // a faster sprint, up to a point). Across the gap it brakes, evenly less and less, and its feet come down on
        // the stop with no speed left across: x'(u) = vx (1 - (u / T)^2)
        vx = Math.min((1.5 * dR) / clamp((1.5 * dR) / v0, 0.36, 0.6), 1.9 * v0),
        X = (vx * T) / 1.5,
        x = u => {
          const k = clamp(u / T, 0, 1);
          return X * (1.5 * k - 0.5 * k * k * k);
        },
        y = u => -g * up * u + 0.5 * g * u * u,
        xL = xT + X;
      // vy: how fast it is coming down as it lands
      return { rise, hA, T, vx, vy: g * (T - up), x, y, xL, DX: xL - LB.x, DY: fy - rise - LB.yb };
    };
  // how much of the robot crosses the dark things on the way over (its head under the card and the title, its feet
  // over the stops), or leaves the top of the screen
  const cross = J => {
    const tJ = 0.16 + (1.5 * dR) / J.vx;
    let n = 0;
    for (let i = 1; i < 32; i++) {
      const u = (J.T * i) / 32,
        x = xT + J.x(u) - J.DX,
        y = fy + J.y(u) - J.DY,
        S = lerp(S0, LB.S, sm(i / 32)),
        top = y - S * 1.6;
      for (const [l, t, r, b] of o.dark)
        if (x > l - S * 0.6 && x < r + S * 0.6) n += 3 * Math.max(0, Math.min(b + 8 - top, y + 8 - t));
      for (const [sx, sy] of o.done)
        if (Math.abs(x - sx) < G.R + S * 0.45) n += Math.max(0, y + S * 0.1 - (sy - G.R - 6));
      // (the camera is part way down to Levels by then)
      n += Math.max(0, -o.hv + 12 - top - J.DY * (1 - sm(seg(tJ + u, 0.06, tJ + J.T + 0.56))));
    }
    return n;
  };
  let best = null;
  for (let rise = -P2(300, 360); rise <= P2(200, 240); rise += 20)
    for (let hA = 15; hA <= 135; hA += 15) {
      const J = make(rise, hA),
        cost =
          2 * cross(J) +
          0.25 * Math.abs(J.DY) +
          400 * J.T +
          3000 * Math.max(0, J.T - 0.62) +
          0.4 * Math.abs(hA - P2(95, 110)) +
          0.5 * Math.abs(rise - rise0);
      if (!best || cost < best.cost) best = Object.assign(J, { cost });
    }
  return best;
}
// how far the camera has come across, 0 to 1, as a function of time: one smooth glide that never turns back. Its pace
// is picked from a few shapes (sooner or later, ending at the end or soon after the landing) as the one with the lowest
// top speed that keeps the robot on the screen, shows the stop before it lands on it, and lets it fly forward rather
// than drift back. X(t): the robot's feet in the world; DX: how far the camera goes; hw: half the screen; S: the
// robot's size; tJ, tL, dur: the jump, the landing and the end; xL: where it lands
function leapPace(X, DX, hw, S, tJ, tL, dur, xL) {
  const edge = hw - S * 0.8,
    shape = (a, b) => {
      const M = 400,
        c = [0];
      for (let i = 0; i < M; i++) {
        const u = (i + 0.5) / M;
        c.push(c[i] + u ** (a - 1) * (1 - u) ** (b - 1));
      }
      return c.map(v => v / c[M]);
    },
    at = (c, u) => {
      const f = clamp(u, 0, 1) * (c.length - 1),
        i = Math.min(c.length - 2, Math.floor(f));
      return lerp(c[i], c[i + 1], f - i);
    };
  let best = null;
  for (const a of [1.7, 2, 2.4, 2.8])
    for (const b of [1.8, 2.2, 2.6, 3])
      for (const t1 of [dur, tL + 0.3]) {
        const c = shape(a, b),
          C = t => DX * at(c, t / t1),
          v = t => (C(t + 0.01) - C(t)) / 0.01,
          sx = t => X(t) - C(t);
        let pk = 0,
          bad = 0;
        for (let i = 0; i <= 96; i++) {
          const t = (dur * i) / 96;
          pk = Math.max(pk, v(t));
          bad += Math.max(0, Math.abs(sx(t)) - edge);
          if (t > lerp(tJ, tL, 0.45) && t < tL) bad += Math.max(0, xL - C(t) - edge);
        }
        const cost = pk + 2 * Math.max(0, sx(tJ) - sx(tL)) + 0.4 * v(tL) + 60 * bad;
        if (!best || cost < best.cost) best = { cost, c, t1 };
      }
  return t => at(best.c, t / best.t1);
}
// Test to Levels after a clean run
const LEAP = {
  name: 'leap',
  needA: false,
  needB: false,
  holds: [[0, 9]], // the test stands still while it plays: the robot is about to leave it
  keepCam: true, // and its camera stays as it is, so the robot sets off from exactly where it stood
  hideA: ['hopper'],
  setup(A, B) {
    buildWorld(A.n, {}); // the course once now, so its camera is the one on screen
    const b0 = testBotNow(),
      hw = W / K / 2,
      G = levelGeo(),
      LB = levelBot(G),
      S0 = b0.S,
      k0 = S0 / RB,
      x0 = b0.x,
      fy = b0.y; // the floor, on the screen
    // the edge of the test: a run ahead, and never on the screen to begin with
    const E = Math.max(x0 + P2(270, 200) * k0, hw + 24),
      xT = E - S0 * 0.25, // where it jumps from, toes at the edge
      dR = xT - x0;
    // the jump, clear of the card and the title (dark, like the robot) and over the stops it has fixed
    const tb = Ldefs(B.n).map(k => propsOf(B.n).props[k].g),
      tl = tb[tb.length - 1],
      J = leapJump({
        xT,
        fy,
        dR,
        S0,
        k0,
        G,
        LB,
        hv: H / K / 2,
        dark: [G.card, [tb[0].left, tb[0].base - tb[0].size * 0.8, tl.left + tl.w, tb[0].base]],
        done: [...Array(game.cur).keys()].map(j => lvPt(G, j / (NLV - 1))),
      }),
      { T, vx, xL, DX, DY } = J,
      tR = (1.5 * dR) / vx;
    const tGo = 0.16, // getting set
      tJ = tGo + tR, // off the edge
      tL = tJ + T, // down on the stop
      dur = tL + 0.56;
    // where its feet are in the world (the test page at rest): a sprint from standing that reaches full speed at the
    // edge, then the jump
    const X = t => {
        if (t <= tGo) return x0;
        if (t < tJ) {
          const u = seg(t, tGo, tJ);
          return x0 + dR * (1.5 * u * u - 0.5 * u * u * u);
        }
        return t < tL ? xT + J.x(t - tJ) : xL;
      },
      Y = t => (t <= tJ ? fy : t >= tL ? fy - J.rise : fy + J.y(t - tJ));
    // the camera glides across to Levels, and down or up to it
    const pace = leapPace(X, DX, hw, LB.S, tJ, tL, dur, xL),
      cam = t => [DX * pace(t), DY * sm(seg(t, 0.06, dur))];
    // the push: from the jump on, the test page slides away left faster than the camera, far enough to be gone
    const tK0 = tJ - 0.02,
      tK1 = Math.min(dur - 0.04, tL + 0.32),
      Kt = Math.max(P2(140, 90), E - cam(tK1)[0] + hw + 30),
      kick = t => Kt * leapEase(seg(t, tK0, tK1));
    const cues = [
      [0.02, 'creak', { d: tGo + 0.05, v: 0.22 }],
      [tGo, 'whoosh', { d: tR, at: 0.8, v: 0.3 }],
      [tJ - 0.02, 'boing', { p: 0.95, v: 0.5 }],
      [tJ, 'whoosh', { d: T, at: 0.4, v: 0.45 }],
      [tL, 'thud', { v: 0.9 }],
      [tL + 0.03, 'unlock'],
    ];
    // its feet pattering on the floor as it runs
    {
      const step = S0 * 0.75;
      let n = 1;
      for (let t = tGo; t < tJ - 0.04; t += 1 / 240)
        if (X(t) - x0 >= n * step) {
          cues.push([t, 'tick', { p: n % 2 ? 1.25 : 1.4, v: 0.12 }]);
          n++;
        }
    }
    // the stop gives under its feet at the speed they come down at (in its own squash: its top goes down 2.8 R per
    // unit), but never more than a fifth of its height
    const dipK = Math.min(J.vy / (2.8 * G.R), (0.2 * Math.E) / LEAP_DIP);
    return { b0, G, LB, hw, E, DX, DY, tGo, tJ, tL, dur, X, Y, cam, kick, dipK, cur: game.cur, cues };
  },
  // the robot: where its feet are in the world, how big it is, and its pose
  bot(t, s) {
    const S0 = s.b0.S,
      SET = Object.assign({}, HOME_REST, {
        // set: down into a crouch, leaning in, back foot out behind, eye on where it is going
        legs: 1,
        lift: 0,
        rot: 0.3,
        sx: 1.08,
        sy: 0.86,
        crouch: 0.55,
        squint: 0.25,
        open: 1.05,
        blink: 1,
        look: [1, 0.08],
        ant: -0.15,
        lights: [0, 0, 0, 0],
        feet: [
          [S0 * 0.16, 0],
          [-S0 * 0.22, 0],
        ],
      });
    // flat out: a long quick stride, leaning into it, the antenna laid back
    const run = t => {
      const u = seg(t, s.tGo, s.tJ),
        sp = 2 * u - u * u,
        g = gait(s.X(t) - s.b0.x, S0 * 1.5, 0.3, S0 * 0.22),
        ea = sat(sp * 1.4),
        // the last step before the edge: it sinks onto it and springs
        k = Math.sin(Math.PI * seg(t, s.tJ - 0.1, s.tJ));
      const p = Object.assign({}, SET, {
        lift: S0 * 0.1 * g.air * ea * (1 - k),
        rot: 0.1 + 0.2 * sp + 0.04 * g.down + 0.08 * k,
        sx: 1 + 0.04 * g.down - 0.02 * g.air + 0.06 * k,
        sy: 1 - 0.06 * g.down + 0.04 * g.air - 0.1 * k,
        crouch: 0.16 * g.down + 0.1 * sp + 0.35 * k,
        tuck: 0.25 * g.air * (1 - k),
        squint: 0.15,
        open: 1.08,
        ant: -0.35 - 0.4 * sp,
        feet: g.feet.map(f => [f[0] * ea, f[1] * ea]),
      });
      return poseMix(SET, p, E.o4(sat((t - s.tGo) / 0.12)));
    };
    if (t < s.tGo) return { x: s.b0.x, y: s.b0.y, S: S0, pose: poseMix(s.b0.pose, SET, E.io(seg(t, 0, s.tGo * 0.95))) };
    if (t < s.tJ) return { x: s.X(t), y: s.Y(t), S: S0, pose: run(t) };
    const LB = s.LB,
      u = seg(t, s.tJ, s.tL),
      S = lerp(S0, LB.S, sm(u));
    if (t < s.tL) {
      // in the air: stretched as it leaves, a tucked front flip over the gap, then legs out reaching for the stop
      const st = Math.exp(-(t - s.tJ) / 0.08),
        fl = E.io(seg(u, 0.1, 0.8)),
        reach = sm(seg(u, 0.72, 1)),
        air = Object.assign({}, SET, {
          lift: 0,
          rot: lerp(0.32, -0.14, sm(u)) + TAU * fl,
          sx: 1 - 0.1 * st,
          sy: 1 + 0.18 * st,
          crouch: -0.12 * st,
          tuck: 0.95 * Math.sin(Math.PI * seg(u, 0.04, 0.8)),
          squint: 0,
          open: lerp(1.1, 1.18, reach),
          look: [1, lerp(-0.25, 0.85, sm(seg(u, 0.35, 0.9)))],
          ant: -0.6 * st + 0.25 * E.wobble(t - s.tJ - 0.06, 6, 11),
          feet: [
            [S * lerp(0.05, 0.18, reach), 0],
            [-S * lerp(0.14, 0.02, reach), 0],
          ],
          shadow: false,
        });
      const pose = poseMix(run(s.tJ), air, sm(sat((t - s.tJ) / 0.08)));
      pose.shadow = false; // off the floor
      return { x: s.X(t), y: s.Y(t), S, pose };
    }
    // down on the stop: it soaks up the landing in one squash that eases out (no bounce), pitched forward by the speed
    // it came in with, then stands the way it waits on the page
    const lt = t - s.tL,
      on = 1 - Math.exp(-18 * lt),
      L = { sq: on * Math.exp(-7 * lt), cr: on * Math.exp(-6 * lt) },
      tp = taper(t, s.dur, 0.2),
      q = levelBotPose(LB),
      e = sm(seg(t, s.tL + 0.2, s.dur)),
      pitch = 0.3 * (lt / 0.08) * Math.exp(1 - lt / 0.08),
      fe = sm(sat(lt / 0.3));
    return {
      x: s.DX + LB.x,
      y: s.DY + LB.yb + 2.8 * s.G.R * this.dip(t, s),
      S: LB.S,
      pose: Object.assign({}, q, {
        sy: lerp(1, q.sy, e) - 0.24 * L.sq * tp,
        sx: lerp(1, q.sx, e) + 0.16 * L.sq * tp,
        crouch: lerp(0, q.crouch, e) + 0.9 * L.cr * tp,
        rot: lerp(-0.14 * Math.exp(-lt / 0.06) + pitch, q.rot, e),
        lift: q.lift * e,
        squint: 0.5 * L.cr * tp,
        look: lerpPt([1, 0.85], q.look, e),
        open: lerp(1.18, q.open, e),
        ant: lerp(0.5 * E.wobble(lt, 7, 12), q.ant, e),
        feet: lerpPts(
          [
            [LB.S * 0.18, 0],
            [-LB.S * 0.02, 0],
          ],
          q.feet,
          fe
        ),
      }),
    };
  },
  // the stop dipping under the landing: it starts down at the speed the feet came down at, so they never jolt, and
  // eases back up with no bounce
  dip(t, s) {
    const u = t - s.tL;
    return u <= 0 ? 0 : s.dipK * u * Math.exp(-u / LEAP_DIP) * taper(t, s.dur, 0.15);
  },
  draw(t, A, B, s) {
    const sq = this.dip(t, s),
      [cx, cy] = s.cam(t),
      k = s.kick(t),
      edge = s.E - cx - k, // the test page's right edge, on the screen
      far = 1e4;
    frame(0, 12 * sq);
    // the Levels page, under the test
    fillAll(B.bg);
    drawWorld(B.n, mul(DF(), [1, 0, 0, 1, s.DX - cx, s.DY - cy]), {
      hide: asSet(['cog']),
      params: {
        botOff: t < s.dur - 0.001,
        heroSq: sq,
        // the path fills in up to the stop as it lands
        upF: lerp((s.cur - 1) / (NLV - 1), s.cur / (NLV - 1), E.o4(seg(t, s.tL - 0.08, s.tL + 0.16))),
      },
    });
    // the test page: its sky and floor run on past the screen to its edge, and stop there
    if (edge > -s.hw - 20) {
      setM(DF());
      ctx.save();
      ctx.beginPath();
      ctx.rect(-far, -far, far + edge, 2 * far);
      ctx.clip();
      ctx.fillStyle = A.bg;
      ctx.fillRect(-far, -far, 2 * far, 2 * far);
      drawWorld(A.n, mul(DF(), [1, 0, 0, 1, -cx - k, -cy]), { hide: asSet(['hopper', 'cog']) });
      ctx.restore();
    }
    const b = this.bot(t, s);
    setM(mul(DF(), [1, 0, 0, 1, -cx, -cy]));
    drawBot(b.x, b.y, b.S, b.pose);
    // the settings icon stays put, and the edge of the page passes under it
    for (const [n, l, r] of [
      [A.n, -far, edge],
      [B.n, edge, far],
    ]) {
      if (r <= l) continue;
      setM(DF());
      ctx.save();
      ctx.beginPath();
      ctx.rect(l, -far, r - l, 2 * far);
      ctx.clip();
      drawProp(n, 'cog');
      ctx.restore();
    }
  },
};
