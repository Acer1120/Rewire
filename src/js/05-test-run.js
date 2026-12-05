'use strict';

/* ============================================================ the test run
   What happens when you press Run test: the course is planned out, the runner's pose is worked out for every moment,
   each thing is judged as the robot meets it, and a clean run is scored and saved. Training mode lives here too. */
/* the test run: one snapshot of a level and its wiring, so the test page keeps showing the run it is doing while the game
   moves on. newTestRun starts one from the level as it is now; count: it is a real test (Run test), so it counts
   toward the level's tests and stars. Gives back the run. A test run goes once (once): the robot runs the course one
   time and stops at the end, and only goes round again when you ask (runAgain) or while it is learning */
let testRun = null;
function newTestRun(count) {
  testRun = {
    L: game.cur,
    wire: game.wire.slice(),
    combo: game.combo ? game.combo.slice() : null,
    seen: [false, false, false],
    verdict: null,
    vT: -9,
    lastC: null,
    n: (game.tests[game.cur] || 0) + (count ? 1 : 0),
    base: pt,
    once: true,
  };
  if (count) {
    game.tests[game.cur] = testRun.n;
    game.testsAll = (game.testsAll || 0) + 1;
    save();
  }
  if (game.trainNext) {
    game.trainNext = false;
    startTraining(testRun);
  }
  return testRun;
}
// where in its lap the runner is at page time t. A training run restarts its lap clock each time it rewires itself
const lapC = (t, P) => {
  const b = testRun ? testRun.base || 0 : 0;
  return (((t - b) % P.T) + P.T) % P.T;
};
// the run's own clock at page time t. The Test page's run goes once: its clock starts from wherever the robot stands
// when it sets off (holdT) and runs straight on past the end of the course, where the robot stops. A stage run (the
// Lab, How to play) goes round and round, unless it has passed (passPt), when it runs out past the end the same way
const lapT = (t, P) => {
  const R = testRun;
  if (R && R.once) return R.holdT === undefined ? t - R.base : ((((R.holdT - R.base) % P.T) + P.T) % P.T) + t - R.holdT;
  return R && R.passPt !== undefined ? R.passC + (t - R.passPt) : lapC(t, P);
};
// a stretch of plain running in a lap plan: not a move, not a scramble
const plainSeg = q => q.kind === 'arc' && !q.mv && q.y0 === undefined && q.H <= 30;
// where a run ends: the first stretch of plain running past the last thing and past every move, crash and scramble
// (so a clean run stops right after its last move, and a crash scrambles on to the end first). h the hop it brakes
// from, k the segment, c the lap time
function endOf(P) {
  if (P.end) return P.end;
  let hE = P.things[P.things.length - 1].x + 0.5;
  for (const q of P.segs) if (!plainSeg(q)) hE = Math.max(hE, q.h1);
  let k = P.segs.findIndex(q => plainSeg(q) && q.h0 >= hE - 1e-6);
  if (k < 0) k = P.segs.length - 1;
  return (P.end = { h: P.segs[k].h0, k, c: P.segs[k].t0 });
}
// how long the robot takes to brake to a stop at the end of a run
const STOP_T = 0.42;
// when a run is over, in lap time: the robot has stopped at the end and stood a beat, and the course camera
// (08-page-test.js) has eased back out to the whole course. The result lands then, not before
function overC(P) {
  if (P.over === undefined)
    P.over = Math.max(endOf(P).c + STOP_T + 0.35, Math.max(...P.slots.map(q => q.tr)) + 0.2 + CAM_OUT);
  return P.over;
}
// where a run starts: a plain stride near the start of the course, on screen, with only plain running before it, so it
// never starts partway over something. The dash and the way back stop there. Gives back the hop
function startSpot(P) {
  const hw = W / K / 2,
    x0 = testGeo().x0;
  for (const hL of [1, 1.5, 0.5, 2]) {
    if (lerp(x0, -x0, hL / HOPS) < -hw + 40) continue;
    const i = P.segs.findIndex(q => plainSeg(q) && hL >= q.h0 - 1e-9 && hL < q.h1 - 1e-9);
    if (i < 0) continue;
    const q = P.segs[i],
      nx = P.segs[i + 1];
    if (nx && nx.kind === 'arc' && nx.mv && q.h1 - hL < 0.5) continue;
    if (q.low || !P.segs.slice(0, i).every(plainSeg)) continue;
    return hL;
  }
  return 1;
}
// a fresh go at run R on plan P: the robot stands on hop hL from page time landPt and sets off at holdT. Everything the
// last go found out is forgotten (it is a replay of the same test, so it does not count as another one)
function newPass(R, P, hL, landPt, holdT) {
  const q = P.segs.find(z => plainSeg(z) && hL >= z.h0 - 1e-9 && hL < z.h1 - 1e-9);
  Object.assign(R, {
    hL,
    landPt,
    holdT,
    base: holdT - (q ? segT(q, hL) : 0),
    seen: [false, false, false],
    seenT: [],
    verdict: null,
    vT: -9,
    lastC: null,
    passPt: undefined,
    passC: undefined,
    camT0: undefined,
    camPt: undefined,
  });
}
// the result on the page eases away rather than vanishing: what it was, and when it went
function unVerdict(R) {
  if (R.verdict) R.was = { verdict: R.verdict, stars: R.stars || 1, t0: clock };
}
// the robot's pose and the things' state at page time t, kept for the way back (they come from the plan the run had)
function snapRun(R, t) {
  const G = testGeo(),
    P = plan(),
    c = lapT(t, P);
  return { from: runnerPose(t, G.x0, -G.x0), fx: P.things.map((q, i) => thingFx(R, P, q, i, t, c)) };
}

/* ---- Run again: the robot rewinds to the start as its own wire, so a run can go again without a cut.
   It powers down where it stopped: its eye shuts, its antenna goes in, its legs fold and its body rounds into a reel
   of wire. A plug pops out of the reel and zips back along the floor to the start, pulling the wire after it, and the
   reel spins as it pays out and shrinks to nothing. The wire rides over the spikes and bugs and under the bar, and
   each thing springs back up as new once the end of the wire has gone by. At the start the wire winds itself back
   up into a reel, the reel squares up into the robot, it hops up onto its feet, its antenna springs out, its eye
   opens, and it goes.
   One number drives the wire (wireAt): how far it has moved, s, from 0 to the way back plus its own length. Times are
   page time, so it keeps pace with the speed setting. Sizes are robot sizes (RB). */
