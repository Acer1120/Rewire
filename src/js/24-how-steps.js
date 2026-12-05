'use strict';

/* ============================================================ How to play: what the stage shows
   Each step is a scene: howSense, howWire, howRunStep, howFix and howGo work out, for this moment, what the stage
   shows (a state like howBlank) from what you have done so far (play, in 24-how-play-along.js); 24-how-draw.js draws
   it. The course and the robot on it are shared by every step (howCourse), so the robot is one robot all the way
   through: it stands at the start, runs when you press Run with the Test page's own plan and motion, and hops back to
   the start when it has to go again. */

/* ---------- what the stage shows at one moment */
function howBlank(L, t) {
  return {
    ends: [0, 1, 2, 3].map(i => looseEnd(L, i, t)),
    show: [0, 0, 0, 0], // which wires are on the stage
    on: [0.42, 0.42, 0.42, 0.42], // how lit each tag is (0.42 dark, 1 its full colour)
    ping: [-1, -1, -1, -1], // a ring spreading out of a tag (0 to 1), -1 for none
    mark: [0, 0, 0, 0], // how a run went at that tag's thing: 1 got past, -1 crashed
    shake: [0, 0, 0, 0], // the wrong tag, shaking its head
    bad: [0, 0, 0, 0], // a plug flashing red: that wire made it crash
    pins: [0, 0, 0, 0], // how lit each pin is
    pills: [0, 0, 0, 0], // the rule each wire makes, written on it (0 hidden, 1 shown)
    hotPill: -1,
    comet: null, // a signal running along a wire: { i, u, lost }
    look: [0, 0], // where the chip's eye looks, and a pulse when a move fires
    pulse: 0,
    worry: 0,
    happy: 0,
    party: -1, // confetti out of the chip, this long ago
    cam: { x: 0, span: HOW_SPAN },
    things: null, // what is on the course: [{ q, x }] and the lap time they are at
    over: null, // anything else, drawn over the rest in stage units
  };
}

/* ---------- the course, and the robot on it */
const RUN_X0 = -600,
  RUN_X1 = 600,
  HOW_SPAN = 660, // how much of the course the window shows (Sense shows less, close up)
  START_X = lerp(RUN_X0, RUN_X1, 0.2 / HOPS), // where the robot stands, ready
  SPIKE_X = lerp(RUN_X0, RUN_X1, 2.5 / HOPS); // the first thing on every course sits here
// each step's course (Sense and Wire show the spike the robot is looking at), and which wires it uses
const HOW_COURSE = [
    ['spike'],
    ['spike'],
    ['spike'],
    ['spike', 'gap'],
    ['bar', 'spike', 'bug'],
    ['bar', 'spike', 'bug'],
  ],
  HOW_SHOW = [
    [0, 0, 0, 0],
    [1, 0, 0, 0],
    [1, 0, 0, 0],
    [1, 0, 1, 0],
    [1, 1, 1, 1],
    [1, 1, 1, 1],
  ];
