'use strict';

/* ---- Mind to Test: the fix, then the robot falls through the floor.
   The loose wire swings up into its pin and a pulse races down every wire into the core, which fills white.
   Then the wires let go: each falls like a rope, its free end first, and lands flat on the floor, leaving a gap under the chip.
   The camera leans in as the chip shrinks into the little robot, which gives a small hop and drops through that gap.
   The camera falls with it, past the floor and out the other side into the test, which was sitting one screen below all along.
   The air streaks past, the robot turns dark at the exact line where it enters the blue, the camera brakes and it slams down
   at the very spot and moment the running robot would touch down. Then the camera pulls back out to the whole test page
   while a line of light runs along the floor from the impact, popping up each spike as it reaches it. ---- */
// how lit the chip is at time t: a glow each time a signal running down a plugged-in wire reaches it
const mindBoost = t => {
  let b = 0;
  for (let i = 0; i < 4; i++) {
    if (!wireOn(i)) continue;
    const u = (t * 0.42 + i * 0.29) % 1,
      d = Math.min(u, 1 - u);
    b += Math.exp(-(d / 0.035) * (d / 0.035));
  }
  return Math.min(1, b);
};
// a rope's fall: it drops, lands, hops once and settles. 0 is up in the air, 1 is lying flat
const dropE = u =>
  u <= 0 ? 0 : u < 0.62 ? (u / 0.62) * (u / 0.62) : u < 1 ? 1 - 0.14 * Math.sin((Math.PI * (u - 0.62)) / 0.38) : 1;