const REWIND = {
  go: 0.1, // when the plug sets off (it powers down from the click)
  run: 0.72, // the wire's trip, from the plug setting off to the last of it wound up
  on: 0.36, // from the reel squaring up to setting off: it springs up, opens its eye, gets set and goes
  len: 4.6, // how long the wire is
  wd: 0.18, // how thick it is
  spin: 0.55, // how fast a reel turns for the wire it pays out or takes in
  wait: 0.5, // (back from Settings) standing on its spot before it goes
};
// how far along its trip the wire is, 0 to 1, at time fraction f: it sets off gently as the robot powers down, and
// winds home quicker than it left, so the reel snaps shut
const wireE = f => sm(1 - Math.pow(1 - f, 0.7));
// the wire on run R's way back at page time t (all in hops): how far it has moved (s), where the plug's middle is (xP),
// where its end is (xT), and how much is wound on the reel at the end (cE) and at the start (cS)
function wireAt(B, t) {
  const s = B.S * wireE(seg(t - B.t0, REWIND.go, REWIND.go + REWIND.run)),
    D = B.h0 - B.h1,
    L = B.L;
  return {
    s,
    xP: B.h0 - Math.min(s, D),
    xT: B.h0 - clamp(s - L, 0, D),
    cE: L - Math.min(s, L),
    cS: clamp(s - D, 0, L),
  };
}
// page time at which the wire has moved s (hops)
function wireT(B, s) {
  const g = sat(s / B.S);
  let lo = 0,
    hi = 1;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    if (wireE(m) < g) lo = m;
    else hi = m;
  }
  return B.t0 + REWIND.go + REWIND.run * lo;
}
// starts run R's way back at page time t0 from snapshot s (snapRun, taken before anything about the run changed): the
// robot goes from where it is to the start spot of the plan it has now, and the next go starts once it is there
function startBack(R, t0, s) {
  const P = plan(),
    hop = (-2 * testGeo().x0) / HOPS,
    h0 = s.from.hh,
    h1 = startSpot(P),
    // (the wire is never longer than most of the way back, so the two reels are never out at once)
    L = Math.max(0.05, Math.min((RB * REWIND.len) / hop, 0.6 * (h0 - h1))),
    B = { t0, h0, h1, L, S: h0 - h1 + L, hop, from: s.from, fx: s.fx, ci: 0 },
    tOn = REWIND.go + REWIND.run - 0.05, // the reel squares up as the last of the wire winds in
    dur = tOn + REWIND.on;
  // the moment the end of the wire goes by each thing, which springs back up as new behind it
  B.passT = P.things.map(q => wireT(B, L + clamp(h0 - q.x, 0, h0 - h1)));
  // a ratchet as each reel turns a quarter
  const turns = [];
  for (let k = 1; k < 9; k++) {
    const d = (k * Math.PI) / 2 / ((REWIND.spin * hop) / (RB * 0.5));
    if (d < L) turns.push(wireT(B, d) - t0, wireT(B, B.S - d) - t0);
  }
  B.cues = [
    [0, 'lid', { v: 0.45 }],
    [REWIND.go + 0.06, 'click', { v: 0.45 }],
    [REWIND.go + 0.12, 'slide', { d: REWIND.run - 0.25, v: 0.3 }],
    ...turns.map(u => [u, 'ratchet', { p: 0.8, v: 0.3 }]),
    ...B.passT.map((tp, i) => [tp - t0, 'pop', { p: 1 + 0.12 * i, v: 0.3 }]),
    [tOn + 0.02, 'clack', { v: 0.35 }],
    [tOn + 0.12, 'boing', { p: 1.2, v: 0.35 }],
  ].sort((a, b) => a[0] - b[0]);
  Object.assign(B, { tOn, dur, t1: t0 + dur });
  unVerdict(R);
  // it is back on its spot when it sets off: the hold is the end of the way back, with no landing of its own. The
  // camera starts to come in on its spot as the plug sets off, so it follows the wire home at its usual slow pace
  newPass(R, P, h1, t0 + dur, t0 + dur);
  R.camPt = t0 + REWIND.go;
  R.back = B;
}
// the way back's sounds, each played once as page time reaches it (once a frame, from trackTest)
function backCues(B) {
  for (; B.ci < B.cues.length && pt >= B.t0 + B.cues[B.ci][0]; B.ci++) {
    const [u, name, o] = B.cues[B.ci];
    if (pt < B.t0 + u + 0.15) sfx(name, o); // (one missed while the page was away stays quiet)
  }
}
// how high the wire rides over the course at course x, as it slides over each thing (not the bar: it goes under it)
const WIRE_OVER = { spike: [42, 40], bug: [30, 36] };
function wireRide(P, x, x0, x1) {
  let h = 0;
  for (const q of P.things) {
    const o = WIRE_OVER[q.type];
    if (!o) continue;
    const d = Math.abs(x - lerp(x0, x1, q.x / HOPS));
    if (d < o[1]) h = Math.max(h, (o[0] * (1 + Math.cos((Math.PI * d) / o[1]))) / 2);
  }
  return h;
}
// the wire on run R's way back at page time t, on a course drawn from x0 to x1, for the Test page to draw: its middle
// line (pts: [x, height over the floor]), how thick it is (wd), and the plug at its head ([nose x, height, angle, size
// 0 to 1]).
// Null when there is nothing to draw
function rewindWire(R, t, x0, x1) {
  const B = R && R.back;
  if (!B || t < B.t0 || t >= B.t1) return null;
  const w = wireAt(B, t),
    X = h => lerp(x0, x1, h / HOPS),
    wd = Math.max(RB * REWIND.wd, 4.6 / K), // (never under about 5 pixels, so it reads on a phone)
    PL = wd * 3.3, // the plug, nose to boot
    y = wd * 0.9, // the plug's middle, and the wire's: a hair off the floor, so it reads on the black
    xP = X(w.xP),
    // the plug grows out of the middle of the reel at the end, and is wound into the one at the start first
    ps = sm(sat(w.s / (0.3 * B.L))) * (1 - sm(sat(w.cS / (0.45 * B.L)))),
    a = w.cS > 0 ? X(B.h1) : xP + (PL * ps) / 2,
    b = X(w.xT);
  if (ps <= 0.01 && b - a < 1) return null;
  const P = plan(),
    pts = [];
  if (b > a) {
    const n = Math.max(2, Math.ceil((b - a) / 5));
    for (let k = 0; k <= n; k++) {
      const x = lerp(a, b, k / n);
      pts.push([x, y + wireRide(P, x, x0, x1)]);
    }
  }
  // the plug rides over things too, nose first, tipping with the wire
  const xN = xP - (PL * ps) / 2,
    hN = wireRide(P, xN, x0, x1),
    hB = wireRide(P, xN + PL * ps, x0, x1);
  return { pts, wd, plug: [xN, y + hN, Math.atan2(hB - hN, -PL * ps || -1), ps] };
}
// Run again: the run that is over goes back to its start and goes again. Gives back whether it did
function runAgain() {
  const R = testRun;
  if (!R || !R.once || R.train || !R.verdict || (R.back && pt < R.back.t1)) return false;
  startBack(R, pt, snapRun(R, pt));
  return true;
}
// back to the start of the run from wherever it was, at once, with nothing carried over (coming back from Settings):
// the robot stands on its start spot as if it had been there a while, and sets off a beat after the page is back
function runFromStart(R) {
  if (!R || !R.once) return;
  const P = plan();
  if (R.train) {
    // a learning run starts its lap again; one that had finished has another go at its last lap
    if (R.verdict === 'pass' && R.hist.length) R.hist.pop();
    R.partial = false;
  }
  R.back = null;
  R.was = null;
  newPass(R, P, startSpot(P), pt - 1, pt + REWIND.wait + 0.35);
}

/* training: the robot rewires itself by trial and error. Every lap it runs the course; each rule that crashed is swapped for a
   move it has not tried for that thing yet, and each rule that got through is kept. It stops after a clean lap. On a level
   with a combo, a pair that crashed while calling the combo gets a new move in the step that crashed instead. */
function startTraining(R) {
  game.trained = true;
  Object.assign(R, {
    train: true,
    hist: [],
    lap: 0,
    partial: true,
    tried: [[], [], [], []],
    ctried: [[], []],
    keep: [false, false, false, false],
    changed: [],
    cchanged: [],
    lastC: null,
  });
  // a run that goes once carries on to the end of the course and comes back from there (trackTest)
  if (R.once) {
    unVerdict(R);
    R.verdict = null;
  } else {
    R.verdict = null;
    R.base = pt - lapC(pt, plan());
  }
}
// a training lap is over: keep the wires that got through, move each one that crashed to a pin it has not tried for
// that sensor (and give a combo step that crashed a new move), and give up after fourteen laps
function lapEnd(R, P) {
  if (!R.once) R.base += P.T;
  const L = LEVELS[R.L],
    seen = P.slots.filter(q => R.seen[q.k]),
    miss = seen.filter(q => !q.ok);
  if (!R.partial || seen.length === P.slots.length) R.hist.push(miss.length);
  R.partial = false;
  R.lap = (R.lap || 0) + 1;
  seen
    .filter(q => q.ok)
    .forEach(q => {
      R.keep[q.si] = true;
    });
  R.changed = [];
  R.cchanged = [];
  // a pair that crashed on a step of the combo it called: that step gets a move it has not tried there yet
  const steps = new Set();
  miss.forEach(q => {
    const z = q.bad;
    // a move that carried it onto the next thing is to blame, not the step meant for that thing
    if (q.pair && q.combo && z && (!z.by || z.by.q === q)) steps.add(Math.max(0, z.by ? z.by.step : z.step));
  });
  if (R.combo)
    steps.forEach(k => {
      const c = R.combo.slice(),
        cur = c[k];
      if (!R.ctried[k].includes(cur)) R.ctried[k].push(cur);
      let cand = [0, 1, 2, 3].filter(m => m !== cur && !R.ctried[k].includes(m) && !moveDead(m, R.L));
      if (!cand.length) {
        R.ctried[k] = [cur];
        cand = [0, 1, 2, 3].filter(m => m !== cur && !moveDead(m, R.L));
      }
      c[k] = cand[Math.floor(Math.random() * cand.length)];
      R.combo = c;
      R.cchanged.push(k);
    });
  const w = R.wire.slice(),
    dead = L.dead || [],
    pins = L.combo ? [0, 1, 2, 3, COMBO] : [0, 1, 2, 3],
    bad = [...new Set(miss.filter(q => !(q.pair && q.combo)).map(q => q.si))].sort(() => Math.random() - 0.5);
  // what crashed goes on the tried list first, so a wire that gets bumped onto a new pin by a swap is not blamed for it
  bad.forEach(si => {
    if (w[si] >= 0 && !R.tried[si].includes(w[si])) R.tried[si].push(w[si]);
    R.keep[si] = false;
  });
  const heldByKept = (j, si) => !L.share && w.some((v, k) => v === j && k !== si && R.keep[k]);
  for (const si of bad) {
    const cur = w[si];
    if (R.changed.includes(si) && cur >= 0 && !R.tried[si].includes(cur)) continue; // already moved onto something new
    let cand = pins.filter(j => !dead.includes(j) && j !== cur && !R.tried[si].includes(j) && !heldByKept(j, si));
    if (!cand.length) {
      R.tried[si] = cur >= 0 ? [cur] : [];
      cand = pins.filter(j => !dead.includes(j) && j !== cur && !heldByKept(j, si));
    }
    if (!cand.length) continue;
    const j = cand[Math.floor(Math.random() * cand.length)];
    if (!L.share) {
      const k = w.indexOf(j);
      if (k >= 0 && k !== si) {
        w[k] = cur;
        R.keep[k] = false;
        if (!R.changed.includes(k)) R.changed.push(k);
      }
    }
    w[si] = j;
    if (!R.changed.includes(si)) R.changed.push(si);
  }
  R.wire = w;
  R.seen = [false, false, false];
  R.lastC = null;
  R.lapT = clock;
  if (R.lap >= 14 && !R.verdict) {
    R.verdict = 'fail';
    R.vT = clock;
  }
}
// the test run, starting one (not counted) if there is none yet
const TR_ = () => testRun || newTestRun(false);
// the course: three things, at the middle of hops 2, 7 and 11 of the fourteen hops in a lap. A course with a pair in it
// packs them a little closer, so the pair's second thing, and the moves after it, still fit in the lap
const SLOTS = [2, 7, 11],
  SLOTS_PAIR = [2, 6.5, 10.5],
  HOPS = 14,
  HT = 0.5,
  STRIDE = 0.5, // two steps take half a hop: short legs, quick feet
  CRASH = 0.6,
  KNOCK = 0.32; // hops a crash throws it back