// a test run of course with wire, worked out once: it is already standing (it only crouches and goes), and on a clean
// run it runs out past the last thing, brakes and stays put. crashT: when it hits, for one that crashes
function howRun(course, wire) {
  const key = course.join('+') + ':' + wire.join(','),
    old = how.runs[key];
  if (old) return old;
  const R = stageRun('how:' + key, course, wire);
  R.landPt = 0.5;
  R.holdT = 1.1;
  R.hL = 0.2;
  const keep = testRun;
  testRun = R;
  try {
    const P = plan(),
      bad = P.slots.find(q => !q.ok);
    R.base = R.holdT - segT(P.segs[0], R.hL);
    R.pass = !bad;
    if (R.pass) {
      R.passPt = R.base;
      R.passC = 0;
      R.stopT = R.base + endOf(P).c + 0.45;
    } else R.crashT = R.base + bad.tr;
  } finally {
    testRun = keep;
  }
  return (how.runs[key] = R);
}
// runs fn with R as the test run (so plan() and runnerPose() read it), and puts the real one back
function withRun(R, fn) {
  const keep = testRun;
  testRun = R;
  try {
    return fn(plan());
  } finally {
    testRun = keep;
  }
}
// the run's own time now: it stops where it crashed (dizzy) or where it braked
function howRunT(r) {
  const t = clock - r.t0,
    R = r.R;
  return R.pass ? Math.min(t, R.stopT + 1.2) : Math.min(t, R.crashT + 0.62);
}
// the things on a course for drawing: from a run's plan, at its lap time (or at rest, before any run)
function howThings(R, c) {
  return withRun(R, P => ({
    list: P.things.map(q => ({ q, x: lerp(RUN_X0, RUN_X1, (q.s + 0.5) / HOPS) })),
    slots: P.slots.map(q => ({ q, x: lerp(RUN_X0, RUN_X1, (q.xm + 0.5) / HOPS) })),
    c,
    rest: c === null,
  }));
}
// two poses mixed, k of the way from a to b
function mixPose(a, b, k) {
  const o = Object.assign({}, b);
  for (const f of ['x', 'hy', 'rot', 'sx', 'sy', 'crouch', 'tuck', 'happy', 'squint'])
    o[f] = lerp(a[f] || 0, b[f] || 0, k);
  o.sx = lerp(a.sx || 1, b.sx || 1, k);
  o.sy = lerp(a.sy || 1, b.sy || 1, k);
  o.feet = lerpPts(a.feet, b.feet, k);
  o.look = lerpPt(a.look || [0, 0], b.look || [0, 0], k);
  return o;
}
// standing at the start, alive. look: what it looks at
function howIdlePose(look) {
  const p = idlePose(clock, 0.4, RB, look);
  p.x = START_X;
  p.hy = p.lift || 0;
  // Sense: the lamp on its antenna lights blue as it sees the spike you tapped
  if (how.k === 0 && how.doneT >= 0 && play.tap) {
    const k = clock - play.tap.t0;
    p.lights = [sm(sat(k / 0.15)) * (1 - sm(sat((k - 1.2) / 0.5))), 0, 0, 0];
  }
  return p;
}
// the robot acting out how it went, over whatever pose it is in: a hop on the spot (it got it, and a bigger one for
// a job done), or a shake of its head (not that one)
function howReact(p) {
  const R = play.react;
  if (!R) return p;
  const u = clock - R.t0;
  if (R.k === 'no' && u > 0 && u < 0.7) {
    const d = 1 - u / 0.7;
    p.look = [Math.sin(u * 26) * 0.9 * d, 0.2];
    p.rot = (p.rot || 0) + Math.sin(u * 26) * 0.05 * d;
    p.crouch = (p.crouch || 0) + 0.18 * Math.sin(Math.PI * sat(u / 0.7));
    p.squint = 0.4 * d;
  } else if ((R.k === 'yes' || R.k === 'happy') && u > 0 && u < 1.1) {
    const big = R.k === 'happy' ? 1 : 0.6;
    if (u < 0.12) p.crouch = (p.crouch || 0) + 0.45 * sm(u / 0.12);
    else if (u < 0.5) {
      const v = (u - 0.12) / 0.38;
      p.hy = (p.hy || 0) + RB * 0.55 * big * jumpY(v);
      p.tuck = 0.4 * Math.sin(Math.PI * v);
      p.sy = (p.sy || 1) + 0.08 * Math.sin(Math.PI * v);
      p.feet = p.feet && p.feet.map(f => [f[0] * 0.6, f[1]]);
    } else {
      const Ld = landing(u - 0.5, big);
      if (Ld) {
        p.sy = (p.sy || 1) - 0.2 * Ld.sq;
        p.sx = (p.sx || 1) + 0.13 * Ld.sq;
        p.crouch = (p.crouch || 0) + 0.7 * Ld.cr;
      }
    }
    p.look = [0.3, -0.2];
  }
  return p;
}
// the robot falling back to the start after a run: one or two big hops, looking back where it is going
function howBackPose(B) {
  const u = clock - B.t0,
    n = B.n,
    k = Math.min(n - 1, Math.floor(u / B.d)),
    v = sat((u - k * B.d) / B.d),
    xa = lerp(B.x, START_X, k / n),
    xb = lerp(B.x, START_X, (k + 1) / n),
    y0 = k === 0 ? B.hy : 0,
    p = howIdlePose([-1, 0.1]);
  if (u >= n * B.d) {
    const Ld = landing(u - n * B.d, 0.8);
    if (Ld) {
      p.sy -= 0.2 * Ld.sq;
      p.sx += 0.13 * Ld.sq;
      p.crouch += 0.7 * Ld.cr;
    }
    return p;
  }
  const e = sm(v);
  return Object.assign(p, {
    x: lerp(xa, xb, e),
    hy: lerp(y0, 0, e) + B.H * jumpY(v),
    rot: -0.25 * Math.sin(Math.PI * v),
    tuck: 0.5 * Math.sin(Math.PI * v),
    crouch: v < 0.1 ? 0.4 * (1 - v / 0.1) : 0,
    sy: 1 + 0.06 * Math.sin(Math.PI * v),
    dizzy: false,
    flail: false,
  });
}
// where the robot is and how it stands right now, in course units
function howBot() {
  const B = play.back;
  if (B) return howBackPose(B);
  const r = play.run;
  if (!r) return howReact(howIdlePose(how.k === 0 ? [0.9, 0.15] : [0.6, 0.1]));
  const tr = howRunT(r),
    p = withRun(r.R, () => runnerPose(tr, RUN_X0, RUN_X1));
  // it was standing still a moment ago: the first moment of the run eases out of that
  const k = sm(sat((clock - r.t0 - r.from) / 0.18));
  return howReact(k < 1 ? mixPose(howIdlePose([0.6, 0.1]), p, k) : p);
}
// the course window's contents: the floor's marks, each step's things (the old step's fading out as the new one's
// come in), the marks under them, and the robot, once
function howCourse(G, Sa, Sb, fade) {
  for (let k = 0; k <= HOPS * 2; k++) {
    const x = lerp(RUN_X0, RUN_X1, k / (HOPS * 2));
    ctx.fillStyle = rgba(SP.white, k % 2 ? 0.1 : 0.22);
    ctx.fillRect(x - 1, 10, 2, k % 2 ? 8 : 14);
  }
  const drawSet = (S, a) => {
    if (!S || !S.things || a <= 0.01) return;
    const T = S.things;
    ctx.save();
    ctx.globalAlpha *= a;
    for (const o of T.list)
      drawThing(
        T.rest ? { type: o.q.type, tr: 1e9, tz: null, k: 0 } : o.q,
        o.x,
        0,
        1,
        T.rest ? clock : T.c,
        RUN_X0,
        RUN_X1
      );
    // how it went at each thing it has met: a check or a cross
    if (!T.rest)
      for (const o of T.slots) {
        const q = o.q;
        if (T.c < q.tr - 0.02) continue;
        const s = E.backOut(sat((T.c - q.tr + 0.02) / 0.35), 2.4);
        ctx.save();
        ctx.translate(o.x, 48);
        ctx.scale(s, s);
        resultMark(0, 0, 15, q.ok);
        ctx.restore();
      }
    ctx.restore();
  };
  drawSet(Sa, fade);
  drawSet(Sb, 1 - fade);
  const p = howBot(),
    q = Object.assign({}, p, {
      x: 0,
      lift: p.hy,
      legs: 1,
      look: follow('howBotLook', p.look || [0.6, 0.1], 26),
      blink: p.blink === undefined ? blinkAt(clock, 0.7) : p.blink,
      ant: sprung('howBotAnt', -0.3 - 1.25 * (p.duck || 0), p.hy || 0),
    });
  how.botW = G.toW(p.x, -(p.hy || 0) - RB * 0.6);
  drawBot(p.x, 0, RB, q);
  if (Sb && Sb.course) Sb.course(G, p.x, q);
}
// where the lamp on the robot's antenna is, in course units, for the robot at x in pose q (the lamp lights in the
// colour of the sensor that sees something; see botAntenna in 03-robot.js, which this follows)
function howLamp(x, q) {
  const S = RB,
    m = botMetrics(S, q),
    ant = q.ant || 0,
    bend = ant * 0.6,
    kx = -S * 0.15 + Math.sin(bend) * S * 0.19,
    ky = -m.bh / 2 + S * 0.04 - Math.cos(bend) * S * 0.19;
  return botPt(x, 0, S, q, kx + Math.sin(ant + 0.8) * S * 0.09, ky - Math.cos(ant + 0.8) * S * 0.09);
}
// the camera follows the robot, a little ahead of it, never past either end of the course
const howCam = x => ({ x: clamp(x + 150, RUN_X0 - 80 + HOW_SPAN / 2, RUN_X1 + 80 - HOW_SPAN / 2), span: HOW_SPAN });
// where the wires end, for the wiring in play (or for wiring w): in their pins, being held, or swinging back from
// where they were let go
function howEnds(L, w, live) {
  const t = clock;
  return [0, 1, 2, 3].map(i => {
    if (live && play.hold === i) return end(magnet([play.hx, play.hy], L), 0.4, 1.18);
    const j = w[i],
      N = live && play.nope && play.nope.i === i ? play.nope : null;
    // the wrong pin: in for a blink, then it springs back out
    if (N && clock - N.t0 < 0.2) return end(pinAt(L, N.j), 1);
    if (j >= 0) {
      const k = live ? clock - play.snapT[i] : 9,
        q = pinAt(L, j);
      return k < 0.6 ? end([q[0] - 6 * E.wobble(k, 9, 30), q[1]], 1) : pinEnd(L, j);
    }
    const k = live ? sat((clock - play.dropT[i]) / 0.6) : 1;
    return live && play.dropAt[i] && k < 1
      ? mixEnd(end(play.dropAt[i], 0.4, 1.1), looseEnd(L, i, t), E.backOut(k, 1.6))
      : looseEnd(L, i, t);
  });
}
// what the board does while the robot runs: the tag of the thing it is dealing with lights as it senses it, a bit
// runs down that wire into its pin (or off a loose end) as it acts, and the tag gets how it went
function howRunFx(S, r) {
  const R = r.R,
    tr = howRunT(r);
  withRun(R, P => {
    // the lap's own time (before the start it is less than 0, not the end of the lap before)
    const c = R.pass ? lapT(tr, P) : tr - R.base;
    let q = null;
    for (const z of P.slots) if (c >= z.tr - 1.1) q = z;
    S.things = howThings(R, c);
    if (!q || tr < R.holdT) return;
    const i = q.si,
      j = R.wire[i],
      u = c - (q.tr - 1.1);
    S.on[i] = 1;
    if (u < 0.6) S.ping[i] = u / 0.6;
    if (u > 0.3 && c < q.tr) {
      const v = sat((u - 0.3) / 0.6);
      if (j >= 0) {
        S.comet = { i, u: E.io4(v) };
        S.pills[i] = 1;
        S.hotPill = i;
        if (v > 0.9) {
          S.pins[j] = 1;
          S.pulse = 1;
          S.look = [-1, -0.3 + 0.2 * j];
        }
      } else {
        S.comet = { i, u: v, lost: true };
        S.bad[i] = 1;
      }
    }
    if (c >= q.tr) {
      S.mark[i] = (q.ok ? 1 : -1) * E.backOut(sat((c - q.tr) / 0.35), 2.4);
      if (!q.ok) S.bad[i] = 1;
      if (j >= 0) S.pins[j] = 1 - sat((c - q.tr) / 0.6);
    }
  });
}