// the Mind to the Test: the drop into the course
const BOOT = {
  name: 'boot',
  needA: false,
  needB: false,
  hideB: (t, s) => (!s ? [] : t < s.tLand ? ['hopper', 'cog'] : []),
  introB: (k, t, s) => {
    if (!s) return 1;
    const L = s.tLand;
    if (k.startsWith('bug')) {
      const d = s.bugD[+k.slice(3)];
      return E.backOut(seg(t, L + d, L + d + 0.28), 2.4);
    }
    if (k === 'check') return E.backOut(seg(t, L + 0.32, L + 0.68), 1.7);
    if (k === 'mark') return E.io(seg(t, L + 0.52, L + 0.86));
    return 1;
  },
  setup(A, B, run, rev) {
    const MG = mindGeo(),
      TG = testGeo(),
      PA = propsOf(A.n).props,
      x0 = TG.x0,
      x1 = -x0,
      gy = TG.gy,
      Hd = H / K,
      hw = W / K / 2;
    const LA = Ldefs(A.n).map(k => PA[k].g);
    const tU = 0.84,
      tShrink = [0.86, 1.2],
      tJump = 1.3,
      hop = 26,
      Z = P2(1.65, 1.4), // on a phone the wires fall across the whole width, so it leans in less to keep them in view
      tZ = [0.86, 1.32],
      tPull = 0.85;
    // the fall: one small hop, then gravity, from the chip all the way down to the test floor one screen below
    const yb0 = MG.cy + RB / 2,
      Dd = gy + Hd - yb0,
      T = clamp(0.6 * Math.sqrt(Dd / 400), 1.0, 1.3);
    const ga = (Math.sqrt(2 * hop) + Math.sqrt(2 * hop + 2 * Dd)) / T,
      g = ga * ga,
      v0 = Math.sqrt(2 * g * hop),
      t1 = (2 * v0) / g;
    const yAt = u => yb0 - v0 * u + 0.5 * g * u * u;
    // the test run is set so the running robot touches down right under the gap, right as this one lands
    const tmp = tempo(),
      tLand = tJump + T;
    // this is a test of the wiring as it is right now; the runner is moved on so a plain touchdown lands under the chip.
    // (Played backwards, it is the run that is already there, frozen where the robot is right now.)
    if (!rev) newTestRun(true);
    if (!rev) {
      const PL = plan(),
        cNow = lapC(pt, PL),
        hw0 = W / K / 2;
      let best = null;
      for (const hL of [1, 0.5, 1.5, 2]) {
        if (best) break;
        if (lerp(x0, x1, hL / HOPS) < -hw0 + 34) continue;
        const i = PL.segs.findIndex(
          q => q.kind === 'arc' && !q.mv && !q.y0 && q.H <= 30 && hL >= q.h0 - 1e-9 && hL < q.h1 - 1e-9
        );
        if (i < 0) continue;
        const q = PL.segs[i],
          nx = PL.segs[i + 1];
        if (nx && nx.kind === 'arc' && nx.mv && q.h1 - hL < 0.5) continue;
        best = { t: segT(q, hL), h: hL };
      }
      if (!best)
        for (const d of PL.downs) {
          const dd = Math.abs(lerp(x0, x1, d.h / HOPS) - MG.cx);
          if (!best || dd < best.dd) best = { dd, t: d.t };
        }
      const wait = best.h !== undefined ? 0.85 * tmp : 0;
      pt += (((best.t - wait - cNow - tLand * tmp) % PL.T) + PL.T) % PL.T;
      testRun.lastC = null;
      if (wait) {
        testRun.landPt = pt + tLand * tmp;
        testRun.holdT = testRun.landPt + wait;
        testRun.hL = best.h;
      }
    }
    const land = runnerPose(rev ? pt : pt + tLand * tmp, x0, x1),
      dxB = MG.cx - land.x,
      cubeX = t => MG.cx;
    // the camera: leans in so the robot and the floor under it share the frame, falls with the robot, brakes so the floor
    // gets there first, then pulls back out to the whole test page
    const cy0 = lerp(MG.cy, gy, 0.5);
    const yL = gy + Hd - 17 - (0.2 * (Hd / 2)) / Z,
      NC = 300;
    let cum = null,
      kf = 1;
    for (let e = 0.32; e >= 0.12; e -= 0.02) {
      cum = [0];
      for (let i = 0; i < NC; i++) {
        const u = (T * (i + 0.5)) / NC,
          v = Math.max(0, -v0 + g * u),
          w = sm(seg(u, t1 * 0.7, t1 * 0.7 + 0.3 * T)) * (1 - sm(seg(u, T - e, T)));
        cum.push(cum[i] + (v * w * T) / NC);
      }
      kf = (yL - cy0) / cum[NC];
      if (kf <= 1.001) break;
    }
    const fol = u => {
        if (u <= 0) return 0;
        if (u >= T) return cum[NC];
        const f = (u / T) * NC,
          i = Math.min(NC - 1, Math.floor(f));
        return lerp(cum[i], cum[i + 1], f - i);
      },
      lim = z => hw * (1 - 1 / z);
    // the zoom starts easing back out just before the impact, so the camera never sits still at the moment of the hit
    const zAt = t => lerp(lerp(1, Z, E.io(seg(t, tZ[0], tZ[1]))), 1, E.io(seg(t, tLand - 0.12, tLand + tPull)));
    const cam = t => {
      const z = zAt(t);
      if (t >= tLand) {
        const p = E.io(seg(t, tLand, tLand + tPull)),
          zL = zAt(tLand),
          xL = clamp(cubeX(tLand), -lim(zL), lim(zL));
        return { x: lerp(xL, dxB, p), y: lerp(yL, Hd, p), z };
      }
      const zi = E.io(seg(t, tZ[0], tZ[1]));
      return { x: zi * clamp(cubeX(t), -lim(z), lim(z)), y: zi * cy0 + kf * fol(t - tJump), z };
    };
    const tP = tJump + (v0 + Math.sqrt(v0 * v0 + 2 * g * (gy - yb0))) / g; // when it drops through the floor
    // the landing sends a line of light along the floor both ways, and each spike pops up as it reaches it
    const RS = 1500,
      bugD = [2.5, 7.5, 11.5].map(f => 0.04 + Math.abs(lerp(x0, x1, f / 14) - land.x) / RS);
    // still specks of air along the way down; they only show as streaks when the camera is moving fast past them
    const fr = v => {
        const q = Math.sin(v) * 43758.5453;
        return q - Math.floor(q);
      },
      ax0 = cubeX(tJump),
      air = [];
    for (let i = 0; i < 16; i++) {
      let ax = ax0 + (((fr(i * 4.1414 + 1) * 2 - 1) * hw) / Z) * 0.95;
      if (Math.abs(ax - ax0) < 55) ax += ax < ax0 ? -70 : 70;
      air.push([ax, lerp(gy - 40, gy + Hd - 150, fr(i * 7.233 + 3))]);
    }
    const cues = [
      [0, 'whoosh', { d: 0.38, at: 0.7, v: 0.3 }],
      [0.4, 'clunk', { p: 1.1, v: 0.8 }],
      [0.42, 'stretch', { d: 0.3 }],
      [0.7, 'unlock'],
      ...[0, 1, 2, 3, 4, 5].map(i => [tU + 0.035 * i, 'pop', { p: 0.8 + 0.1 * i, v: 0.45 }]),
      ...[0, 1, 2, 3, 4, 5].map(i => [tU + 0.035 * i + 0.5, 'tick', { p: 0.7 + 0.06 * i, v: 0.35 }]),
      [tJump, 'boing', { p: 1.3, v: 0.4 }],
      [tP - 0.1, 'whoosh', { d: tLand - tP + 0.12, at: 0.85, v: 0.65 }],
      [tP, 'tick', { p: 0.8, v: 0.45 }],
      [tLand, 'thud', { v: 1 }],
      [tLand + 0.05, 'whoosh', { d: tPull, up: true, at: 0.4, v: 0.3 }],
      ...bugD.map((d, k) => [tLand + d + 0.04, 'plop', { p: 1.1 + 0.2 * k }]),
      [tLand + 0.4, 'tick', { p: 1.2, v: 0.5 }],
    ];
    return {
      MG,
      TG,
      LA,
      x0,
      x1,
      gy,
      Hd,
      hw,
      dxB,
      tU,
      tShrink,
      tJump,
      tLand,
      tP,
      T,
      tPull,
      yAt,
      cam,
      cubeX,
      land,
      RS,
      bugD,
      air,
      cues,
      full: tLand + tPull + 0.2,
      dur: tLand + tPull + 0.2,
      rev,
      kickAt: tLand + tPull,
      live: t => mindBoost(t),
    };
  },
  draw(t, A, B, s) {
    const MG = s.MG,
      gy = s.gy,
      clk = clock,
      plug = E.io(seg(t, 0, 0.4)),
      C = s.cam(t),
      Cn = s.cam(t + 0.01),
      vc = (Cn.y - C.y) / 0.01;
    // (rewound, the landing's jolt would build up to a stop, so RISE has a jolt of its own, s.kick)
    frame(
      0,
      s.rev
        ? s.kick
          ? s.kick(t)
          : 0
        : (13 * E.wobble(t - s.tLand, 9, 30) + 3 * E.wobble(t - s.tU - 0.55, 10, 40)) * taper(t, s.full, 0.25)
    );
    // the legs fold away as it leaves the floor backwards, and grow back as it lands going forwards
    if (s.rev) st.legT = clock - Math.max(0, t - s.tLand);
    else if (t >= s.tLand && !s.legSet) {
      s.legSet = true;
      st.legT = clock;
    }
    if (t >= s.tLand + s.tPull) {
      fillAll(B.bg);
      full(B.buf);
      return;
    }
    // world matrix: the mind page sits at the origin, the test page one screen below it
    const kz = K * C.z,
      MW = [kz * DPR, 0, 0, kz * DPR, (W / 2 + FX - kz * C.x) * DPR, (H / 2 + FY - kz * C.y) * DPR],
      MB = mul(MW, [1, 0, 0, 1, s.dxB, s.Hd]);
    fillAll(SP.ink);
    const top = H / 2 + kz * (s.Hd / 2 - C.y);
    if (top < H) {
      setM(MB);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-s.hw * 3, -s.Hd / 2, 4 * s.hw, s.Hd);
      ctx.clip();
      ctx.fillStyle = B.bg;
      ctx.fillRect(-s.hw * 3, -s.Hd / 2, 4 * s.hw, s.Hd);
      drawWorld(B.n, MB, { hide: asSet([...BOOT.hideB(t, s), 'cog']), intro: k => BOOT.introB(k, t, s) });
      setM(MB);
      ctx.restore();
    }
    setM(MW);
    // air streaks: still specks, drawn smeared by how fast the camera passes them
    {
      const L = vc * 0.04,
        a = 0.38 * sat((vc - 500) / 1200) * (t < s.tLand && !s.rev ? 1 : 0);
      if (a > 0.01) {
        ctx.fillStyle = rgba(SP.white, a);
        for (const [ax, ay] of s.air) ctx.fillRect(ax - 1.6 / C.z, ay - L / 2, 3.2 / C.z, L);
      }
    }
    if (t < s.tLand) {
      // the rest of the mind page goes too, never in one frame: the level's name, the program and the coaching arrow lift
      // and fade as the fix starts, and the circuit board fades as the camera begins to fall. Rewinding (RISE), they all
      // come back the same way, so its last frame is the mind page as it is
      const kw = 1 - E.io(seg(t, 0.02, 0.38)),
        kb = 1 - E.io(seg(t, s.tU - 0.1, s.tU + 0.45));
      if (kb > 0.002 || kw > 0.002)
        fadeParts(
          A.n,
          [
            [['pcb'], kb, 0],
            [['kicker', 'program', 'coach', 'pinglow', 'mark0', 'mark1', 'mark2', 'mark3'], kw, -28 * (1 - kw)],
          ],
          MW
        );
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      s.LA.forEach(a => {
        font(a.size, { st: a.st });
        ctx.fillStyle = a.col;
        ctx.fillText(a.ch, a.left, a.base);
      });
      // the wires: plugged, pulsed, then they let go and fall flat, leaving the gap
      const P = cablePts(MG, clk, plug, 0),
        N = 44,
        pv = 1 - sat((t - 0.36) / 0.1);
      for (let i = 0; i < 6; i++) {
        const isIn = i < 4,
          col = isIn ? CABC[i] : OUTC[i - 4],
          tu = s.tU + 0.035 * i;
        if (t < tu) {
          drawCable(P[i], col, 0, 1);
          if (isIn && !wireOn(i)) plugAt(P[i][3][0], P[i][3][1], 0, col, 1);
          else if (isIn) plugAt(P[i][3][0] - 14, P[i][3][1], 0, col, 1);
          if (pv > 0 && (!isIn || wireOn(i))) {
            const u = (clk * 0.42 + i * 0.29) % 1,
              q = bez(P[i], u),
              r = 5 * pv * sat((1 - u) / 0.06) * sat(u / 0.06);
            if (r > 0.2) circ(q[0], q[1], r, dotOn(col));
          }
          if (isIn) {
            const u = E.i2(seg(t, 0.42 + 0.02 * i, 0.72));
            if (u > 0 && u < 1) {
              const q = bez(P[i], u);
              circ(q[0], q[1], 9, dotOn(col));
            }
          }
          continue;
        }
        // a rope with its far end held: the free end drops first and the fall runs back along it; when the robot squeezes through, the ends by the gap flick
        const lv = isIn ? i : i - 4,
          yL = gy - 6 - 12 * lv,
          ex = isIn ? MG.pinL[0][0] : MG.pinR[0][0];
        ctx.beginPath();
        for (let j = 0; j <= N; j++) {
          const u = j / N,
            q = bez(P[i], u),
            free = isIn ? u : 1 - u,
            d = (1 - free) * 0.26,
            f = dropE(seg(t, tu + d, tu + d + 0.48));
          const fl = 16 * E.wobble(t - s.tP - 0.025 * lv, 6, 24) * Math.exp(-Math.abs(q[0] - ex) / 70);
          ctx[j ? 'lineTo' : 'moveTo'](q[0], lerp(q[1], yL, f) + fl);
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      drawMindText(MG, 1 - E.io(seg(t, 0, 0.32)));
      // the chip: lights up, shrinks into the robot in mid-air, then hops down onto the beat
      const fill = E.io(seg(t, 0.64, 0.86)),
        boost = Math.exp(-Math.pow((t - 0.74) / 0.05, 2));
      if (t < s.tU) {
        // as the signals pour in it squeezes down, charging up, and swells as it fills: then the wires let go
        const hk = 1 + hov.portal * 0.04,
          ch = Math.sin(Math.PI * seg(t, 0.46, 0.7)),
          sw = Math.sin(Math.PI * seg(t, 0.68, 0.86));
        ctx.save();
        ctx.translate(MG.cx, MG.cy);
        ctx.scale(hk * (1 + 0.05 * ch - 0.03 * sw), hk * (1 - 0.08 * ch + 0.07 * sw));
        ctx.translate(-MG.cx, -MG.cy);
        drawChip(MG, {
          boost: Math.min(1, boost * 0.8 + s.live(clk) * (1 - sat((t - 0.38) / 0.1))),
          labels: 1 - E.io(seg(t, 0.1, 0.4)),
        });
        if (fill > 0) circ(MG.cx, MG.cy, MG.cs * lerp(0.1, 0.3, fill), SP.white);
        ctx.restore();
      } else {
        const e = E.io(seg(t, s.tShrink[0], s.tShrink[1])),
          Sz = lerp(MG.cs, RB, e),
          k = E.io(seg(t, s.tShrink[0] + 0.08, s.tShrink[1]));
        const pins = 1 - sat((t - s.tU) / 0.1);
        if (pins > 0) {
          ctx.fillStyle = SP.white;
          for (const [px, py] of MG.pinL) ctx.fillRect(px - 22 * pins, py - 7, 22 * pins + 2, 14);
          for (const [px, py] of MG.pinR) ctx.fillRect(px - 2, py - 7, 22 * pins + 2, 14);
        }
        const u = Math.max(0, t - s.tJump),
          yb = MG.cy + Sz / 2 + s.yAt(u) - s.yAt(0),
          x = s.cubeX(t),
          rot = wrapPi(TAU * E.io(u / s.T));
        // it stretches with how fast it moves across the screen, then takes the running robot's touchdown squash
        const pose = runnerPose(pt, s.x0, s.x1),
          bl = sat((t - (s.tLand - 0.08)) / 0.08),
          scr = q => (s.yAt(q - s.tJump) - s.cam(q).y) * s.cam(q).z,
          vs = (scr(t + 0.008) - scr(t)) / 0.008,
          st = 0.26 * sat(vs / 3000) * (1 - bl);
        const sx = lerp(1 - st * 0.45, pose.sx, bl),
          sy = lerp(1 + st, pose.sy, bl),
          sky = s.Hd / 2;
        ctx.save();
        ctx.translate(x, yb);
        ctx.scale(sx, sy);
        botBox(0, -Sz / 2, Sz, rot, SP.white, k, 0, 1, mix(SP.white, SP.ink, k));
        ctx.restore();
        // past the edge of the test's sky it is the dark robot with the white eye, cut clean along that edge
        if (yb > sky - 4) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(-s.hw * 2, sky, 4 * s.hw, s.Hd * 2);
          ctx.clip();
          ctx.translate(x, yb);
          ctx.scale(sx, sy);
          botBox(0, -Sz / 2, Sz, rot, SP.ink, k, 0, 1, SP.white);
          ctx.restore();
        }
      }
    }
    // the line of light along the test floor
    {
      const u = (t - s.tLand) / 0.7;
      if (u > 0 && u < 1) {
        setM(MB);
        const r = (t - s.tLand) * s.RS,
          a = Math.pow(1 - u, 1.5),
          lx = s.land.x;
        ctx.fillStyle = rgba(SP.white, a);
        ctx.fillRect(lx - r, gy, 2 * r, 7);
        circ(lx - r, gy + 3.5, 6 * a + 1.5, rgba(SP.white, a));
        circ(lx + r, gy + 3.5, 6 * a + 1.5, rgba(SP.white, a));
      }
    }
    // the corner icon stays put while the pages move under it, and hands over once the test is in place
    setM(DF());
    drawProp(t < s.tLand ? A.n : B.n, 'cog');
  },
};