// every jump falls under the same gravity, so a hop and a leap feel like the same robot in the same world.
// A hop clears a spike in one beat; a leap goes higher, so it is in the air longer, and covers more ground,
// so the robot sprints into it and slows down again after it lands.
const HOP_H = 76,
  LEAP_H = 138,
  LEAP_SPAN = 2.2, // hops of ground a leap covers, centred on the thing it clears
  AIR = 0.88, // the part of a jump segment spent in the air (the rest is the push-off)
  GRAV = (8 * HOP_H) / (AIR * HT) ** 2,
  LEAP_D = Math.sqrt((8 * LEAP_H) / GRAV) / AIR,
  LEAP_V = (LEAP_SPAN * HT) / LEAP_D; // speed in the air, times running speed
// a segment's speed changes evenly from va to vb (times running speed). Hops covered after time fraction f, and back
const segH = (sg, f) => {
    const va = sg.va || 1,
      vb = sg.vb || va;
    return sg.h0 + ((sg.h1 - sg.h0) * (va * f + ((vb - va) * f * f) / 2)) / ((va + vb) / 2);
  },
  segT = (sg, h) => {
    const va = sg.va || 1,
      vb = sg.vb || va,
      y = sg.h1 > sg.h0 ? ((h - sg.h0) / (sg.h1 - sg.h0)) * ((va + vb) / 2) : 0,
      a = (vb - va) / 2,
      f = Math.abs(a) < 1e-6 ? y / va : (-va + Math.sqrt(Math.max(0, va * va + 4 * a * y))) / (2 * a);
    return sg.t0 + (sg.t1 - sg.t0) * sat(f);
  },
  segV = (sg, f) => lerp(sg.va || 1, sg.vb || sg.va || 1, f);
// a jump: a short push-off on the ground, then the arc. w is how far through the arc it is. A hop leans in, then back to land feet
// first; a leap is a front flip, slow to start, fastest with the knees in, slow to finish
const jumpW = u => sat((u - 0.06) / 0.88),
  jumpRot = (mv, w) => (mv === 'leap' ? TAU * E.io(sat((w - 0.08) / 0.8)) : 0.24 - 0.38 * sm(w));
// how high the feet are a hops into a jump of height H over span hops (0 on the ground at either end)
const jumpAt = (H, span, a) => {
  const u = a / span;
  return u <= 0.06 || u >= 0.94 ? 0 : H * jumpY(jumpW(u));
};
let planC = { key: '', p: null };
/* plan: the whole lap, worked out once per level and wiring. Each entry on the course is a slot, judged as one thing:
   a single thing, or a pair. Each slot has parts: the thing its sensor sees, the thing behind it in a pair, or (for a
   combo on a single thing) its second move on open floor. A combo does its first move for the first part and its
   second move straight after, never before the first is done. Every part is judged by what really happens: a move
   that starts late, or that carries the robot onto the next thing, crashes there. */
