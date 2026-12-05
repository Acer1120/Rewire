'use strict';

/* ============================================================ the title's endless course
   The robot on the title runs a loop of things forever, doing what the Wiring panel's wires say: it senses each thing,
   does the move its wire is plugged into (or nothing, for a loose wire), and clears it or crashes into it and scrambles
   back up. homeUpdate moves the run on each frame; homePose works out the robot's pose from it, with the same gait, jumps
   and landings as the Test page's robot, and homeReactions adds how it takes its plug falling out and being fixed.
   drawHomeCourse and drawHomeOver draw the course under and over it. */
// the course: obstacles in a loop, sensed, acted on, passed or crashed into. H_A: how far before a thing each move
// starts, at this screen's scale
const H_A0 = { hop: 118, leap: 178, duck: 120, zap: 0 },
  H_A = new Proxy(H_A0, { get: (t, m) => (t[m] || 0) * (homeLay().k || 1) });
// how far before thing o the robot touches it when its move is wrong (a gap: where it drops in)
const contactOf = o =>
  (homeLay().k || 1) *
  (o.type === 'spike'
    ? 104
    : o.type === 'bar'
      ? 122
      : o.type === 'gap'
        ? o.mv === 'hop'
          ? -44
          : 50
        : o.mv === 'hop' || o.mv === 'leap'
          ? 16
          : 102);
