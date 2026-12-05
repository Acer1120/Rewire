'use strict';

/* ============================================================ How to play: your hands on the stage
   Every step waits for you to do its one thing:
     Sense  tap the spike's sensor (or the spike); the wrong tag shakes its head
     Wire   drag the spike's plug onto Hop; any other pin spits it back out
     Run    press Run (or Enter)
     Fix    after the crash, move the wire that did it, then Run again
     Ask    click the hint's tab (or press E), and watch where its eye goes
     Go     plug in the rest, then Run
   By pointer or by keys: 1 to 4 picks a wire (or taps a tag), then 1 to 4 a pin, 0 pulls it out, Enter runs.
   This file keeps what you have done (play), the robot's runs and its hops back to the start, and notices when a
   step is done (howDone, in 24-how-to-play.js). */
const GRAB_R = 34, // how close to a plug a press has to be to pick it up (stage units)
  DROP_R = 46; // how close to a pin a plug has to be let go to go in
const play = {
  wire: [-1, -1, -1, -1], // the pin each sensor is plugged into on this step
  snapT: [-9, -9, -9, -9], // when each went in
  dropT: [-9, -9, -9, -9], // when each was let go of (or pulled out) away from a pin, and where
  dropAt: [null, null, null, null],
  hold: -1, // the plug you are holding, and where the pointer is (stage units)
  hx: 0,
  hy: 0,
  sel: -1, // the wire picked by key, waiting for a pin
  tap: null, // Sense: the tag you tapped { i, t0, ok }
  nope: null, // Wire: the plug the wrong pin spat out { i, j, t0 }
  react: null, // the robot acting out how it went { k: 'yes' | 'no' | 'happy', t0 }
  run: null, // the run the robot is on (or stopped at the end of): { R, k (its step), t0, from, crashed, clean }
  back: null, // the robot hopping back to the start: { x, hy, t0, d, n, H }
  queue: false, // a run waiting for the robot to be back at the start
  crashT: -9, // when the last run crashed
  moved: false, // a wire was moved since then
  last: -1, // the wire you last plugged in or pulled out since the last run (the line says what it does now)
  runs: 0, // runs on this step
  hover: -1,
};
// the wiring each step starts with: nothing in for Sense and Wire; the spike in Hop for Run; the gap wrongly in Duck
// for Fix; and for Ask and Go, what you fixed, with Bar and Bug left for you
function playWireFor(k) {
  const w = play.wire,
    spike = k >= HOW_ASK && BEATS.spike.includes(MOVES[w[0]]) ? w[0] : 0;
  return [
    [-1, -1, -1, -1],
    [-1, -1, -1, -1],
    [0, -1, -1, -1],
    [0, -1, 1, -1],
    [spike, -1, 2, -1],
    [spike, -1, 2, -1],
  ][k];
}
// a step starts: its wiring, nothing held. The robot stays where it is: if it is away from the start, it hops back
// once the stage has moved. Fix runs by itself
function playReset(k) {
  how.prevWire = play.wire.slice();
  Object.assign(play, {
    wire: playWireFor(k),
    snapT: [-9, -9, -9, -9],
    dropT: [-9, -9, -9, -9],
    dropAt: [null, null, null, null],
    hold: -1,
    sel: -1,
    tap: null,
    nope: null,
    react: null,
    queue: k === 3,
    crashT: -9,
    moved: false,
    last: -1,
    runs: 0,
  });
}
// the robot is on a run (wires stay put until it is over)
const playRunning = () => !!(play.run && play.run.k === how.k && !play.run.crashed && !play.run.clean && !play.back);
// the robot is busy: running, or hopping back
const playBusy = () => !!play.back || playRunning();