function plan() {
  const R = TR_(),
    key = R.L + '|' + R.wire.join(',') + '|' + (R.combo || '') + '|' + PORT;
  if (planC.key === key) return planC.p;
  const L = R.lv || LEVELS[R.L],
    hopW = (-2 * testGeo().x0) / HOPS,
    HALF = { spike: 16, bar: 42, bug: 16 },
    reach = (RB * 0.5 + HALF.bug) / hopW, // how near the robot gets to a bug before it jumps
    SL = L.course.some(e => e.includes('+')) ? SLOTS_PAIR : SLOTS,
    deadM = m => !R.lv && moveDead(m, R.L),
    mvOf = m => (m === null || m === undefined || deadM(m) ? null : MOVES[m]);
  // a pair is laid out for the moves it calls for: the second thing sits where its move starts, right as the first
  // move ends, and never so close that the two things touch
  const TAIL = { hop: 0.5, duck: 0.5, leap: LEAP_SPAN / 2, zap: 0.5 },
    LEAD = { hop: 0.5, duck: 0.5, leap: LEAP_SPAN / 2, zap: reach + 0.38 },
    WIDE = { spike: 18, bar: 42, bug: 22, gap: 0.65 * hopW },
    gapOf = (a, b) => Math.max(TAIL[MAIN[a]] + LEAD[MAIN[b]], (WIDE[a] + WIDE[b] + 26) / hopW);
  // a stretch of plain running (not a move, not a scramble)
  const plain = sg => sg.kind === 'arc' && !sg.mv && sg.y0 === undefined && sg.H <= 30;
  const parts = [];
  const slots = L.course.map((entry, k) => {
    const [ta, tb] = partsOf(entry),
      s = SL[k],
      si = SENS.indexOf(ta),
      w = R.wire[si],
      isC = w === COMBO,
      cmb = R.combo || [0, 0],
      steps = w < 0 ? [null] : isC ? cmb.map(mvOf) : [mvOf(R.lv ? w : pinMove(w, R.L))],
      q = {
        k,
        s,
        type: ta,
        si,
        w,
        pair: tb || null,
        combo: isC,
        steps,
        burnt: isC ? cmb.map(deadM) : [false],
        comboSteps: isC ? cmb.slice() : null,
        L: R.L,
        lv: !!R.lv,
        mv: isC ? 'combo' : steps[0],
        parts: [],
      };
    q.parts.push({ q, type: ta, x: s + 0.5, mv: steps[0], step: isC ? 0 : -1 });
    if (tb) q.parts.push({ q, type: tb, x: s + 0.5 + gapOf(ta, tb), mv: isC ? steps[1] : null, step: isC ? 1 : -1 });
    else if (isC) q.parts.push({ q, type: null, ghost: true, mv: steps[1], step: 1 });
    q.parts.forEach(p => {
      if (p.x !== undefined) p.s = p.x - 0.5;
      parts.push(p);
    });
    q.xe = tb ? q.parts[1].x : q.parts[0].x; // its last thing
    q.xm = (q.parts[0].x + q.xe) / 2; // where its mark goes, under the floor
    return q;
  });
  const things = parts.filter(p => p.type);
  // the lap as a list of segments in hops (h) and page time (t): skips, the moves, a crash and a scramble back up
  const segs = [];
  let h = 0,
    t = 0;
  const add = (kind, h1, o) => {
    const va = (o && o.va) || 1,
      vb = (o && o.vb) || va,
      d = o && o.d !== undefined ? o.d : ((h1 - h) * HT * 2) / (va + vb);
    segs.push(Object.assign({ kind, h0: h, h1, t0: t, t1: t + d }, o || {}));
    h = h1;
    t += d;
  };
  // running speed at h: it speeds up over the last stretch before a leap and eases back to normal after landing
  let boost = null,
    carry = null;
  const speedAt = hh => {
    let v = 1;
    if (boost) v = Math.max(v, lerp(1, boost.v, sm(sat((hh - boost.from) / (boost.to - boost.from)))));
    if (carry) v = Math.max(v, lerp(carry.v, 1, sm(sat((hh - carry.from) / 1.3))));
    return v;
  };
  const skipTo = e => {
    while (h < e - 1e-9) {
      const h1 = Math.min(h + 1, e);
      add('arc', h1, { ha: h, hb: h + 1, H: 30, spin: Math.PI / 2, va: speedAt(h), vb: speedAt(h1) });
    }
  };
  // a leap straight out of the move before it has no run-up: the robot speeds up through that move instead
  const rampLast = v => {
    const sg = segs[segs.length - 1];
    if (!sg || sg.kind === 'crash' || sg.mv === 'leap') return;
    sg.vb = v;
    const d = ((sg.h1 - sg.h0) * HT * 2) / ((sg.va || 1) + v);
    t += d - (sg.t1 - sg.t0);
    sg.t1 = sg.t0 + d;
  };
  // how far into a jump (0..1) it is when its feet are y above the floor on the way up
  const upAt = (H, y) => {
    let lo = 0.06,
      hi = 0.5;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (H * jumpY(jumpW(m)) < y) lo = m;
      else hi = m;
    }
    return lo;
  };
  // does a jump from ha clear a spike at x? Its feet, a little either side of the body, have to stay over the spike's slopes
  const clearsSpike = (H, span, ha, x) => {
    const hw = 18 / hopW,
      fw = (RB * 0.25) / hopW;
    for (let k = 0; k <= 10; k++) {
      const dx = lerp(-hw - fw, hw + fw, k / 10),
        tall = 38 * sat(1 - Math.max(0, Math.abs(dx) - fw) / hw);
      if (jumpAt(H, span, x + dx - ha) < tall - 2) return false;
    }
    return true;
  };
  // where a robot coming down from a move would run into a thing: a bar or spike it lands under or on, the near
  // edge of a hole, or a bug, which jumps at anything that comes near
  const zoneOf = n => n.x - (n.type === 'gap' ? 0.65 : n.type === 'bug' ? reach : 0.45);
  const nextThing = p => (p.ghost ? things.find(n => n.q.k > p.q.k) : things[things.indexOf(p) + 1]);
  // a crash at thing p: the move (kind, o) runs up to cp, the robot hits, and it scrambles on past it (and past the
  // rest of its pair, which the crash cut short)
  const crashAt = (p, kind, o, cp) => {
    const q = p.q;
    if (cp > h + 1e-9)
      add(kind, cp, o.mv === 'leap' ? Object.assign({}, o, { d: (LEAP_D * (cp - o.ha)) / (o.hb - o.ha) }) : o);
    const u = kind === 'arc' ? (cp - o.ha) / (o.hb - o.ha) : 0,
      w = jumpW(u),
      y0 = kind === 'arc' && o.mv ? o.H * jumpY(w) : 0;
    p.ok = false;
    p.tr = t;
    // a bug jumps up at the robot to meet it wherever it is, so a high leap gets caught as surely as a hop
    if (p.type === 'bug') p.jh = Math.max(78, y0 + 2);
    add('crash', cp, {
      d: CRASH,
      y0,
      pit: p.type === 'gap',
      spin0: kind === 'arc' && o.mv ? jumpRot(o.mv, w) : 0,
      duck: kind === 'duck',
    });
    // the crash cuts the combo short: whatever was still to come in this slot does not happen
    q.parts.slice(q.parts.indexOf(p) + 1).forEach(z => (z.skip = true));
    const rest = q.parts.filter(z => z.type && z.x > p.x),
      last = rest[rest.length - 1],
      endH = (last || p).x + 1.5;
    // up again and on: out of a hole, over a spike or a bug, or scuttling low under a bar it just hit
    const upOf = (type, a, b, o2) =>
      Object.assign(
        {
          ha: a,
          hb: b,
          H: type === 'gap' ? 70 : type === 'bar' ? 0 : 44,
          spin: Math.PI / 2,
          low: type === 'bar',
        },
        o2
      );
    if (!rest.length) return add('arc', endH, upOf(p.type, cp, endH, { y0: p.type === 'gap' ? -40 : 0 }));
    // the rest of the pair: off the first thing, then on over the second, easing from one scramble into the next
    const mid = Math.max(cp + 0.35, (p.x + rest[0].x) / 2);
    add('arc', mid, upOf(p.type, cp, mid, { y0: p.type === 'gap' ? -40 : 0 }));
    const ty = rest[0].type;
    add('arc', endH, upOf(ty, mid, endH, ty === 'gap' ? { H: 60, y0: 0, cut: 0.14 } : { y0: 0, cut: 0.14 }));
    rest.forEach(z => {
      z.skip = true;
      z.tr = segT(segs[segs.length - 1], z.x);
    });
  };
  for (const p of parts) {
    if (p.skip || p.done) continue;
    const mv = p.mv,
      leap = mv === 'leap',
      jump = leap || mv === 'hop',
      duck = mv === 'duck',
      span = leap ? LEAP_SPAN : 1,
      x = p.ghost ? h + span / 2 : p.x;
    // where the move would start if the robot were free, and where it can start
    const ns = p.ghost ? h : leap ? x - span / 2 : x - 0.5,
      start0 = Math.max(ns, h);
    let start = start0;
    if (mv === 'zap') p.zh = p.ghost ? h : Math.max(x - 1.5, h);
    // is its move right for it, and in time?
    let ok = !p.type || (!!mv && BEATS[p.type].includes(mv));
    if (ok && p.type) {
      if (jump && p.type === 'spike') ok = clearsSpike(leap ? LEAP_H : HOP_H, span, start, x);
      else if (leap) ok = start <= x - 0.67 && start + span * 0.94 >= x + 0.75;
      else if (duck) ok = start <= ns + 0.08;
      else if (mv === 'zap') ok = p.zh <= x - reach - 0.05;
    }
    // a jump or a slide that is still going when it reaches the next thing runs into that thing
    const end = jump || duck ? start + span : start,
      nx = nextThing(p),
      into = ok && (jump || duck) && nx && !nx.skip && end > zoneOf(nx) + 1e-6 ? nx : null;
    const runUp = start > h + 0.3;
    boost = leap && runUp ? { from: Math.max(h, start - 1.6), to: start, v: LEAP_V * 0.92 } : null;
    let cp = p.type === 'gap' ? x - 0.5 : x;
    if (!ok && p.type) {
      if (p.type !== 'gap' && (!mv || mv === 'zap' || duck))
        cp = Math.max(h + 0.05, x - (RB * 0.5 + HALF[p.type]) / hopW);
      // a jump at a bar: it can't get over, so it goes for it and flies straight into the bar's edge, head first.
      // It takes off just short of it, so it is still on the way up, feet a little off the floor, when it hits
      if (jump && p.type === 'bar') {
        const run = upAt(leap ? LEAP_H : HOP_H, 30) * span;
        cp = Math.max(h + run + 0.05, x - (RB * 0.5 + HALF.bar) / hopW);
        start = cp - run;
        if (boost) boost = { from: Math.max(h, start - 1.6), to: start, v: LEAP_V * 0.92 };
      }
      // a hop at a hole: it jumps, but a hop is too short, so it comes down just shy of the far side and drops in.
      // A leap that set off too late comes down in it the same way
      if (jump && p.type === 'gap') cp = Math.min(start + span * 0.92, x + 0.6);
      // a hop that set off too late comes down on the spike
      if (jump && p.type === 'spike') cp = Math.max(start + 0.12 * span, x - 0.1);
    }
    skipTo(ok ? start : Math.min(start, cp));
    if (leap && !runUp) rampLast(LEAP_V * 0.92);
    const sv = speedAt(start),
      o = {
        hop: { ha: start, hb: start + 1, H: HOP_H, spin: TAU, mv: 'hop' },
        leap: { ha: start, hb: start + span, H: LEAP_H, spin: TAU, mv: 'leap', d: LEAP_D, va: LEAP_V },
        duck: { ha: start, hb: start + 1 },
      }[mv] ||
        // a zap, or no move at all: a plain step over the thing's own spot
        { ha: start, hb: Math.max(start + 0.3, (p.ghost ? start : x) + 0.5), H: 30, spin: Math.PI / 2 },
      kind = duck ? 'duck' : 'arc';
    if (!leap && sv > 1.001) Object.assign(o, { va: sv, vb: speedAt(o.hb) });
    // a move straight out of another (or out of a scramble), with no running between: its first moment eases over
    // from the last one's pose
    const last = segs[segs.length - 1];
    if (last && !plain(last) && Math.abs(last.h1 - start) < 1e-6) o.cut = 0.12;
    boost = null;
    p.t0 = t;
    if (ok && into) {
      // it gets past its own thing, but the move carries it into the next one
      const H0 = leap ? LEAP_H : HOP_H,
        hit = nx.type,
        a0 = Math.max(h + 0.05, zoneOf(nx));
      let c = a0;
      if (jump && (hit === 'bar' || hit === 'spike')) {
        // coming down onto it: where its feet drop below the top of it
        const top = hit === 'bar' ? 70 : 34;
        while (c < end - 0.02 && jumpAt(H0, span, c - start) >= top) c += 0.01;
      } else if (jump && hit === 'gap') c = Math.min(end - 0.06 * span, nx.x + 0.6);
      const i0 = segs.length;
      p.ok = true;
      nx.done = true;
      nx.by = p;
      carry = null;
      crashAt(nx, kind, o, Math.min(Math.max(c, a0), end - 0.01));
      const sg = segs[i0];
      p.tr = sg.kind !== 'crash' ? segT(sg, Math.min(x, sg.h1)) : sg.t0;
      continue;
    }
    if (ok) {
      add(kind, o.hb, o);
      const sg = segs[segs.length - 1];
      p.ok = true;
      p.tr = p.ghost ? (sg.t0 + sg.t1) / 2 : segT(sg, Math.min(x, sg.h1));
      carry = leap ? { from: h, v: LEAP_V * 0.85 } : null;
      continue;
    }
    carry = null;
    // a mistake: the move runs up to the point of contact, the robot crashes there, then scrambles on past it
    crashAt(p, kind, o, cp);
  }
  // after the last thing it runs on to the end of the lap (and a little past it, if a late move took it there)
  skipTo(Math.max(HOPS, Math.ceil(h + 0.5)));
  const T = t,
    tAt = hh => {
      for (const sg of segs) if (hh >= sg.h0 - 1e-9 && hh <= sg.h1 + 1e-9 && sg.kind !== 'crash') return segT(sg, hh);
      return 0;
    };
  // zaps: the beam goes off as it reaches the spot it fires from. It only gets rid of a bug it was in time for
  const zaps = [];
  parts.forEach(p => {
    if (p.zh === undefined) return;
    p.zt = tAt(p.zh);
    p.bx = p.ghost ? p.zh + 1.4 : p.x; // where the beam goes, in hops
    if (p.type === 'bug' && p.ok) p.tz = p.zt;
    zaps.push(p);
  });
  // each slot as one thing: how it went, when it was judged, and what it hit if it crashed
  slots.forEach(q => {
    const P0 = q.parts[0],
      seen = q.parts.filter(z => !z.skip),
      bad = seen.find(z => z.ok === false);
    q.ok = !bad;
    q.bad = bad || null;
    q.tA = P0.tr; // when it meets the thing it senses
    q.tr = bad ? bad.tr : seen[seen.length - 1].tr; // when it is judged: the crash, or the end of its last move
    q.ta = P0.zt !== undefined ? P0.zt : P0.tr - 0.3; // when it first acts, so the brain has decided by then
    q.t2 = q.parts[1] && !q.parts[1].skip ? (q.parts[1].zt !== undefined ? q.parts[1].zt : q.parts[1].t0) : undefined;
    q.tz = P0.zt; // the first part's zap, as a single thing has always kept it
    q.jh = P0.jh;
  });
  // each stretch of plain running knows the move it follows and the one it leads to, so a landing can carry on, and
  // the crouch before a jump can start, across the short steps the stretch is made of. A slide knows it too
  let from = -1,
    to = -1;
  segs.forEach((sg, i) => {
    if (plain(sg) || sg.kind === 'duck') sg.from = from;
    if (!plain(sg)) from = i;
  });
  for (let i = segs.length - 1; i >= 0; i--) {
    if (plain(segs[i])) segs[i].to = to;
    else to = i;
  }
  // plain touchdowns: where a dropping robot can land in step with the runner
  const downs = segs
    .filter(sg => sg.kind === 'arc' && sg.H === 30 && !sg.y0 && Math.abs(sg.h0 - Math.round(sg.h0)) < 1e-6)
    .map(sg => ({ t: sg.t0, h: sg.h0 }));
  planC = { key, p: { slots, parts, things, zaps, segs, T, downs, L: R.L } };
  return planC.p;
}
// why a slot crashed, in words: what it hit, what it did there (or which step of the combo), and what that thing
// needs. "Ducked into a spike. Spikes need Hop or Leap."
const MISSED = { hop: 'hopped into', duck: 'ducked into', leap: 'leapt into', zap: 'zapped at' };
function crashWhy(q) {
  const z = q.bad;
  if (!z) return '';
  const blind = !q.lv && LEVELS[q.L] && LEVELS[q.L].blind,
    fix = t => (blind ? 'Find a pin that gets past it.' : RULE[t]),
    A = q.type,
    nth = z.step === 0 ? 'first' : 'second';
  // a move that was still going when it reached this thing
  if (z.by) {
    if (z.by.q !== q) return `Still in the air from the last move when it hit the ${z.type}.`;
    return `${z.by.step >= 0 ? 'Combo’s' : 'Its'} ${z.by.mv} carried it onto the ${z.type} right behind the ${A}. ${pairRule(q.pair ? A + '+' + q.pair : A)}`;
  }
  if (q.combo && q.burnt[Math.max(0, z.step)])
    return `Combo’s ${nth} move, ${MOVES[q.comboSteps[z.step]]}, is burnt out. It did nothing at the ${z.type}.`;
  // (a move can be missing even with a wire in: its pin is burnt out, so it ran straight in)
  const did = m => MISSED[m] || 'ran into';
  if (q.combo)
    return z.step === 0
      ? `Combo ${did(z.mv)} a ${A}. ${fix(A)}`
      : `Combo got past the ${A}, then ${did(z.mv)} the ${z.type} behind it. ${fix(z.type)}`;
  if (z !== q.parts[0]) return `Got past the ${A}, then hit the ${z.type} right behind it. Plug the ${A} into Combo.`;
  if (q.w < 0) return `${cap(A)}’s unplugged, so it did nothing. ${fix(A)}`;
  if (!z.mv) return `${cap(A)}’s pin is burnt out, so it did nothing. ${fix(A)}`;
  return `${cap(did(z.mv))} a ${A}. ${fix(A)}`;
}
// standing where it landed, waiting for the page to settle: the landing soaks in, it looks along the course, then crouches to go
function holdPose(R, t, x0, x1) {
  const S = RB,
    w = t - R.landPt,
    left = R.holdT - t;
  const p = {
    x: lerp(x0, x1, R.hL / HOPS),
    h: R.hL % 1,
    hh: R.hL,
    hy: 0,
    rot: 0,
    sx: 1,
    sy: 1,
    crouch: 0,
    tuck: 0,
    feet: [
      [S * 0.05, 0],
      [-S * 0.05, 0],
    ],
    dizzy: false,
    flail: false,
    glow: 0,
    duck: 0,
    trip: -1,
    kind: 'hold',
    c: 0,
    v: 0,
    look: [1, 0.15],
    open: 1,
    squint: 0,
    dust: 0,
    skid: false,
    lights: [0, 0, 0, 0],
    stopped: true,
  };
  const L = landing(w, 1);
  if (L) {
    p.sy -= 0.2 * L.sq;
    p.sx += 0.13 * L.sq;
    p.crouch = 0.78 * L.cr;
    p.squint = 0.5 * L.cr;
    if (w < 0.4) p.dust = w / 0.4;
  }
  const set = sm(sat(1 - left / 0.3));
  p.crouch = Math.max(p.crouch, 0.55 * set);
  p.rot = 0.26 * set;
  p.sy -= 0.1 * set;
  p.sx += 0.06 * set;
  p.feet = [
    [S * (0.05 - 0.01 * set), 0],
    [-S * (0.05 + 0.1 * set), 0],
  ];
  return p;
}
// where the runner is at page time t, on a course drawn from x0 to x1: x along the course, height above the floor,
// turn, squash, feet, look, and what it is doing (kind). Read straight off the plan, so it always matches the verdict
function runnerPose(t, x0, x1) {
  {
    const R = testRun;
    // on its way back to the start for another go
    if (R && R.back && t < R.back.t1) return backPose(R, Math.max(t, R.back.t0), x0, x1);
    if (R && R.holdT !== undefined && t < R.holdT + 0.2 && t > R.landPt - 2) {
      const H0 = holdPose(R, Math.min(t, R.holdT), x0, x1);
      if (t < R.holdT) return H0;
      const p = easeCut(runnerPose1(t, x0, x1), t, x0, x1),
        k = 1 - sm((t - R.holdT) / 0.2);
      for (const f of ['rot', 'sx', 'sy', 'crouch', 'hy', 'tuck']) p[f] = lerp(p[f], H0[f], k);
      p.feet = lerpPts(p.feet, H0.feet, k);
      p.look = lerpPt(p.look, H0.look, k);
      return p;
    }
  }
  return easeCut(runnerPose1(t, x0, x1), t, x0, x1);
}
// a crash, and getting up from one, start from a different pose than the one before; ease across that cut instead of snapping
function easeCut(p, t, x0, x1) {
  if (!p.cut || p.inSeg >= p.cut) return p;
  // the pose it is coming from, as it was shown: eased in turn, if that segment had only just begun too
  const tq = t - p.inSeg - 1e-4,
    q = easeCut(runnerPose1(tq, x0, x1), tq, x0, x1),
    k = 1 - sm(p.inSeg / p.cut);
  for (const f of ['x', 'hy', 'sx', 'sy', 'crouch', 'tuck', 'duck', 'open', 'squint']) p[f] = lerp(p[f], q[f], k);
  p.rot += wrapPi(q.rot - p.rot) * k;
  p.feet = lerpPts(p.feet, q.feet, k);
  p.look = lerpPt(p.look, q.look, k);
  return p;
}
function runnerPose1(t, x0, x1) {
  return runnerPoseC(lapT(t, plan()), x0, x1);
}
// the runner's pose at lap time c of the plan, on a course drawn from x0 to x1 (the camera reads it this way too)
function runnerPoseC(c, x0, x1) {
  const P = plan(),
    R = testRun,
    N = P.segs.length,
    E0 = R && (R.once || R.passPt !== undefined) ? endOf(P) : null,
    ts = E0 && c >= E0.c ? c - E0.c : -1,
    clean = P.slots.every(q => q.ok);
  let k = N - 1;
  if (ts >= 0) k = E0.k;
  else
    for (let i = 0; i < N; i++)
      if (c < P.segs[i].t1) {
        k = i;
        break;
      }
  const TD = STOP_T,
    mS = Math.min(Math.max(ts, 0), TD);
  const sg = P.segs[k],
    prev = P.segs[(k + N - 1) % N],
    f = ts >= 0 ? 0 : sg.t1 > sg.t0 ? sat((c - sg.t0) / (sg.t1 - sg.t0)) : 0,
    h = ts >= 0 ? E0.h + (mS - (mS * mS) / (2 * TD)) / HT : segH(sg, f),
    vNow = ts >= 0 ? 1 : segV(sg, f);
  const X = hh => lerp(x0, x1, hh / HOPS),
    S = RB,
    hop = (x1 - x0) / HOPS,
    dur = sg.t1 - sg.t0;
  const p = {
    x: X(h),
    h: h - Math.floor(h),
    hh: h,
    hy: 0,
    rot: 0,
    sx: 1,
    sy: 1,
    crouch: 0,
    tuck: 0,
    feet: [
      [0, 0],
      [0, 0],
    ],
    dizzy: false,
    flail: false,
    glow: 0,
    duck: 0,
    trip: -1,
    kind: sg.kind,
    c,
    inSeg: c - sg.t0,
    cut: ts >= 0 ? 0 : sg.cut || (sg.kind === 'crash' ? 0.06 : prev.kind === 'crash' ? 0.16 : 0),
    v: (hop / HT) * vNow,
    look: [1, 0.25],
    open: 1,
    squint: 0,
    dust: 0,
    skid: false,
  };
  const isJump = q => q.kind === 'arc' && !!q.mv,
    isScramble = q => q.kind === 'arc' && !q.mv && (q.y0 !== undefined || q.H > 30),
    span = q => q.hb - q.ha;
  // running: the stride, a lean, the body sinking onto each step and floating between them
  const run = () => {
    const g = gait(h * hop, hop * STRIDE, 0.3, S * 0.17),
      fast = vNow - 1;
    p.feet = g.feet;
    p.hy = S * 0.075 * g.air;
    p.crouch = 0.13 * g.down + 0.1 * fast;
    p.tuck = 0.2 * g.air;
    p.rot = 0.1 + 0.035 * g.down + 0.16 * fast;
    p.sx = 1 + 0.035 * g.down - 0.015 * g.air;
    p.sy = 1 - 0.05 * g.down + 0.03 * g.air;
  };
  // both feet down at world x xa (a and b stagger them), wherever the body is now
  const planted = (xa, a, b) => [
    [xa + a - p.x, 0],
    [xa + b - p.x, 0],
  ];
  const blendFeet = (to, e) => {
    p.feet = lerpPts(p.feet, to, e);
  };
  // touching down: tL seconds since the feet hit, feet planted at xa, the body turned r0 and the eyes at ly0 when it hit
  const touch = (tL, amp, xa, r0, ly0) => {
    const L = landing(tL, amp);
    if (!L) return;
    const e = 1 - sm(sat(tL / 0.24)),
      kr = Math.exp(-11 * tL);
    // straight after the hit it is all landing; the running stride eases back in as the landing fades
    blendFeet(planted(xa, S * 0.16, S * 0.04), e);
    p.hy *= 1 - e;
    p.tuck *= 1 - e;
    p.sy = lerp(p.sy, 1, e) - 0.22 * L.sq;
    p.sx = lerp(p.sx, 1, e) + 0.14 * L.sq;
    p.crouch = Math.max(lerp(p.crouch, 0, e), 0.78 * L.cr);
    p.rot = lerp(p.rot, r0, kr) + 0.24 * L.cr;
    p.squint = Math.max(p.squint, 0.5 * L.cr);
    p.look = [p.look[0], lerp(p.look[1], ly0, 1 - sm(sat(tL / 0.32)))];
    if (tL < 0.42) p.dust = tL / 0.42;
  };
  const takeoff = q => X(q.ha + 0.06 * span(q)),
    touchdown = q => X(q.hb - 0.06 * span(q)),
    landLook = q => (q.mv === 'leap' ? 0.15 : 0.95);
  if (sg.kind === 'arc' && !isJump(sg) && !isScramble(sg)) {
    run();
    // the stretch of running this step is part of: the move it follows (A) and the one it leads to (B)
    const A = sg.from >= 0 ? P.segs[sg.from] : null,
      B = sg.to >= 0 ? P.segs[sg.to] : null;
    // just down from a jump, or from scrambling back up: the landing carries on over the whole stretch
    if (A && isJump(A)) touch(c - A.t1 + 0.06 * (A.t1 - A.t0), 1, touchdown(A), wrapPi(jumpRot(A.mv, 1)), landLook(A));
    else if (A && isScramble(A) && !A.low) touch(c - A.t1, 0.75, X(A.hb), -0.1, 0.6);
    // the step before a jump: it sinks onto both feet and leans in (sooner, when there is not much running first)
    if (B && isJump(B)) {
      const e = sm(sat(1 - (B.h0 - h) / Math.min(0.45, B.h0 - (A ? A.h1 : 0))));
      blendFeet(planted(takeoff(B), S * 0.04, -S * 0.14), e);
      p.crouch = lerp(p.crouch, 0.72, e);
      p.hy *= 1 - e;
      p.tuck *= 1 - e;
      p.sy = lerp(p.sy, 0.86, e);
      p.sx = lerp(p.sx, 1.09, e);
      p.rot = lerp(p.rot, 0.28, e);
      p.look = [1, lerp(p.look[1], -0.2, e)];
    }
    if (ts >= 0) {
      // the end: brakes hard, leaning back with its feet out in front, then stands up and turns to you and hops for joy
      // now and then (a clean run), or stands and looks back at what it hit
      const e = sat(ts / TD),
        br = sm(sat(e * 1.8)) * (1 - sm(sat((ts - TD) / 0.2))),
        up = sm(sat((ts - TD + 0.06) / 0.3));
      blendFeet(
        [
          [S * 0.24, 0],
          [S * 0.08, 0],
        ],
        br
      );
      p.hy *= 1 - br;
      p.tuck *= 1 - br;
      p.crouch = lerp(p.crouch, 0.5, br);
      p.rot = lerp(p.rot, -0.24, br);
      p.sx = lerp(p.sx, 1.05, br);
      p.sy = lerp(p.sy, 0.93, br);
      if (e > 0 && e < 0.9) {
        p.dust = (c * 2.6) % 1;
        p.skid = true;
      }
      blendFeet(
        [
          [S * 0.03, 0],
          [-S * 0.03, 0],
        ],
        up
      );
      p.hy *= 1 - up;
      p.tuck *= 1 - up;
      p.crouch = lerp(p.crouch, 0, up);
      p.rot = lerp(p.rot, 0, up);
      p.sx = lerp(p.sx, 1, up);
      p.sy = lerp(p.sy, 1, up);
      {
        const L = landing(ts - TD, 0.55);
        if (L) {
          p.sy -= 0.14 * L.sq;
          p.sx += 0.09 * L.sq;
          p.crouch = Math.max(p.crouch, 0.5 * L.cr);
        }
      }
      p.v = (hop / HT) * (1 - e);
      p.stopped = e >= 1;
      // a crash: it stands and looks back at what it hit
      if (ts > 0.75) p.look = clean ? [0, 0] : [-0.9, 0.35];
      const ti = clean ? ts - 1.2 : -1;
      if (ti > 0) {
        const kk = ti % 1.3;
        if (kk < 0.1) {
          const q = Math.sin((Math.PI * kk) / 0.1);
          p.crouch = Math.max(p.crouch, 0.45 * q);
          p.sy -= 0.08 * q;
          p.sx += 0.05 * q;
        } else if (kk < 0.44) {
          const u = (kk - 0.1) / 0.34;
          p.hy = S * 0.6 * jumpY(u);
          p.tuck = 0.7 * Math.sin(Math.PI * u);
          p.trail = 0.3 * Math.sin(Math.PI * u);
          // stretched as it leaves the floor (easing in from the crouch, not all at once)
          const st = Math.sin(Math.PI * Math.min(1, u / 0.6));
          p.sy += 0.09 * st;
          p.sx -= 0.05 * st;
          p.look = [0, -0.4 * Math.sin(Math.PI * u)];
        } else {
          const L2 = landing(kk - 0.44, 0.6);
          if (L2) {
            p.sy -= 0.15 * L2.sq;
            p.sx += 0.1 * L2.sq;
            p.crouch = Math.max(p.crouch, 0.5 * L2.cr);
          }
        }
      }
    }
  } else if (isJump(sg)) {
    const u = sat((h - sg.ha) / span(sg)),
      w = jumpW(u),
      big = sg.mv === 'leap';
    p.hy = sg.H * jumpY(w);
    p.rot = jumpRot(sg.mv, w);
    if (u < 0.06) {
      const e = u / 0.06;
      p.feet = planted(takeoff(sg), S * 0.04, -S * 0.14);
      p.crouch = lerp(0.72, -0.15, E.o4(e));
      p.sy = lerp(0.86, 1.14, e);
      p.sx = lerp(1.09, 0.92, e);
      p.rot = 0.28;
      p.look = [1, -0.2];
    } else {
      // in the air: legs trail on the way up, knees in at the top, reaching for the floor on the way down,
      // ending exactly where they will plant. The push-off's crouch, lean and upward look ease out over the first part
      const air = [
          [lerp(-S * 0.22, S * 0.16, sm(w)), 0],
          [lerp(-S * 0.06, S * 0.04, sm(w)), 0],
        ],
        off = sm(sat(w / 0.2)),
        leave = sm(sat(w / 0.22));
      p.trail = big ? 0 : 0.55 * Math.sin(Math.PI * w);
      p.feet = planted(takeoff(sg), S * 0.04, -S * 0.14).map((ft, i) => [lerp(ft[0], air[i][0], off), 0]);
      p.tuck = big ? Math.min(1, 1.8 * Math.sin(Math.PI * w)) : 0.9 * Math.sin(Math.PI * Math.min(1, w * 1.1));
      // stretched by the push, round over the top, stretched again falling, round again the moment it lands
      const st0 = sat(1 - w / 0.25),
        st1 = Math.sin(Math.PI * sat((w - 0.6) / 0.4));
      p.sy = 1 + 0.14 * st0 + 0.07 * st1;
      p.sx = 1 - 0.08 * st0 - 0.04 * st1;
      p.crouch = lerp(-0.15, 0, leave);
      p.rot = lerp(0.28, p.rot, leave);
      p.look = [1, lerp(-0.2, big ? landLook(sg) : lerp(-0.3, 0.95, sm(w)), leave)];
      if (u > 0.94) {
        // down: from here it is the same landing the next stretch of running starts with, so the two meet exactly
        run();
        p.look = [1, 0.25];
        touch((u - 0.94) * dur, 1, touchdown(sg), wrapPi(jumpRot(sg.mv, 1)), landLook(sg));
      }
    }
  } else if (sg.low) {
    // under the bar it hit: a quick low scuttle, still seeing stars, eyes on the bar, standing up once it is past
    run();
    const u = sat((h - sg.ha) / span(sg)),
      e = sm(sat(u / 0.18)) * (1 - sm(sat((u - 0.78) / 0.22)));
    p.dizzy = u < 0.45;
    p.crouch = lerp(p.crouch, 1, e);
    p.hy *= 1 - 0.8 * e;
    p.tuck *= 1 - e;
    p.sy = lerp(p.sy, 0.84, e);
    p.sx = lerp(p.sx, 1.08, e);
    p.rot = lerp(p.rot, 0.04, e);
    p.look = [1, lerp(0.25, -0.7, e)];
    if (prev.kind === 'crash') {
      const xs = X(sg.ha) - hop * KNOCK,
        xe = X(sg.hb),
        m1 = (xe - X(sg.ha)) / (xe - xs);
      p.x = lerp(xs, xe, -2 * u ** 3 + 3 * u * u + (u ** 3 - u * u) * m1);
    }
  } else if (isScramble(sg)) {
    // getting back up: a clumsy bound, legs still going, eyes still crossed for the first half
    const u = sat((h - sg.ha) / span(sg)),
      y0 = sg.y0 || 0,
      w = sat((u - 0.1) / 0.9);
    p.hy = y0 * (1 - sm(u)) + sg.H * jumpY(w);
    if (prev.kind === 'crash' && !prev.pit) {
      // it was knocked back: bound from there, and reach running speed just as it lands
      const xs = X(sg.ha) - hop * KNOCK,
        xe = X(sg.hb),
        m1 = (xe - X(sg.ha)) / (xe - xs);
      p.x = lerp(xs, xe, -2 * u ** 3 + 3 * u * u + (u ** 3 - u * u) * m1);
    }
    p.dizzy = u < 0.5;
    p.feet = [
      [S * 0.04, 0],
      [-S * 0.04, 0],
    ];
    if (u < 0.1) {
      const e = u / 0.1;
      p.crouch = lerp(0.85, -0.1, E.o4(e));
      p.sy = lerp(0.9, 1.12, e);
      p.sx = lerp(1.06, 0.93, e);
      p.rot = lerp(-0.12, 0.2, e);
      p.look = [1, lerp(0.25, 0.6, e)];
    } else {
      // off the floor the legs swing back, then come through to land under it
      const a = sm(sat(w / 0.3)),
        push = [S * 0.04, -S * 0.04],
        back = [-S * 0.1, -S * 0.2],
        land = [S * 0.16, S * 0.04];
      p.flail = w < 0.55;
      p.tuck = 0.6 * Math.sin(Math.PI * w);
      p.rot = 0.2 * (1 - w) - 0.1 * w + 0.12 * Math.sin(w * TAU * 1.5) * (1 - w);
      p.crouch = -0.1 * (1 - a);
      p.sy = 1 + 0.12 * (1 - a);
      p.sx = 1 - 0.07 * (1 - a);
      p.feet = [0, 1].map(i => [lerp(lerp(push[i], back[i], a), land[i], sm(w)), 0]);
      p.look = [1, 0.6];
    }
  } else if (sg.kind === 'duck') {
    // a slide: drops low and leans back with both feet out in front, skidding, eyes up at the bar; pops up past it.
    // If it comes soon after a landing, the landing carries on into it
    run();
    const A = sg.from >= 0 && sg.from !== (k + N - 1) % N ? P.segs[sg.from] : null;
    if (A && isJump(A)) touch(c - A.t1 + 0.06 * (A.t1 - A.t0), 1, touchdown(A), wrapPi(jumpRot(A.mv, 1)), landLook(A));
    else if (A && isScramble(A) && !A.low) touch(c - A.t1, 0.75, X(A.hb), -0.1, 0.6);
    const u = sat((h - sg.ha) / span(sg)),
      ein = sm(sat(u / 0.22)),
      eout = sat((u - 0.78) / 0.22),
      e = ein * (1 - sm(eout)),
      pop = Math.sin(Math.PI * eout);
    blendFeet(
      [
        [S * 0.3, 0],
        [S * 0.14, 0],
      ],
      e
    );
    p.crouch = lerp(p.crouch, 1, e) - 0.3 * pop;
    p.hy *= 1 - e;
    p.tuck *= 1 - e;
    p.sy = lerp(p.sy, 0.84, e) + 0.012 * Math.sin(c * 70) * e + 0.1 * pop;
    p.sx = lerp(p.sx, 1.08, e) - 0.05 * pop;
    p.rot = lerp(p.rot, -0.24, e) + 0.1 * pop;
    p.duck = e;
    p.look = [lerp(1, 0.25, e), lerp(0.25, -1, e)];
    if (e > 0.5) {
      p.dust = (c * 2.6) % 1;
      p.skid = true;
    }
  } else {
    // a crash
    const tt = c - sg.t0,
      r0 = wrapPi(sg.spin0 || 0);
    p.trip = f;
    p.feet = [
      [0, 0],
      [0, 0],
    ];
    if (sg.pit) {
      // a beat hanging over the hole, then down it, legs going
      const hang = 0.09,
        e = sat((tt - hang) / 0.2);
      p.hy = lerp(sg.y0, -40, e * e);
      p.rot = r0 * (1 - sm(sat(tt / 0.25))) + 0.25 * e;
      p.flail = tt > hang && tt < 0.45;
      p.dizzy = tt > 0.32;
      p.open = tt < hang + 0.04 ? 1.28 : 1;
      p.look = [0.2, 1];
      p.sy = 1 + 0.14 * e * (1 - sat((tt - 0.29) / 0.05));
      p.sx = 1 - 0.08 * e * (1 - sat((tt - 0.29) / 0.05));
      if (tt > 0.29) {
        const L = landing(tt - 0.29, 0.6);
        if (L) {
          p.sy -= 0.2 * L.sq;
          p.sx += 0.12 * L.sq;
          p.crouch = 0.85 * sm(sat((tt - 0.29) / 0.08));
        }
      }
    } else {
      // hit: squashed against it, knocked back through the air tumbling, down on its seat, sat there seeing stars
      const b = sat((tt - 0.02) / 0.26),
        tl = tt - 0.28,
        hit = tt < 0.035 ? sm(tt / 0.035) : 1 - sm(sat((tt - 0.035) / 0.1));
      p.x -= hop * KNOCK * E.o4(b);
      p.hy = lerp(sg.y0, 0, E.o4(b)) + S * 0.45 * Math.sin(Math.PI * b);
      p.flail = b > 0 && b < 1;
      p.dizzy = tt > 0.08;
      p.rot = r0 * (1 - E.o4(b)) - 0.95 * Math.sin(Math.PI * b * 0.88);
      if (sg.duck) p.crouch = 1 - E.o4(b);
      p.sx = lerp(1, 0.8, hit);
      p.sy = lerp(1, 1.12, hit);
      p.squint = 0.8 * hit;
      p.look = [0, 0];
      if (tl > 0) {
        const L = landing(tl, 0.85),
          sit = sm(sat(tl / 0.07));
        p.crouch = 0.85 * sit;
        p.rot = lerp(-0.95 * Math.sin(Math.PI * 0.88), -0.12 + 0.06 * Math.sin(tt * 12), sm(sat(tl / 0.14)));
        if (L) {
          p.sy -= 0.2 * L.sq;
          p.sx += 0.13 * L.sq;
        }
        if (tl < 0.4) p.dust = tl / 0.4;
      }
    }
  }
  // a zap: the eye narrows as it takes aim, then flashes wide, and the kick rocks it back
  for (const q of P.zaps) {
    const u = c - q.zt;
    if (u > -0.3 && u <= 0) {
      const e = sm(1 + u / 0.3);
      p.open = lerp(p.open, 0.78, e);
      p.glow = Math.max(p.glow, 0.3 * e);
      p.look = [p.look[0], lerp(p.look[1], 0.45, e)];
    } else if (u > 0 && u < 0.5) {
      const kk = Math.exp(-u * 9),
        kick = kk * sm(sat(u / 0.03));
      p.glow = Math.max(p.glow, sat(1 - u / 0.3));
      p.open = 1 + 0.3 * kk;
      p.x -= 6 * kick;
      p.rot -= 0.22 * kick;
      p.look = [p.look[0], lerp(p.look[1], 0.45, 1 - sm(sat((u - 0.25) / 0.25)))];
    }
  }
  p.lights = [0, 0, 0, 0];
  for (const q of P.slots) {
    const dt = c - (q.tA - 0.35);
    if (dt > 0 && dt < 0.8) p.lights[q.si] = Math.max(p.lights[q.si], 1 - dt / 0.8);
  }
  return p;
}
// the robot on its way back (startBack) at page time t. It powers down where it stopped (eye shut, antenna in, legs
// folded, body rounded into a reel: round and coil), the reel pays out the wire and shrinks to nothing (size), and at
// the start a reel winds it back up and powers up into exactly the pose holdPose has as it sets off. While it is all
// wire there is no robot to draw (size 0). hh is the middle of all its stuff, reels and wire, for the progress ring
function backPose(R, t, x0, x1) {
  const B = R.back,
    S = RB,
    u = t - B.t0,
    w = wireAt(B, t),
    X = h => lerp(x0, x1, h / HOPS),
    stand = [
      [S * 0.05, 0],
      [-S * 0.05, 0],
    ],
    // how far a reel has turned: it turns with the wire, at the start counting down to upright as the last winds in
    turn = s => (REWIND.spin * s * B.hop) / (S * 0.5),
    // where the robot's stuff is, on average: the reels and the wire between them
    mid = (w.cE * B.h0 + w.cS * B.h1 + (B.L - w.cE - w.cS) * (w.xP + w.xT) * 0.5) / B.L,
    end = w.cS <= 0,
    k = Math.sqrt((end ? w.cE : w.cS) / B.L),
    // (while it is all wire there is nothing to see, but x and the turn still go smoothly from one reel to the other)
    g = clamp((w.s - B.L) / Math.max(1e-6, B.h0 - B.h1 - B.L), 0, 1),
    tL = turn(B.L),
    tW = -tL + TAU * Math.round(tL / Math.PI);
  let p;
  if (end) {
    p = {
      x: X(lerp(B.h0, B.h1, g)),
      hy: 0,
      rot: g > 0 ? lerp(tL, tW, g) : turn(w.s),
      sx: 1,
      sy: 1,
      crouch: 0,
      tuck: 0,
      feet: stand,
      look: [0, -0.8],
      open: 1,
      squint: 0,
    };
    // powering down: the eye rolls up and shuts (so what is left of it is a line of white, not a pupil peeping out),
    // the antenna goes in, the legs fold so it sits on the floor (a little squash as it lands), and the body rounds
    // into a reel
    const sh = sm(seg(u, 0, 0.12)),
      fold = E.io(seg(u, 0.03, 0.17)),
      L = landing(u - 0.17, 0.45);
    p.squint = sh;
    p.antL = 1 - E.io(seg(u, 0.01, 0.13));
    p.legs = 1 - fold;
    p.round = sm(seg(u, 0.09, 0.22));
    p.coil = sm(seg(u, 0.12, 0.24));
    p.size = k;
    if (L) {
      p.sy -= 0.16 * L.sq;
      p.sx += 0.1 * L.sq;
    }
    // it sets off from however it was standing
    const kF = 1 - sm(sat(u / 0.12)),
      F = B.from;
    if (kF > 0) {
      for (const ch of ['x', 'hy', 'sx', 'sy', 'crouch', 'tuck', 'open']) p[ch] = lerp(p[ch], F[ch], kF);
      p.rot += wrapPi(F.rot - p.rot) * kF;
      p.feet = lerpPts(p.feet, F.feet, kF);
      p.look = lerpPt(p.look, F.look, kF);
    }
  } else {
    // at the start: a reel, then the robot getting up out of it into its hold. The last of the wire snaps home (a
    // squash), the reel squares up and its groove winds in to the middle, the legs spring it up onto its feet, the
    // antenna springs out and the eye opens
    p = holdPose(R, t, x0, x1);
    const v = u - B.tOn,
      sq = sm(seg(v, 0, 0.14)),
      eye = sm(seg(v, 0.1, 0.22)),
      L = landing(v - 0.05, 0.7);
    p.rot += turn(w.s - B.S) * (1 - sq) + 0.1 * E.wobble(v - 0.02, 9, 16) * taper(v, 0.34, 0.14);
    p.round = 1 - sq;
    p.coil = 1 - sm(seg(v, -0.03, 0.11));
    p.size = k;
    p.legs = E.backOut(seg(v, 0.05, 0.24), 1.6);
    // (a little hop up onto its feet, and a squash as it comes down into getting set)
    const L2 = landing(v - 0.24, 0.6),
      k2 = taper(v, REWIND.on, 0.1);
    p.hy += RB * 0.4 * jumpY(seg(v, 0.04, 0.24));
    if (L2) {
      p.sy -= 0.16 * L2.sq * k2;
      p.sx += 0.1 * L2.sq * k2;
    }
    p.antL = E.backOut(seg(v, 0.1, 0.26), 2.4);
    p.squint = 1 - eye;
    p.open = 1 + 0.22 * Math.sin(Math.PI * seg(v, 0.12, 0.34));
    p.look = lerpPt([0, -0.8], p.look, sm(seg(v, 0.14, 0.3))); // (it opens looking up, as it shut)
    if (L) {
      p.sy -= 0.18 * L.sq;
      p.sx += 0.12 * L.sq;
    }
  }
  return Object.assign(p, {
    h: mid - Math.floor(mid),
    hh: mid,
    kind: 'back',
    c: lapT(t, plan()),
    v: 0,
    dizzy: false,
    flail: false,
    glow: 0,
    duck: 0,
    trip: -1,
    dust: 0,
    skid: false,
    lights: [0, 0, 0, 0],
  });
}
// how long after the robot gets past a thing it starts to settle, by thing: after it is clear of it
const SETTLE = { spike: 0.1, bar: 0.22, gap: 0.3, bug: 0 };
/* what has become of thing q (P.things[i]) at page time t, lap time c, for drawThing: k is 'ok' (it got past, and the
   thing settles: a, 0 to 1), 'hit' (it crashed into it, ht seconds ago: the dent and the scuff stay) or 'new'. On the
   way back each one keeps how it ended up until the end of the wire has gone over it, when it springs back up as new
   (sp: how long since, or -1) */