/* ---------- 1 Sense: a spike rolls up to the robot; tap the spike's sensor and it lights up */
function howSense(L, V, leaving) {
  const S = howBlank(L, clock),
    t = clock - how.sT[0],
    tap = play.tap,
    ok = how.doneT >= 0 && how.k === 0,
    u = sat((t - 0.35) / 0.8),
    x = SPIKE_X + 380 * (1 - E.backOut(u, 1.1));
  S.things = { list: [{ q: { type: 'spike' }, x }], slots: [], rest: true };
  S.cam = { x: lerp(START_X, SPIKE_X, 0.5) + 10, span: V.port ? 330 : 370 };
  // the spike's sensor, lit once you tapped it; the wrong tag shakes its head
  const k = ok && tap ? clock - tap.t0 : -1;
  if (ok && !leaving) {
    S.on[0] = lerp(0.42, 1, sm(sat((k - 0.3) / 0.15)));
    S.ping[0] = k > 0.3 && k < 1.1 ? (k - 0.3) / 0.8 : -1;
  } else if (ok) S.on[0] = 1;
  if (tap && !tap.ok && clock - tap.t0 < 0.45) S.shake[tap.i] = 1 - (clock - tap.t0) / 0.45;
  // the lamp on its antenna lights blue, and a bit carries the news along to the tag
  S.course = (G, bx, q) => {
    const l = howLamp(bx, q);
    S.lightW = G.toW(l[0], l[1]);
    how.spikeW = G.toW(x, -20);
  };
  if (ok && k >= 0 && k < 1.4 && !leaving)
    S.over = () => {
      if (!S.lightW) return;
      const T = tagAt(L, 0),
        a = S.lightW,
        P = [a, [a[0] - 40, a[1] - 60], [T.x1 + 110, T.y], [T.x1 + 2, T.y]],
        v = sat(k / 0.32),
        fade = 1 - sm(sat((k - 0.9) / 0.4));
      // (in white: the sensor's own blue would vanish against the sky)
      ctx.globalAlpha = fade * 0.9;
      ctx.setLineDash([2, 8]);
      drawCable(P, SP.white, 0, v, 0, 4);
      ctx.setLineDash([]);
      ctx.globalAlpha = fade * (1 - sat(k / 0.5));
      ring(a[0], a[1], 6 + 22 * E.o4(sat(k / 0.5)), 3, SP.white);
      ctx.globalAlpha = fade;
      if (v > 0 && v < 1) bitRun(P, v, 10, 4, SP.white, true);
      ctx.globalAlpha = 1;
    };
  return S;
}