/* ---- what you do ---- */
// Sense: tag i tapped
function playTap(i) {
  if (how.k !== 0 || how.doneT >= 0) return;
  play.tap = { i, t0: clock, ok: i === 0 };
  if (i === 0) {
    sfx('flick', { p: 1.1, v: 0.5 });
    sfx('ding', { p: 1.2, v: 0.35, dt: 0.3 });
    play.react = { k: 'yes', t0: clock + 0.3 };
    howDone();
  } else {
    sfx('bonk', { v: 0.4 });
    play.react = { k: 'no', t0: clock };
  }
}
// plug i goes into pin j. In Wire only Hop takes the spike: any other pin spits it back out
function playPlug(i, j) {
  if (how.k === 1 && j !== 0) {
    play.nope = { i, j, t0: clock };
    play.wire[i] = -1;
    play.dropT[i] = clock + 0.2;
    play.dropAt[i] = pinAt(how.Lnow, j);
    play.react = { k: 'no', t0: clock + 0.1 };
    sfx('clunk', { p: 1.1 + 0.1 * j, v: 0.5 });
    sfx('bonk', { v: 0.35, dt: 0.15 });
    return;
  }
  play.wire[i] = j;
  play.snapT[i] = clock;
  play.last = i;
  how.progT = clock;
  if (play.crashT > 0) play.moved = true;
  sfx('clunk', { p: 1.1 + 0.1 * j, v: 0.7 });
  if (how.k === 1) {
    play.react = { k: 'happy', t0: clock + 0.15 };
    tw({ delay: 0.3, d: 0 }).then(() => how.on && sfx('shimmer', { v: 0.45 }));
    howDone();
  } else play.react = { k: 'yes', t0: clock + 0.1 };
}
// plug i comes out (or is let go of away from a pin) at p, and swings back to where it hangs
function playDrop(i, p) {
  if (play.wire[i] >= 0) {
    sfx('pop', { v: 0.5 });
    play.last = i;
  }
  play.wire[i] = -1;
  play.dropT[i] = clock;
  play.dropAt[i] = p;
  if (play.crashT > 0) play.moved = true;
}
// Run pressed: the robot goes once it is at the start
function playRun() {
  if (!how.on || how.k < 2 || how.k === HOW_ASK || how.doneT >= 0 || play.queue || playBusy()) return false;
  play.queue = true;
  how.progT = clock;
  sfx('click', { v: 0.6 });
  return true;
}
function playStartRun() {
  const R = howRun(HOW_COURSE[how.k], play.wire),
    from = R.holdT - 0.3; // it is standing already: it only crouches and goes
  play.run = { R, k: how.k, t0: clock - from, from, crashed: false, clean: false };
  play.queue = false;
  play.moved = false;
  play.last = -1;
  play.runs++;
  play.react = null;
  how.progT = clock;
  sfx('whoosh', { d: 0.25, v: 0.2 });
}
// the robot hops back to the start from wherever it is: one big hop, or two from further off
function playBack() {
  const p = howBot(),
    d = Math.abs(p.x - START_X),
    n = d > 420 ? 2 : 1;
  play.back = { x: p.x, hy: p.hy || 0, t0: clock, n, d: RM ? 0.25 : 0.42, H: 70 + (d / n) * 0.12 };
  sfx('boing', { p: 1.3, v: 0.25 });
}

/* ---- each frame ---- */
// the robot goes back and runs when it should, and a run that ends tells the step how it went
function playTick() {
  if (!how.on) return;
  const settled = how.from === how.k || clock - how.kT > HOW_MOVE * 0.7;
  // a run from the step before: once the stage has moved, the robot hops back to the start
  if (play.run && play.run.k !== how.k && !play.back && settled) playBack();
  if (play.back && clock - play.back.t0 > play.back.n * play.back.d + 0.3) {
    play.back = null;
    play.run = null;
  }
  if (play.queue && !play.back && settled) {
    if (play.run) playBack();
    else playStartRun();
  }
  const r = play.run;
  if (!r || r.k !== how.k || play.back) return;
  const t = clock - r.t0,
    R = r.R;
  if (R.pass && !r.clean && t >= R.stopT + 0.15) {
    r.clean = true;
    play.react = { k: 'happy', t0: clock };
    sfx('ding', { p: 1.3, v: 0.4 });
    howDone();
  } else if (!R.pass && !r.crashed && t >= R.crashT) {
    r.crashed = true;
    play.crashT = clock;
  }
}