/* ---- Test back to Mind, to fix the wiring: the drop, rewound.
   Everything goes back the way it came, like a tape spooling backwards, and it gets up to speed the way a tape does.
   First the landing unwinds where the robot stands: the spikes sink back into the floor and the light runs back along it
   into the robot's feet, while its legs fold up under it, winding it up, and the camera eases in. Then it lifts off and
   rises up out of the test, faster and faster, through the dark and onto the chip's spot, swells back into the chip,
   the wires lift off the floor and swing back into their pins, and it all slows into the mind as it was.
   The camera rides up with it on a spring, so it never sets off or stops in a jolt. The page stands still while it
   plays, so the robot leaves from exactly where it is. ---- */
const RISE = Object.assign(reverse(BOOT, 'rise'), {
  holds: [[0, 99]],
  setup(A, B, run) {
    const s = BOOT.setup(B, A, run, true),
      L = s.tLand,
      b0 = L + s.tPull, // the drop's last moving frame: the test page at rest
      MG = s.MG;
    // how fast the rewind runs through each part of the drop (drop seconds per second), smoothly from one to the next:
    // brisk through the landing unwinding, slower as the legs fold (the wind up), lifting off gently and getting
    // faster and faster up the shaft, then braking into the mind
    const KN = [
        [b0, 3],
        [L + 0.38, 2.6],
        [L + 0.2, 1.4],
        [L, 1],
        [L - 0.15, 1.15],
        [L - 0.5, 2.3],
        [s.tJump + 0.1, 2.7],
        [0.86, 2.5],
        [0.45, 2],
        [0.15, 1.2],
        [0, 0.9],
      ],
      kAt = b => {
        for (let i = 0; i < KN.length - 1; i++) {
          const [b1, k1] = KN[i],
            [b2, k2] = KN[i + 1];
          if (b >= b2) return lerp(k1, k2, sm(sat((b1 - b) / (b1 - b2))));
        }
        return KN[KN.length - 1][1];
      };
    // the rewind's clock against the drop's: tb[i] is when the rewind reaches drop time b0 * (1 - i / N)
    const N = 900,
      tb = [0];
    for (let i = 0; i < N; i++) tb.push(tb[i] + b0 / N / kAt(b0 * (1 - (i + 0.5) / N)));
    const D = tb[N],
      tauAt = b => {
        const f = clamp((1 - b / b0) * N, 0, N),
          i = Math.min(N - 1, Math.floor(f));
        return lerp(tb[i], tb[i + 1], f - i);
      },
      btAt = t => {
        if (t <= 0) return b0;
        if (t >= D) return 0;
        let lo = 0,
          hi = N;
        while (hi - lo > 1) {
          const m = (lo + hi) >> 1;
          if (tb[m] <= t) lo = m;
          else hi = m;
        }
        return b0 * (1 - (lo + (t - tb[lo]) / (tb[hi] - tb[lo])) / N);
      };
    // the camera, worked out along the rewind's own clock: where it wants to be (closing in on the robot as it winds up,
    // following it up the shaft a little ahead, framing the chip and the floor as the wires come back, then the whole
    // mind) and a spring that follows that, so it sets off, speeds up and brakes smoothly
    const Zr = s.cam(s.tJump).z,
      Zw = Zr * P2(1.4, 1.75), // closer in on the robot while it winds up
      hw = s.hw,
      lim = z => hw * (1 - 1 / z),
      cy0 = s.cam(s.tJump).y,
      floorY = s.gy + s.Hd,
      robotY = b => (b >= L ? floorY : MG.cy + RB / 2 + s.yAt(Math.max(0, b - s.tJump)) - s.yAt(0)),
      tL = tauAt(L),
      want = t => {
        const b = btAt(Math.min(D, t + 0.05));
        if (b >= L) {
          const k = E.io(seg(t, 0, tL)),
            z = lerp(1, Zw, k),
            x = clamp(MG.cx, s.dxB - lim(z), s.dxB + lim(z));
          return [lerp(s.dxB, x, k), lerp(s.Hd, floorY - (0.16 * s.Hd) / z, k), z];
        }
        if (b >= s.tJump) {
          const y = Math.max(cy0, robotY(b) - (0.16 * s.Hd) / Zr),
            c = lerp(0, s.dxB, sat(y / s.Hd));
          return [clamp(MG.cx, c - lim(Zr), c + lim(Zr)), y, Zr];
        }
        const zi = E.io(seg(b, 0.6, 1.25));
        return [zi * clamp(MG.cx, -lim(Zr), lim(Zr)), zi * cy0, lerp(1, Zr, zi)];
      };
    const NC = Math.ceil(D * 240),
      h = D / NC,
      cam = [[s.dxB, s.Hd, 1]];
    {
      const w = 15,
        p = cam[0].slice(),
        v = [0, 0, 0];
      for (let i = 1; i <= NC; i++) {
        const g = want(i * h);
        for (let j = 0; j < 3; j++) {
          v[j] += (w * w * (g[j] - p[j]) - 2 * w * v[j]) * h;
          p[j] += v[j] * h;
        }
        cam.push(p.slice());
      }
    }
    const camAt = b => {
      const t = tauAt(b),
        f = clamp((t / D) * NC, 0, NC),
        i = Math.min(NC - 1, Math.floor(f)),
        e = sm(seg(t, D - 0.3, D)),
        q = [0, 1, 2].map(j => lerp(cam[i][j], cam[i + 1][j], f - i));
      return { x: q[0] * (1 - e), y: q[1] * (1 - e), z: lerp(q[2], 1, e) };
    };
    const tJ = tauAt(s.tJump),
      tU = tauAt(s.tU + 0.3);
    return Object.assign({}, s, {
      dur: D,
      btAt,
      cam: camAt,
      // a small knock as it pushes off the floor
      kick: b => 5 * E.wobble(tauAt(b) - tL, 10, 34) * taper(tauAt(b), D, 0.4),
      kickAt: D - 0.04,
      cues: [
        [0, 'whoosh', { d: tL, up: false, at: 0.8, v: 0.3 }],
        [tauAt(L + 0.3), 'stretch', { d: tL - tauAt(L + 0.3) }],
        [tL, 'boing', { p: 1.4, v: 0.4 }],
        [tL + 0.02, 'whoosh', { d: tJ - tL, up: true, at: 0.6, v: 0.6 }],
        ...[0, 1, 2, 3, 4, 5].map(i => [tU + 0.03 * i, 'tick', { p: 1.3 - 0.07 * i, v: 0.35 }]),
        [D - 0.06, 'clunk', { p: 1.1, v: 0.7 }],
      ],
    });
  },
  hideA: (t, s) => (s ? resolve(BOOT.hideB, s.btAt(t), s) : []),
  hideB: () => [],
  draw: (t, A, B, s, run) => BOOT.draw(s.btAt(t), B, A, s, run),
});