/* ---------- 2 Wire: drag the spike's plug onto Hop */
function howWire(L, V, leaving) {
  const S = howBlank(L, clock);
  S.show = HOW_SHOW[1].slice();
  S.things = { list: [{ q: { type: 'spike' }, x: SPIKE_X }], slots: [], rest: true };
  S.cam = howCam(START_X);
  if (leaving) {
    S.ends = howEnds(L, how.prevWire, false);
    return S;
  }
  S.ends = howEnds(L, play.wire, true);
  const k = clock - play.snapT[0];
  if (play.wire[0] >= 0) {
    S.pills[0] = k < 2.2 ? 1 : 0;
    if (k < 0.5) {
      S.ping[0] = k / 0.5;
      S.pulse = 1 - k / 0.5;
      S.look = [-1, -0.3];
      S.comet = { i: 0, u: k / 0.5 };
    }
    S.pins[play.wire[0]] = 1 - sm(sat((k - 0.3) / 0.6));
    if (how.doneT >= 0) {
      S.happy = clock - how.doneT < 1.3 ? 1 : 0;
      S.party = clock - how.doneT - 0.1;
    }
  }
  if (play.nope && clock - play.nope.t0 < 0.9) S.worry = 1;
  return S;
}

/* ---------- 3 Run: press Run, and it clears the spike */
function howRunStep(L, V, leaving) {
  const S = howBlank(L, clock);
  S.show = HOW_SHOW[2].slice();
  S.ends = leaving ? howEnds(L, how.prevWire, false) : howEnds(L, play.wire, true);
  howRunScene(S, leaving);
  return S;
}
// what Run, Fix and Go share: the run if there is one, else the course at rest; the camera on the robot
function howRunScene(S, leaving) {
  const k = leaving ? how.from : how.k,
    r = play.run && play.run.k === k ? play.run : null;
  if (r) howRunFx(S, r);
  else S.things = howThings(howRun(HOW_COURSE[k], leaving ? how.prevWire : play.wire), null);
  S.cam = howCam(howBot().x);
  if (how.doneT >= 0 && !leaving) S.happy = 1;
}