/* ---- pointer ---- */
// where a pointer event is, in the stage's units
function howPt(e) {
  const r = how.cv.getBoundingClientRect(),
    V = howView(r.width, r.height);
  return [(e.clientX - r.left) / V.s, (e.clientY - r.top) / V.s];
}
// the plug under p that can be picked up now, or -1 (only the wires the step uses, and not while the robot is busy)
function plugUnder(p) {
  const E0 = how.endsNow;
  if (!E0 || clock - how.kT < HOW_MOVE || how.k === 0 || how.k === 2 || how.k === HOW_ASK) return -1;
  if (how.doneT >= 0 || playRunning()) return -1;
  let best = -1,
    bd = GRAB_R;
  for (let i = 0; i < 4; i++) {
    if (!HOW_SHOW[how.k][i]) continue;
    const d = Math.hypot(E0[i].x - p[0], E0[i].y - p[1]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
// the tag under p, or -1 (the spike on the course counts as the spike's tag)
function tagUnder(p) {
  const L = how.Lnow;
  if (!L) return -1;
  for (let i = 0; i < 4; i++) {
    const T = tagAt(L, i);
    if (p[0] > T.x0 - 6 && p[0] < T.x1 + 6 && Math.abs(p[1] - T.y) < T.h / 2 + 6) return i;
  }
  const s = how.spikeW;
  return s && Math.hypot(p[0] - s[0], p[1] - s[1]) < 44 ? 0 : -1;
}
// a held plug at p, pulled part of the way toward a pin it is close to, so it feels like it wants to go in
function magnet(p, L) {
  let best = null,
    bd = DROP_R * 1.4;
  for (let j = 0; j < 4; j++) {
    const q = pinAt(L, j),
      d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  if (!best) return p;
  return lerpPt(p, best, 0.45 * sm(1 - bd / (DROP_R * 1.4)));
}
// the pin nearest p, if p is close enough to drop a plug in it
function howPinNear(p) {
  const L = how.Lnow;
  let best = -1,
    bd = DROP_R;
  for (let j = 0; j < 4; j++) {
    const q = pinAt(L, j),
      d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd) {
      bd = d;
      best = j;
    }
  }
  return best;
}
// press: tap a tag (Sense), or pick up a plug (pulling it out if it is in)
function howDown(e) {
  if (!how.on || !how.cv || e.button > 0 || rmv) return;
  howEl.classList.remove('kb');
  const p = howPt(e);
  if (how.k === 0) {
    const i = tagUnder(p);
    if (i >= 0 && clock - how.kT > 0.9) playTap(i);
    return;
  }
  const i = plugUnder(p);
  if (i < 0) return;
  e.preventDefault();
  how.cv.setPointerCapture(e.pointerId);
  play.hold = i;
  play.sel = -1;
  play.hx = p[0];
  play.hy = p[1];
  if (play.wire[i] >= 0) {
    play.wire[i] = -1;
    if (play.crashT > 0) play.moved = true;
    sfx('pop', { v: 0.5 });
  } else sfx('click', { v: 0.4 });
}
function howMove(e) {
  if (!how.on || !how.cv) return;
  const p = howPt(e);
  if (play.hold >= 0) {
    play.hx = p[0];
    play.hy = p[1];
  }
  play.hover = how.k === 0 && how.doneT < 0 ? tagUnder(p) : -1;
  const over = play.hold >= 0 ? 'grabbing' : plugUnder(p) >= 0 ? 'grab' : play.hover >= 0 ? 'pointer' : '';
  if (how.cv.style.cursor !== over) how.cv.style.cursor = over;
}
// let go: onto a pin, or anywhere else (it swings back to hang loose)
function howUp(e) {
  if (play.hold < 0) return;
  const i = play.hold,
    p = howPt(e),
    j = howPinNear(p);
  play.hold = -1;
  if (j >= 0) playPlug(i, j);
  else playDrop(i, p);
}

/* ---- keys: 1 to 4 picks a wire (or taps a tag in Sense), then a pin; 0 pulls it out; Enter runs ---- */
function howDigit(n) {
  if (how.k === 0) {
    if (n >= 1 && clock - how.kT > 0.9) playTap(n - 1);
    return;
  }
  if (how.k === 2 || how.k === HOW_ASK || how.doneT >= 0 || playRunning() || clock - how.kT < HOW_MOVE) return;
  const S = play.sel;
  if (S < 0) {
    if (n >= 1 && HOW_SHOW[how.k][n - 1]) {
      play.sel = n - 1;
      sfx('click', { v: 0.4 });
    }
    return;
  }
  play.sel = -1;
  if (n === 0) playDrop(S, pinAt(how.Lnow, Math.max(0, play.wire[S])));
  else {
    if (play.wire[S] >= 0) play.wire[S] = -1;
    playPlug(S, n - 1);
  }
}

// the stage takes the pointer: press, drag and let go
howEl.addEventListener('pointerdown', e => e.target === how.cv && howDown(e));
howEl.addEventListener('pointermove', e => (e.target === how.cv || play.hold >= 0) && howMove(e));
howEl.addEventListener('pointerup', howUp);
howEl.addEventListener('pointercancel', howUp);
howEl.addEventListener('pointerleave', () => (play.hover = -1));