function thingFx(R, P, q, i, t, c) {
  const B = R && R.back;
  if (B && B.fx[i] && t < B.t1 + 1 && !(c >= q.tr)) {
    const o = B.fx[i],
      tp = B.passT[i],
      k = 1 - sm(seg(t, tp - 0.03, tp + 0.06));
    return { k: o.k, a: o.a * k, ht: 9, sp: t >= tp ? t - tp : -1 };
  }
  // a bug that was zapped goes flat as the beam hits it, before the robot gets there
  if (q.type === 'bug' && q.tz !== undefined && q.tz !== null && c >= q.tz && q.ok !== false)
    return { k: 'ok', a: seg(c, q.tz + 0.02, q.tz + 0.3), ht: 9, sp: -1 };
  if (q.ok === true && c >= q.tr)
    return { k: 'ok', a: seg(c, q.tr + SETTLE[q.type], q.tr + SETTLE[q.type] + 0.55), ht: 9, sp: -1 };
  if (q.ok === false && c >= q.tr) return { k: 'hit', a: 1, ht: c - q.tr, sp: -1 };
  return { k: 'new', a: 0, ht: 9, sp: -1 };
}
// once a frame on the Test page: mark each thing as the runner gets past it (or does not), and give the verdict
function trackTest() {
  const R = TR_();
  let P = plan();
  if (R.back) backCues(R.back);
  if (R.passPt !== undefined) return;
  if (R.train && !R.verdict && !R.once) {
    if (R.lastC === null) R.base = pt - lapC(pt, P);
    let n = 0;
    while (pt - R.base >= P.T && n++ < 4) {
      lapEnd(R, P);
      P = plan();
    }
  }
  const c = R.once ? lapT(pt, P) : lapC(pt, P);
  if (R.lastC === null) {
    R.lastC = c;
    // the page came in on a run that is already past some things (an old run, shown again): those count as met, so
    // its verdict is the one its brain and course show, never a clean run it did not have
    if (R.once && !R.train) for (const q of P.slots) if (q.tr <= c && !R.seen[q.k]) R.seen[q.k] = true;
    return;
  }
  const a = R.lastC;
  R.lastC = c;
  if (Math.abs(c - a) < 1e-9) return;
  const crossed = x => (a <= c ? x > a && x <= c : x > a || x <= c);
  for (const z of P.zaps) if (crossed(z.zt)) sfx('zap');
  for (const q of P.slots) {
    if (!crossed(q.tr)) continue;
    if (q.ok) sfx('tick', { p: 1.3 + 0.1 * q.k, v: 0.5 });
    else {
      sfx('bonk');
      if (q.type === 'gap') sfx('thud', { v: 0.5 });
    }
    game.guide = game.guide || {};
    if (!game.guide[q.type]) {
      game.guide[q.type] = true;
      save();
    }
    if (!R.seen[q.k]) {
      R.seen[q.k] = true;
      (R.seenT || (R.seenT = []))[q.k] = clock;
      if (q.w >= 0 && q.w !== COMBO && LEVELS[R.L].blind) {
        const kn = game.known[R.L] || (game.known[R.L] = []);
        if (!kn.includes(q.w)) {
          kn.push(q.w);
          save();
        }
      }
    }
  }
  if (R.train) {
    if (!R.verdict && P.slots.every(q => R.seen[q.k] && q.ok) && (!R.once || c >= overC(P))) {
      R.verdict = 'pass';
      R.vT = clock;
      R.stars = 1;
      R.passPt = pt;
      R.passC = c;
      R.hist.push(0);
      sfx('ding');
      passFx(R);
      if (R.L === game.cur) {
        game.wire = R.wire.slice();
        if (R.combo) game.combo = R.combo.slice();
        game.flag = null;
        if (LEVELS[R.L].blind)
          game.known[R.L] = [
            ...new Set(
              [...(game.known[R.L] || []), ...R.wire.filter(v => v >= 0), ...R.tried.flat()].filter(v => v !== COMBO)
            ),
          ];
        save();
      }
    }
    // a lap with a crash in it: once it has stopped at the end, it rewires itself and goes back for another lap
    if (R.once && !R.verdict && !P.slots.every(q => q.ok) && !(R.back && pt < R.back.t1)) {
      const late = c - endOf(P).c - STOP_T - 0.25;
      if (late >= 0) {
        const t0 = late < 0.1 ? pt - late : pt,
          s = snapRun(R, t0);
        lapEnd(R, P);
        if (!R.verdict) startBack(R, t0, s);
      }
    }
    return;
  }
  if (!R.verdict) {
    const bad = P.slots.some(q => R.seen[q.k] && !q.ok),
      all = P.slots.every(q => R.seen[q.k]);
    // a run that goes once gives its verdict when it is over, not the moment it crashes
    if (R.once ? c >= overC(P) : bad || all) {
      R.verdict = bad ? 'fail' : 'pass';
      R.vT = clock;
      sfx(bad ? 'crack' : 'ding', bad ? { v: 0.5 } : {});
      if (bad && R.L === game.cur) {
        const q = P.slots.find(z => R.seen[z.k] && !z.ok);
        game.flag = {
          L: R.L,
          si: q.si,
          type: q.type,
          mv: q.mv,
          n: R.n,
          why: crashWhy(q),
          combo: q.combo, // a combo that crashed: which of its steps did it
          step: q.combo && q.bad && !q.bad.by ? Math.max(0, q.bad.step) : -1,
        };
        save();
      }
      if (!bad) {
        R.stars = starsFor(R.L, Math.max(1, R.n));
        R.passPt = pt;
        R.passC = c;
        passFx(R);
      }
    }
  }
}
// a clean run: the stars land one after another as they stamp in
function passFx(R) {
  sfx('whoosh', { d: 0.55, v: 0.35, dt: 0.15 });
  sfx('thud', { v: 0.55, dt: 0.62 });
  for (let k = 0; k < (R.stars || 1); k++) sfx('pop', { p: 1.15 + 0.25 * k, v: 0.6, dt: 1.07 + 0.16 * k });
}
// the level passed: remember it and move on to the next one
function passLevel() {
  const R = TR_(),
    L = R.L;
  game.done[L] = true;
  game.stars[L] = Math.max(game.stars[L] || 0, R.train ? 1 : starsFor(L, Math.max(1, R.n)));
  if (L === game.cur && L < NLV - 1) startLevel(L + 1);
  else {
    game.flag = null;
    save();
  }
}