/* ---------- 4 Fix: it runs and falls in a gap; find the wire that did it and fix it, then Run */
function howFix(L, V, leaving) {
  const S = howBlank(L, clock);
  S.show = HOW_SHOW[3].slice();
  S.ends = leaving ? howEnds(L, how.prevWire, false) : howEnds(L, play.wire, true);
  howRunScene(S, leaving);
  return S;
}

/* ---------- 5 Ask: Go's course, still to wire. The hint's tab asks; its eye shows where Bar goes */
function howAsk(L, V, leaving) {
  const S = howBlank(L, clock);
  S.show = HOW_SHOW[HOW_ASK].slice();
  S.ends = leaving ? howEnds(L, how.prevWire, false) : howEnds(L, play.wire, true);
  howRunScene(S, leaving);
  if (how.doneT >= 0 && !leaving) S.happy = 0;
  return S;
}

/* ---------- 6 Go: a little course of its own: plug in Bar and Bug, and Run */
function howGo5(L, V, leaving) {
  const S = howBlank(L, clock);
  S.show = HOW_SHOW[HOW_GO].slice();
  S.ends = howEnds(L, play.wire, true);
  howRunScene(S, leaving);
  // all through: the chip is pleased, and confetti flies out of it
  if (how.doneT >= 0) S.party = clock - how.doneT - 0.2;
  return S;
}

// each step's scene, in order: scene(L, V, leaving) gives what the stage shows now, in layout L and view V (leaving:
// it is the step the stage is moving away from)
const HOW_SCENES = [howSense, howWire, howRunStep, howFix, howAsk, howGo5];