// moves the title's run on dt seconds: the robot runs, new things come along, each is sensed (its pulse runs down its
// wire), the move its wire says is done, and it is cleared or crashed into. Runs while the title (or a page change from
// or to it) is showing
function homeUpdate(dt) {
  const onHome = pageOf(curN) === 0 || (TR && (pageOf(TR.A.n) === 0 || pageOf(TR.B.n) === 0));
  if (!onHome || HM.run0 < 0) return;
  // (never during a page change, and when the title has only just come back it gets a moment of running first: a plug
  // popping the instant you land is a jolt nobody can follow)
  if (!HM.fell && HM.it > 0 && HM.go1 >= 0 && clock - HM.go1 > HFALL && !TR && clock - HM.run0 > 0.9) homeWorkLoose();
  const Lay = homeLay(),
    ramp = sat((clock - HM.run0) / 0.6),
    s0 = HM.stop >= 0 ? HM.stop : HM.away,
    stop = s0 >= 0 ? Math.max(0, 1 - (clock - s0) / 0.45) : 1;
  let v = HV * ramp * stop;
  if (HM.crash) {
    if (clock - HM.crash.t0 > 0.95) {
      HM.crash.o.done = true;
      HM.crash.o.gone = true;
      HM.respawnT = clock;
      HM.rk = HM.crash.o.type === 'gap' ? 'climb' : 'up';
      HM.climbX = Math.max(0, HM.crash.o.cx + 82 * (Lay.k || 1) + Lay.RS * 0.3 - (HM.x + HV * 0.375));
      HM.crash = null;
    } else v = 0;
  }
  {
    const tr = clock - HM.respawnT;
    if (tr < 1.2) v *= sm(sat(tr / 0.45));
  }
  while (HM.obs.length < 6) {
    const k = HM.n++;
    HM.obs.push({
      type: HSEQ[k % HSEQ.length],
      cx: (660 + k * HGAP) * (Lay.k || 1),
      sensed: false,
      done: false,
      gone: false,
      zapT: -9,
      crashT: -9,
    });
  }
  const o = HM.obs.find(q => !q.done);
  if (o && HM.stop < 0 && !HM.crash) {
    const d = o.cx - HM.x;
    if (!o.sensed && d < 270 * (Lay.k || 1)) {
      o.sensed = true;
      o.senseT = clock;
      o.no = ++HM.cases;
      const si = SENS.indexOf(o.type),
        j = HM.wire[si];
      o.j = j;
      o.mv = j >= 0 ? MOVES[j] : null;
      o.ok = !!o.mv && BEATS[o.type].includes(o.mv);
      HM.sig[si] = clock;
      // its pulse reaches the pin (it clicks) or the bare end of a loose plug PULSE from now, and the rule rolls in
      if (j >= 0) HM.pinT[j] = clock + PULSE;
      else HM.spark[si] = clock + PULSE;
      const r0 = HM.rule;
      HM.rule = { t: clock, s: si, m: j >= 0 ? j : 4, s0: r0 ? r0.s : si, m0: r0 ? r0.m : 0, first: !r0 };
      // a soft tick as the pulse dives into its socket, higher for each pin down; a little squeak if it finds no socket
      tw({ delay: PULSE, d: 0 }).then(() => {
        if (pageOf(curN) !== 0) return;
        if (j >= 0) sfx('tick', { p: 1 + 0.12 * j, v: 0.22 });
        else sfx('squeak', { p: 1.3, d: 0.16 });
      });
    }
    if (o.sensed) {
      if (o.ok) {
        if (o.type === 'bug' && o.zapT < 0 && d < 190) {
          o.zapT = clock;
          sfx('zap', { v: 0.25 });
        }
        if (d < -(H_A[o.mv] || 70) - 34 * (Lay.k || 1)) {
          o.done = true;
          o.res = 'pass';
          o.resT = clock;
          HM.streak++;
          if (HM.streak === 4 && !HM.wire.includes(-1)) sfx('ding', { v: 0.5 });
        }
      } else if (d < contactOf(o)) {
        HM.crash = { o, t0: clock };
        o.crashT = clock;
        if (o.type !== 'gap') o.goneT = clock + 0.62;
        o.res = 'crash';
        HM.streak = 0;
        if (HM.firstCrash < 0) HM.firstCrash = clock;
        sfx('bonk', { v: 0.5 });
        if (o.type === 'gap') sfx('thud', { v: 0.4 });
      }
    }
  }
  // it sprints into a leap and eases off after landing, so a leap is a long, fast jump under the same gravity as a hop
  {
    const kk = Lay.k || 1,
      lp = HM.obs.find(q => !q.gone && q.sensed && q.ok && q.mv === 'leap');
    if (lp && !HM.crash) {
      const dd = lp.cx - HM.x,
        A = H_A.leap;
      v *= 1 + 0.4 * sm(sat((270 * kk - dd) / (270 * kk - A))) * (1 - sm(sat((-A - dd) / (240 * kk))));
    }
  }
  HM.x += v * dt;
  HM.v = v;
  // down from a jump: noted on the tick it passes the end of the arc, once it has moved, so the pose never has a
  // tick that is neither the jump nor the landing
  {
    const q = HM.stop < 0 && !HM.crash && HM.obs.find(z => !z.done && z.sensed);
    if (q && q.ok && (q.mv === 'hop' || q.mv === 'leap') && !q.landed && q.cx - HM.x < -(H_A[q.mv] || 0)) {
      q.landed = true;
      HM.landX = q.cx + H_A[q.mv];
      HM.landT = clock - (HM.x - HM.landX) / Math.max(1, v || HV);
      HM.landMv = q.mv;
      // the first hard landing shakes the panel, and the spike plug works loose
      if (!HM.fell && HM.it > 0) {
        HM.jarT = HM.landT;
        homeWorkLoose();
      }
    }
  }
  HM.obs = HM.obs.filter(q => q.cx - HM.x > -Lay.hw - 420);
}
// the four lights on the robot's body, one per sensor: dim in its colour while that sensor is wired, dark when its wire
// is loose. Each flashes as its wire goes in, and as its sensor sees something; the spike one flickers out as its plug goes
function homeLights(tI) {
  return [0, 1, 2, 3].map(i => {
    const tc = tI - HREV(i) - 0.7,
      done = HM.introDone || HM.built,
      wired = HM.wire[i] >= 0 && HM.it > 0 && (done || tc > 0);
    let l = wired ? 0.03 : 0;
    if (!done && tc > 0 && tc < 0.5) l = Math.max(l, 1 - tc / 0.5);
    l = Math.max(l, sat(1 - (clock - HM.sig[i]) / 0.7));
    const f = clock - HM.fallT;
    if (i === 0 && f > 0 && f < 0.45) l = Math.sin(f * 60) > 0 ? 0.7 * (1 - f / 0.45) : 0;
    return l;
  });
}
// how the robot takes its plug falling out, and being fixed, acted with its body and its eye (no signs over its head).
// The plug pops: it jumps, startled, eye wide and pupil small, then tilts its head and squints up at the loose plug.
// Fixed: a happy little bounce, its eye smiling from below. Added on top of its pose, so page changes get it too
function homeReactions(P, Lay) {
  if (HM.crash) return P; // a crash takes over; its first frames ease from this pose
  const S = Lay.RS,
    s0 = HM.stop >= 0 ? HM.stop : HM.away,
    k = s0 >= 0 ? 1 - E.io(sat((clock - s0) / 0.3)) : 1, // pressing start settles it, reaction and all
    oo = clock - HM.oopsT,
    jo = clock - HM.joyT;
  let sq = 0; // squash (minus) and stretch (plus), turned into sx and sy at the end
  if (oo > 0 && oo < 1.7) {
    // startled: straight up off the floor, stretched, feet tucked, and down with a squash. If the plug went while it
    // was already in the air, it only flinches (whether it is on the floor is decided once, as the plug goes)
    if (!HM.startle || HM.startle.t !== HM.oopsT) HM.startle = { t: HM.oopsT, k: P.lift < S * 0.08 ? 1 : 0.25 };
    const g = HM.startle.k,
      v = sat(oo / 0.34),
      L = landing(oo - 0.34, 0.6),
      wide = sm(sat(oo / 0.06)) * (1 - sm(sat((oo - 0.45) / 0.4))),
      // then a slow tilt of the head and a squint at the plug, held a moment, and back
      ti = sm(sat((oo - 0.3) / 0.5)) * (1 - sm(sat((oo - 1.15) / 0.5)));
    P.lift += g * k * S * 0.24 * jumpY(v);
    P.tuck += g * k * 0.45 * Math.sin(Math.PI * v);
    sq += g * k * (0.1 * Math.sin(Math.PI * sat(v / 0.5)) - (L ? 0.16 * L.sq : 0));
    P.crouch += g * k * (L ? 0.5 * L.cr : 0);
    P.open += k * 0.32 * wide;
    P.pupil = 1 - k * 0.35 * wide;
    P.rot -= k * 0.17 * ti;
    P.squint = Math.max(P.squint, k * 0.34 * ti);
  }
  if (jo > 0 && jo < 1.3) {
    // the bounce itself is the page's (a lift over 0.45 s): this stretches it on the way up, squashes it on landing,
    // rocks it from side to side and smiles its eye
    const v = sat(jo / 0.45),
      L = landing(jo - 0.45, 0.5),
      glad = sm(sat(jo / 0.12)) * (1 - sm(sat((jo - 0.8) / 0.45)));
    sq += k * (0.08 * Math.sin(Math.PI * sat(v / 0.5)) - (L ? 0.15 * L.sq : 0));
    P.crouch += k * (L ? 0.4 * L.cr : 0);
    P.tuck += k * 0.35 * Math.sin(Math.PI * v);
    P.rot += k * 0.07 * Math.sin(TAU * sat(jo / 1.1) * 1.5) * glad;
    P.happy = k * glad;
  }
  P.sy += sq;
  P.sx -= 0.7 * sq;
  P.y = P.lift;
  return P;
}
// just before it sets off for the first time it sinks into a crouch and leans in, then springs out of it as it goes
function homeSetGo() {
  const g = clock - HM.run0;
  if (!(g > -0.34 && g < 0.28) || HM.it < 0 || HM.run0 !== HM.go1) return 0;
  return g < 0 ? sm((g + 0.34) / 0.34) : 1 - sm(g / 0.28);
}
// the title robot's pose. Running into something is a hard cut to a new pose, so the first few frames of a crash
// ease over from the last pose it had while running
function homePose(Lay) {
  const P = homeReactions(homePose1(Lay), Lay);
  if (!HM.crash) {
    HM.lastP = Object.assign({}, P, { feet: P.feet.map(f => f.slice()) });
    return P;
  }
  const q = HM.lastP,
    tc = clock - HM.crash.t0;
  if (!q || tc >= 0.06 || tc < 0) return P;
  const k = 1 - sm(tc / 0.06);
  for (const f of ['x', 'lift', 'y', 'sx', 'sy', 'crouch', 'tuck', 'duck']) P[f] = lerp(P[f], q[f], k);
  P.rot += wrapPi(q.rot - P.rot) * k;
  P.feet = lerpPts(P.feet, q.feet, k);
  return P;
}
// the pose itself, worked out from where the robot is on the course and what it is doing there
function homePose1(Lay) {
  const S = Lay.RS,
    kk = Lay.k || 1,
    amt = clamp((HM.v || 0) / HV, 0, 1),
    ea = sm(amt),
    Hh = mv => (mv === 'leap' ? 168 : 132) * Lay.jump;
  const HPIT = () => -(PORT ? 120 : 92),
    tr = clock - HM.respawnT,
    rx =
      HM.rk === 'up' && tr < 0.55
        ? -S * 0.38 * (1 - E.io(sat(tr / 0.55)))
        : HM.rk === 'climb' && tr < 1.3
          ? HM.climbX * (tr < 0.6 ? sm(sat((tr / 0.6 - 0.14) / 0.86)) : 1 - E.io(sat((tr - 0.6) / 0.7)))
          : 0;
  const g = gait(HM.x + rx, S * 1.3, 0.3, S * 0.15);
  const P = {
    x: rx,
    lift: S * 0.06 * g.air * ea,
    rot: (0.1 + 0.03 * g.down) * ea,
    sx: 1 + (0.035 * g.down - 0.02 * g.air) * ea,
    sy: 1 - (0.055 * g.down - 0.035 * g.air) * ea,
    crouch: 0.14 * g.down * ea,
    tuck: 0.2 * g.air * ea,
    a: 1,
    dizzy: false,
    duck: 0,
    flail: false,
    glow: 0,
    open: 1,
    squint: 0,
    look: null,
    dust: 0,
    skid: false,
    feet: g.feet.map(f => [f[0] * ea, f[1] * ea]),
  };
  {
    const k = homeSetGo();
    P.crouch += 0.34 * k;
    P.rot += 0.14 * k;
    P.sy -= 0.07 * k;
    P.sx += 0.05 * k;
  }
  const blendFeet = (to, e) => {
    P.feet = lerpPts(P.feet, to, e);
  };
  // touching down: t seconds since the feet hit, feet planted where they hit, the body turned r0 when it hit
  const touch = (t, amp, feetAt, r0) => {
    const L = landing(t, amp);
    if (!L) return;
    const e = 1 - sm(sat(t / 0.3)),
      kr = Math.exp(-10 * t);
    // all landing at first; the stride eases back in as it fades
    blendFeet(feetAt, e);
    P.lift *= 1 - e;
    P.tuck *= 1 - e;
    P.sy = lerp(P.sy, 1, e) - 0.2 * L.sq;
    P.sx = lerp(P.sx, 1, e) + 0.13 * L.sq;
    P.crouch = Math.max(lerp(P.crouch, 0, e), 0.78 * L.cr);
    P.rot = lerp(P.rot, r0, kr) + 0.2 * L.cr;
    P.squint = Math.max(P.squint, 0.5 * L.cr);
    if (t < 0.45) P.dust = t / 0.45;
  };
  if (HM.crash) {
    const c = HM.crash,
      t = clock - c.t0,
      o = c.o,
      d = o.cx - HM.x,
      A = H_A[o.mv] || 0,
      air = A && (o.mv === 'hop' || o.mv === 'leap'),
      w = air ? clamp((A - d) / (2 * A), 0, 1) : 0;
    const y0 = air ? Hh(o.mv) * jumpY(w) : 0,
      r0 = air ? wrapPi(jumpRot(o.mv, w)) : 0;
    P.feet = [
      [0, 0],
      [0, 0],
    ];
    P.tuck = 0;
    P.crouch = 0;
    P.sx = 1;
    P.sy = 1;
    P.lift = 0;
    if (o.type === 'gap') {
      // a beat standing on nothing, looking down, then down into the hole, a bump at the bottom, sat there seeing stars
      const hang = 0.11,
        yb = HPIT() + S * 0.04,
        tHit = hang + Math.sqrt(Math.max(0, y0 - yb) / (S * 9)),
        tf = Math.max(0, t - hang),
        tl = t - tHit;
      P.lift = Math.max(yb, y0 - S * 9 * tf * tf);
      P.rot = r0 * (1 - sm(sat(t / 0.3)));
      P.look = [0.15, 1];
      P.open = t < hang + 0.05 ? 1.28 : 1;
      if (tl < 0) {
        P.flail = tf > 0;
        P.sy = 1 + 0.14 * sat(tf / 0.15);
        P.sx = 1 - 0.08 * sat(tf / 0.15);
      } else {
        const L = landing(tl, 0.9);
        P.dizzy = true;
        P.feet = [
          [S * 0.04, yb],
          [-S * 0.04, yb],
        ];
        P.crouch = 0.85 * sm(sat(tl / 0.07));
        P.rot = -0.1 + 0.06 * Math.sin(t * 11) * sm(sat(tl / 0.15));
        if (L) {
          P.sy -= 0.2 * L.sq;
          P.sx += 0.13 * L.sq;
        }
      }
    } else {
      // hit: squashed against it, knocked back through the air tumbling, down on its seat, a moment seeing stars, a shake, up
      const b = sat((t - 0.02) / 0.36),
        tl = t - 0.38,
        hit = t < 0.035 ? sm(t / 0.035) : 1 - sm(sat((t - 0.035) / 0.12)),
        up = sat((t - 0.76) / 0.19);
      P.x = -S * 0.38 * E.o4(b);
      P.lift = lerp(y0, 0, E.o4(b)) + S * 0.32 * Math.sin(Math.PI * b);
      P.flail = b > 0 && b < 1;
      P.dizzy = t > 0.09 && t < 0.86;
      P.rot = r0 * (1 - E.o4(b)) - 1.05 * Math.sin(Math.PI * b * 0.86);
      P.look = [0, 0];
      if (o.type === 'bar') {
        P.sx = lerp(1, 1.16, hit);
        P.sy = lerp(1, 0.8, hit);
      } else {
        P.sx = lerp(1, 0.8, hit);
        P.sy = lerp(1, 1.12, hit);
      }
      P.squint = 0.8 * hit;
      if (tl > 0) {
        const L = landing(tl, 0.9),
          sit = sm(sat(tl / 0.08)) * (1 - E.io(up)),
          r1 = -1.05 * Math.sin(Math.PI * 0.86);
        P.crouch = 0.85 * sit - 0.12 * Math.sin(Math.PI * up);
        P.rot =
          lerp(r1, -0.13 + 0.07 * Math.sin(t * 11), sm(sat(tl / 0.16))) * (1 - E.io(up)) +
          0.13 * Math.sin(up * 34) * (1 - up) * sat(up * 6);
        if (L) {
          P.sy -= 0.2 * L.sq;
          P.sx += 0.13 * L.sq;
        }
        P.sy += 0.08 * Math.sin(Math.PI * up);
        if (tl < 0.45) P.dust = tl / 0.45;
      }
    }
    P.y = P.lift;
    return P;
  }
  // out of the hole: a scramble up and over the edge, legs going, then back to running
  if (HM.rk === 'climb' && tr < 0.6) {
    const u = tr / 0.6,
      w = sat((u - 0.14) / 0.86),
      yb = HPIT() + S * 0.04;
    P.x = rx;
    P.lift = lerp(yb, 0, w) + S * 0.5 * jumpY(w);
    P.dizzy = u < 0.4;
    P.look = [1, -0.3];
    if (u < 0.14) {
      const e = u / 0.14;
      P.feet = [
        [S * 0.04, yb],
        [-S * 0.1, yb],
      ];
      P.crouch = lerp(0.85, -0.12, E.o4(e));
      P.sy = lerp(0.9, 1.12, e);
      P.sx = lerp(1.06, 0.93, e);
      P.rot = lerp(-0.1, 0.22, e);
      P.tuck = 0;
    } else {
      P.flail = w < 0.5;
      P.tuck = 0.7 * Math.sin(Math.PI * w);
      P.trail = 0.4 * Math.sin(Math.PI * w);
      P.feet = [
        [lerp(-S * 0.2, S * 0.16, sm(w)), 0],
        [lerp(-S * 0.06, S * 0.04, sm(w)), 0],
      ];
      P.rot = lerp(0.22, -0.1, sm(w));
      P.sy = 1 + 0.1 * sat(1 - w / 0.3) + 0.05 * sat((w - 0.75) / 0.25);
      P.sx = 1 - 0.05 * sat(1 - w / 0.3);
    }
    P.y = P.lift;
    return P;
  }
  if (HM.rk === 'climb' && tr < 1.3)
    touch(
      tr - 0.6,
      0.85,
      [
        [S * 0.16, 0],
        [S * 0.04, 0],
      ],
      -0.1
    );
  // just down from a jump
  {
    const t = clock - (HM.landT === undefined ? -9 : HM.landT),
      dl = HM.x - (HM.landX || 0);
    if (t < 0.7)
      touch(
        t,
        1,
        [
          [S * 0.16 - dl, 0],
          [S * 0.04 - dl, 0],
        ],
        wrapPi(jumpRot(HM.landMv, 1))
      );
  }
  const o = HM.obs.find(q => !q.done && q.sensed);
  if (o && o.mv) {
    const d = o.cx - HM.x,
      A = H_A[o.mv],
      pre = S * 0.45,
      plant = [
        [S * 0.04 + (d - A), 0],
        [-S * 0.14 + (d - A), 0],
      ];
    if (o.mv === 'hop' || o.mv === 'leap') {
      const big = o.mv === 'leap';
      // the step before: it sinks onto both feet and leans in
      if (d >= A && d < A + pre) {
        const e = sm(sat((A + pre - d) / pre));
        blendFeet(plant, e);
        P.crouch = lerp(P.crouch, 0.72, e);
        P.lift *= 1 - e;
        P.tuck *= 1 - e;
        P.sy = lerp(P.sy, 0.86, e);
        P.sx = lerp(P.sx, 1.09, e);
        P.rot = lerp(P.rot, 0.28, e);
        P.look = [1, lerp(0.35, -0.2, e)];
      }
      // in the air: legs push off and trail, knees in at the top, then reach for the floor
      // in the air: it uncoils out of the crouch, stretches, rounds over the top, stretches falling, and its feet
      // reach exactly where they will plant
      else if (d < A && d > -A) {
        const u = (A - d) / (2 * A),
          off = sm(sat(u / 0.2)),
          push = sm(sat(u / 0.06)),
          leave = sm(sat(u / 0.22)),
          airF = [
            [lerp(-S * 0.22, S * 0.16, sm(u)), 0],
            [lerp(-S * 0.06, S * 0.04, sm(u)), 0],
          ];
        P.trail = big ? 0 : 0.55 * Math.sin(Math.PI * u);
        P.lift = Hh(o.mv) * jumpY(u);
        P.feet = plant.map((ft, i) => [lerp(ft[0], airF[i][0], off), 0]);
        P.crouch = lerp(0.72, -0.15, push) * (1 - sm(sat((u - 0.06) / 0.16)));
        P.tuck = big ? Math.min(1, 1.8 * Math.sin(Math.PI * u)) : 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.1));
        const st0 = 1 - sm(sat((u - 0.06) / 0.18)),
          st1 = Math.sin(Math.PI * sat((u - 0.6) / 0.4));
        P.sy = lerp(0.86, 1 + 0.15 * st0 + 0.07 * st1, push);
        P.sx = lerp(1.09, 1 - 0.08 * st0 - 0.04 * st1, push);
        P.rot = lerp(0.28, jumpRot(o.mv, u), leave);
        P.look = [1, lerp(-0.2, big ? 0.15 : lerp(-0.3, 0.95, sm(u)), leave)];
      }
    }
    // a slide under the bar: drops low and leans back, feet out in front, skidding, eyes up at the bar; pops up past it
    if (o.mv === 'duck') {
      const m0 = A + 80 * kk,
        ein = sm(sat((m0 - d) / (56 * kk))),
        eout = sat((-A + 26 * kk - d) / (56 * kk)),
        e = ein * (1 - sm(eout)),
        pop = Math.sin(Math.PI * eout);
      if (d < m0 + 1) {
        blendFeet(
          [
            [S * 0.3, 0],
            [S * 0.14, 0],
          ],
          e
        );
        P.crouch = lerp(P.crouch, 1, e) - 0.3 * pop;
        P.lift *= 1 - e;
        P.tuck *= 1 - e;
        P.sy = lerp(P.sy, 0.84, e) + 0.012 * Math.sin(clock * 70) * e + 0.1 * pop;
        P.sx = lerp(P.sx, 1.08, e) - 0.05 * pop;
        P.rot = lerp(P.rot, -0.22, e) + 0.1 * pop;
        P.duck = e;
        P.look = [lerp(1, 0.25, e), lerp(0.35, -1, e)];
        if (e > 0.5) {
          P.dust = (clock * 2.4) % 1;
          P.skid = true;
        }
      }
    }
    // a zap: the eye narrows as it takes aim, then flashes wide and the kick rocks it back
    if (o.type === 'bug' && o.mv === 'zap') {
      if (o.zapT < 0) {
        const e = sm(sat((270 * kk - d) / (270 * kk - 190)));
        P.open = lerp(1, 0.78, e);
        P.glow = 0.3 * e;
        P.look = [1, 0.55];
      } else {
        const u = clock - o.zapT,
          k2 = Math.exp(-u * 9),
          kick = k2 * sm(sat(u / 0.03));
        if (u < 0.5) {
          P.x -= S * 0.1 * kick;
          P.glow = sat(1 - u / 0.3);
          P.open = 1 + 0.3 * k2;
          P.rot -= 0.2 * kick;
          P.look = [1, 0.55];
        }
      }
    }
  }
  // pressing start (or going into Settings): it settles onto both feet and looks at you
  if (HM.stop >= 0 || HM.away >= 0) {
    const k = 1 - E.io(sat((clock - (HM.stop >= 0 ? HM.stop : HM.away)) / 0.3));
    P.x *= k;
    P.lift *= k;
    P.rot *= k;
    P.crouch *= k;
    P.tuck *= k;
    P.sx = lerp(1, P.sx, k);
    P.sy = lerp(1, P.sy, k);
    P.feet = P.feet.map(f => [f[0] * k, f[1] * k]);
    P.look = null;
    P.dust = 0;
    P.squint *= k;
  }
  // back on the title after Start: from standing (just as the page change left it) it eases back into its run
  if (HM.resumeT > 0 && clock - HM.resumeT < 0.6) {
    const k = E.io(sat((clock - HM.resumeT) / 0.6));
    P.x *= k;
    P.lift *= k;
    P.rot *= k;
    P.crouch *= k;
    P.tuck *= k;
    P.sx = lerp(1, P.sx, k);
    P.sy = lerp(1, P.sy, k);
    P.feet = P.feet.map(f => [f[0] * k, f[1] * k]);
    P.dust *= k;
    P.squint *= k;
  }
  P.y = P.lift;
  return P;
}
// a page change's pose for the robot, blended over its own by hold (numbers ease, switches flip halfway)
function heldPose(P, Q, hold) {
  if (!Q) return {};
  const o = {};
  for (const k in Q) o[k] = typeof Q[k] === 'number' ? lerp(P[k] || 0, Q[k], hold) : hold > 0.5 ? Q[k] : P[k];
  return o;
}
// the title's course, in page units: the ground with its pits, distance ticks running past, and the things themselves
// (the bars' beams go over the robot: drawHomeOver)
function drawHomeCourse(Lay) {
  const sxOf = o => Lay.RX + (o.cx - HM.x);
  const kk = Lay.k,
    gk = o => (o.goneT ? 1 - E.io(sat((clock - o.goneT) / 0.28)) : 1),
    pits = HM.obs
      .filter(o => o.type === 'gap' && gk(o) > 0.01)
      .map(o => [sxOf(o) - 82 * kk * gk(o), sxOf(o) + 82 * kk * gk(o)])
      .sort((p, q) => p[0] - q[0]),
    L0 = -Lay.hw - 20,
    R0 = Lay.hw + 20,
    D = PORT ? 120 : 92;
  ctx.fillStyle = SP.ink;
  ctx.fillRect(L0, Lay.GY, R0 - L0, Lay.hv - Lay.GY + 40);
  pits.forEach(([x0, x1]) => {
    ctx.fillStyle = SP.light;
    ctx.fillRect(x0, Lay.GY - 1, x1 - x0, D);
    rr((x0 + x1) / 2, Lay.GY + D - 14, x1 - x0, 28, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(21,21,21,.08)';
    ctx.fillRect(x0, Lay.GY + D - 6, x1 - x0, 6);
  });
  // distance ticks running past
  ctx.fillStyle = 'rgba(236,236,232,.22)';
  const off = HM.x % 64;
  for (let x = L0 - off; x < R0; x += 64) {
    const k = Math.round((x + HM.x - Lay.RX) / 64);
    if (pits.some(([p0, p1]) => x > p0 - 4 && x < p1 + 4)) continue;
    ctx.fillRect(x, Lay.GY + 10, 2.5, k % 5 === 0 ? 18 : 8);
  }
  HM.obs.forEach(o => {
    const gq = gk(o);
    if (o.gone || gq <= 0.01) return;
    const x = sxOf(o);
    if (x < L0 - 200 || x > R0 + 200) return;
    const gy = Lay.GY + (o.type === 'spike' ? 68 * kk * (1 - gq) : 0);
    ctx.globalAlpha = o.type === 'bar' ? gq : 1;
    if (o.type === 'spike') {
      ctx.beginPath();
      ctx.moveTo(x - 38 * kk, gy);
      ctx.lineTo(x, gy - 68 * kk);
      ctx.lineTo(x + 38 * kk, gy);
      ctx.closePath();
      ctx.fillStyle = SP.ink;
      ctx.fill();
    }
    if (o.type === 'bar') {
      ctx.fillStyle = '#3A3A38';
      ctx.fillRect(x + 40 * kk, gy - 204 * kk, 10 * kk, 204 * kk);
      ctx.fillRect(x + 30 * kk, gy - 5, 30 * kk, 5);
    }
    if (o.type === 'bug') {
      const z = o.zapT > 0 ? clock - o.zapT : -1,
        jmp =
          HM.crash && HM.crash.o === o && (o.mv === 'hop' || o.mv === 'leap')
            ? Math.sin(sat((clock - o.crashT) / 0.4) * Math.PI) * 70
            : 0;
      if (z < 0.12) {
        ctx.save();
        ctx.translate(x, gy - jmp);
        ctx.scale(kk * gq, kk * gq);
        ctx.translate(-x, -gy);
        const by = gy,
          r = 30,
          wg = Math.sin(clock * 16 + o.cx) * 6;
        ctx.strokeStyle = SP.ink;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - 16, by - 12);
        ctx.lineTo(x - 40, by + wg * 0.3);
        ctx.moveTo(x + 16, by - 12);
        ctx.lineTo(x + 40, by - wg * 0.3);
        ctx.moveTo(x - 10, by - 27);
        ctx.lineTo(x - 22, by - 46 + wg);
        ctx.moveTo(x + 10, by - 27);
        ctx.lineTo(x + 22, by - 46 - wg);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, by, r, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = SP.ink;
        ctx.fill();
        circ(x - 11, by - 14, 5.5, SP.white);
        ctx.restore();
      } else if (z < 0.6) {
        for (let k = 0; k < 9; k++) {
          const an = (k / 9) * TAU,
            d = z * 170;
          circ(x + Math.cos(an) * d, gy - 20 + Math.sin(an) * d * 0.6, 7 * (1 - z / 0.6), SP.yellow);
        }
      }
    }
  });
  ctx.globalAlpha = 1;
}
// what goes over the title robot: the bars' beams, and the zap from its eye to a bug. S: its size, P: its pose
function drawHomeOver(Lay, S, P) {
  const sxOf = o => Lay.RX + (o.cx - HM.x);
  HM.obs.forEach(o => {
    if (o.gone || o.type !== 'bar') return;
    const gq = o.goneT ? 1 - E.io(sat((clock - o.goneT) / 0.28)) : 1;
    if (gq <= 0.01) return;
    ctx.globalAlpha = gq;
    const x = sxOf(o),
      kk = Lay.k,
      y = Lay.GY - 174 * kk;
    rr(x, y, 128 * kk, 22 * kk, 8 * kk);
    ctx.fillStyle = SP.ink;
    ctx.fill();
    ctx.fillStyle = SP.yellow;
    for (let k = -2; k <= 2; k++) ctx.fillRect(x + (k * 24 - 5) * kk, y - 6 * kk, 10 * kk, 12 * kk);
    ctx.globalAlpha = 1;
  });
  const zo = HM.obs.find(o => o.type === 'bug' && o.zapT > 0 && clock - o.zapT < 0.14);
  if (zo) {
    const bx = sxOf(zo),
      [x0, y0] = botEye(Lay.RX, Lay.GY, S, P);
    ctx.strokeStyle = SP.yellow;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let k = 0; k <= 7; k++) {
      const u = k / 7,
        yy = lerp(y0, Lay.GY - 22, u) + (k % 2 ? -1 : 1) * (k && k < 7 ? 16 : 0);
      k ? ctx.lineTo(lerp(x0, bx, u), yy) : ctx.moveTo(x0, y0);
    }
    ctx.stroke();
  }
}
