'use strict';

/* ============================================================ the look, and the robot
   Plain on purpose: flat colour, one typeface, a few shapes. The robot is a rounded square with one eye. This file has
   the palette (SP), drawBot, and the motion helpers every robot in the game is moved with: gait, jumps and landings,
   springs for the eye, the antenna and any number that should ease (follow, ease1, sprung), and idlePose. */
const SP = {
  ink: '#151515',
  white: '#FFFFFF',
  light: '#ECECE8',
  blue: '#3555F5',
  orange: '#FF6A2C',
  yellow: '#FFD23C',
  red: '#FF3B2F',
};
const BIG = 'normal'; // the stretch of the big title type
// a blink every 4.6 s (ph shifts it, so two robots never blink together): quick to shut, slower to open
function blinkAt(t, ph) {
  const u = ((t + ph) % 4.6) - 4.4;
  return u > 0 && u < 0.2 ? 1 - 0.94 * Math.sin(Math.PI * Math.pow(u / 0.2, 0.7)) : 1;
}

/* the robot: a black rounded square with one big white eye, an antenna on a spring and two little legs that bend
   backwards like a bird's. The eye follows what it cares about and blinks now and then. The ball on its antenna is a
   lamp: it lights in a sensor's colour while that sensor sees something, and on the title it says how its wiring is. */
// the same square at other sizes: k = 0 is the core inside the mind (white, a black window, a white dot), k = 1 is the small one on the test page (black, one white eye)
function botBox(x, y, Sz, rot, col, k, ant, fill, ec) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot || 0);
  rr(0, 0, Sz, Sz, Sz * 0.2);
  ctx.fillStyle = col;
  ctx.fill();
  if (k < 1) circ(0, 0, Sz * 0.3 * (1 - k), SP.ink);
  circ(0, -Sz * 0.06 * k, Sz * lerp(lerp(0.1, 0.3, fill || 0), 0.2, k), ec || SP.white);
  ctx.restore();
}
// RB: its size on the test page. BOT_LEG: how tall its legs stand, against its size
const RB = 44,
  BOT_LEG = 0.34;
// a run. Each foot is down for part of the stride, sweeping back at exactly the speed of the ground so it never slides, then
// it kicks up behind and swings through to reach ahead. Between steps both feet are off the floor. dist is ground covered,
// D one full stride (two steps), duty how much of the stride each foot is down. down peaks as the body sinks onto a foot,
// air as it floats between steps.
function gait(dist, D, duty, up) {
  const st = D * duty,
    f = dist / D,
    // how fast a planted foot slides back under the body, per unit of swing; the swing starts and ends at that speed,
    // so a foot never jerks as it leaves the floor or meets it
    m = (-st / duty) * (1 - duty);
  const feet = [0, 1].map(i => {
    const ph = (((f + i * 0.5) % 1) + 1) % 1;
    if (ph < duty) return [st * (0.5 - ph / duty), 0];
    const v = (ph - duty) / (1 - duty),
      v2 = v * v,
      v3 = v2 * v,
      x = (2 * v3 - 3 * v2 + 1) * (-st / 2) + (v3 - 2 * v2 + v) * m + (-2 * v3 + 3 * v2) * (st / 2) + (v3 - v2) * m,
      lift = 1 - Math.pow(1 - v, 1.6); // quick off the floor, gentle back onto it
    return [x, up * Math.sin(Math.PI * lift)];
  });
  // the body: lowest in the middle of each step, highest between steps, one smooth wave
  const q = (((2 * f) % 1) + 1) % 1,
    bob = 0.5 - 0.5 * Math.cos(TAU * (q - duty));
  return { feet, down: 1 - bob, air: bob };
}
// the arc of a jump under gravity: a parabola, 0 at take-off and landing, 1 at the top
const jumpY = u => 1 - (2 * u - 1) ** 2;
// t seconds after the feet hit the floor: the body squashes, springs back a little past round and settles, the legs soak it up
function landing(t, amp) {
  if (t < 0 || t > 0.7) return null;
  const on = 1 - Math.exp(-45 * t);
  return { sq: amp * on * Math.exp(-6.5 * t) * Math.cos(14 * t), cr: amp * on * Math.exp(-7 * t) };
}
// eyes go where they are sent quickly, but not in one frame. Each number is a critically damped spring, so it sets off
// gently, speeds up and settles without overshooting: a new target never makes the eye jerk. rate is how quick (about
// the same pace as 1 - e^(-rate t))
// id names the spring, tgt is [x, y]. Gives back where it is now (a new array)
const follows = {};
function follow(id, tgt, rate) {
  const q = follows[id] || (follows[id] = { v: tgt.slice(), u: tgt.map(() => 0), t: clock }),
    dt = clamp(clock - q.t, 0, 0.1),
    w = 2 * rate,
    k = Math.exp(-w * dt);
  q.t = clock;
  // solved exactly for the step, so it is steady at any frame rate. A new array each time: callers may keep the old one
  const v = q.v.map((x, i) => {
    const e = x - tgt[i],
      c = q.u[i] + w * e;
    q.u[i] = (q.u[i] - w * c * dt) * k;
    return tgt[i] + (e + c * dt) * k;
  });
  q.v = v;
  return v;
}
// moves spring s ({ x, v }) on dt seconds toward to, in small steps so it is steady at any frame rate. w: how quick,
// z: how damped (1 settles without overshooting, under 1 overshoots a little). Gives back where it is now
function springStep(s, to, w, z, dt) {
  while (dt > 1e-6) {
    const h = Math.min(dt, 1 / 120);
    s.v += (w * w * (to - s.x) - 2 * z * w * s.v) * h;
    s.x += s.v * h;
    dt -= h;
  }
  return s.x;
}
// one number that springs to its target: it sets off gently and settles without overshooting (a critically damped
// spring, w how quick), so a change never starts with a jump in speed. z under 1 lets it overshoot a little, for a pop.
// id names the number, so it keeps going from frame to frame
const springs1 = {};
function ease1(id, tgt, w, z = 1) {
  const q = springs1[id] || (springs1[id] = { x: tgt, v: 0, t: clock }),
    dt = clamp(clock - q.t, 0, 0.1);
  q.t = clock;
  return springStep(q, tgt, w, z, dt);
}
// a value that changes now and then (a step's words, a mark), remembered with what it was before and when it changed,
// so the old one can go out while the new one comes in. Gives back { v, prev, t }: the value, the one before, when it
// changed
const swaps = {};
function swap(id, v) {
  const q = swaps[id] || (swaps[id] = { v, prev: undefined, t: -9 });
  if (v !== q.v) {
    q.prev = q.v;
    q.v = v;
    q.t = clock;
  }
  return q;
}
// the antenna is a damped spring: it lags behind the body, swings a little past where it wants to be and settles. It
// leans back as the body rises and whips forward as it comes down. lift is the body's height, so it can feel how fast
// the body moves; that speed is smoothed over a few frames, so one uneven frame can't make it twitch. id names the
// robot, target is the lean it wants; gives back the lean to draw (the pose's ant)
const springs = {};
function sprung(id, target, lift) {
  lift = lift || 0;
  const q = springs[id] || (springs[id] = { a: target, v: 0, t: clock, l: lift, vy: 0 }),
    gap = clock - q.t;
  if (gap < 0) q.t = clock;
  if (gap <= 0) return q.a;
  const dt = Math.min(0.05, gap);
  q.vy += ((lift - q.l) / gap - q.vy) * (1 - Math.exp(-gap * 30));
  q.l = lift;
  q.t = clock;
  const tg = target - clamp(q.vy * 0.0022, -0.7, 0.7),
    n = Math.ceil(dt / 0.006),
    h = dt / n;
  for (let i = 0; i < n; i++) {
    q.v += (-(q.a - tg) * 250 - q.v * 15) * h;
    q.a += q.v * h;
  }
  return q.a;
}
// the robot's body for size S and pose p: its legs' stretch (lg), body height and width (bh, bw), how tall the legs
// stand (hh), and where the body's centre is above the feet (cy, negative is up)
function botMetrics(S, p) {
  const lg = p.legs === undefined ? 1 : p.legs,
    bh = S * (p.sy || 1),
    hh = S * BOT_LEG * lg * (1 - 0.82 * (p.crouch || 0));
  return { lg, bh, bw: S * (p.sx || 1), hh, cy: -(hh + (p.lift || 0) + bh / 2) };
}
// a point on the body (in its own frame, from the centre) out in the world, turned with the body
const botPt = (x, yb, S, p, lx, ly) => {
  const m = botMetrics(S, p),
    r = p.rot || 0;
  return [x + (p.x || 0) + lx * Math.cos(r) - ly * Math.sin(r), yb + m.cy + lx * Math.sin(r) + ly * Math.cos(r)];
};
// the middle of the eye, in the world, for a robot with its feet at (x, yb)
const botEye = (x, yb, S, p) => botPt(x, yb, S, p, S * 0.04, -S * 0.06 * (p.sy || 1));
// the black pupil of the eye, where it is in the world and how big: the way into the robot's mind
const botPupil = (x, yb, S, p) => {
  const e = botEye(x, yb, S, p),
    er = S * 0.23 * (p.open || 1),
    lk = p.look || [0, 0],
    hp = p.happy || 0;
  return {
    x: e[0] + lk[0] * er * 0.36,
    y: e[1] + (lk[1] * (1 - hp) * 0.3 + hp * 0.7) * er,
    r: er * 0.5 * (p.pupil || 1),
  };
};
// a robot standing still but alive: it breathes, blinks, and every few seconds bounces on its toes.
// ph offsets the timing so two robots are never in step. look is where its eye points.
function idlePose(t, ph, S, look) {
  const u = t + ph,
    br = Math.sin(u * 2.2),
    p = {
      sx: 1 + 0.014 * br,
      sy: 1 - 0.02 * br,
      crouch: 0.05 + 0.04 * (0.5 - 0.5 * br),
      rot: 0.03 * Math.sin(u * 0.9),
      lift: 0,
      tuck: 0,
      look: look || [0.25 * Math.sin(u * 0.7), 0.1],
      blink: blinkAt(u, ph),
      feet: [
        [S * 0.13, 0],
        [-S * 0.1, 0],
      ],
    };
  // a little bounce: it sinks, springs up stretched, tucks its feet and lands soft. Every part of it is one smooth
  // curve that hands over to the next, so nothing snaps; the stretch follows how fast it is going
  const k = ((u % 5.3) + 5.3) % 5.3,
    DIP = 0.16,
    AIR = 0.32;
  let sq = 0; // squash (minus) and stretch (plus)
  if (k > 0 && k < DIP) {
    const q = sm(k / DIP);
    p.crouch += 0.4 * q;
    sq = -0.07 * q;
  } else if (k >= DIP && k < DIP + AIR) {
    const v = (k - DIP) / AIR,
      up = sm(sat(v / 0.16)),
      top = sm(sat((v - 0.16) / 0.3));
    p.lift = S * 0.32 * jumpY(v);
    p.crouch += 0.4 * (1 - sm(sat(v / 0.22)));
    p.tuck = 0.5 * Math.sin(Math.PI * v);
    sq = -0.07 * (1 - up) + 0.08 * up * (1 - top) + 0.03 * Math.sin(Math.PI * sat((v - 0.6) / 0.4));
  } else if (k >= DIP + AIR) {
    const L = landing(k - DIP - AIR, 0.55);
    if (L) {
      sq = -0.15 * L.sq;
      p.crouch += 0.45 * L.cr;
    }
  }
  p.sy += sq;
  p.sx -= 0.7 * sq;
  return p;
}

/* ------------------------------------------------------------ drawing it
   One ink shape with one big eye. The legs, the feet and the antenna are all drawn with the same round-ended stroke,
   so the weight of the lines matches at every size, and nothing on it is there just for show. Feelings are acted with
   the body and the eye (lids, a smile from below, a dazed roll), never with symbols. */
// how dazed each robot is, eased so its eyes don't snap when a crash starts or ends. Robots are told apart by size
const dazes = {};
function dazeOf(S, on) {
  const id = Math.round(S * 4),
    q = dazes[id] || (dazes[id] = { v: on ? 1 : 0, t: clock }),
    dt = clock - q.t;
  if (dt > 0.5 || dt < 0) q.v = on ? 1 : 0;
  else if (dt > 0) q.v += ((on ? 1 : 0) - q.v) * (1 - Math.exp(-dt * 16));
  q.t = clock;
  return q.v;
}
// dust off its feet, in its own colour: a puff out to each side as it lands (dust goes 0 to 1), or a short trail off
// the front foot in a slide (skid)
function botDust(S, p, col) {
  const u = p.dust;
  if (p.skid)
    for (let k = 0; k < 3; k++) {
      const v = (u + k / 3) % 1,
        r = S * 0.06 * Math.sin(Math.PI * Math.pow(v, 0.6));
      circ(S * 0.34 - S * 0.8 * v, -r * 0.8 - S * 0.08 * v * v, r, col);
    }
  else
    for (const sd of [-1, 1]) {
      const r = S * 0.075 * Math.sin(Math.PI * Math.pow(u, 0.45));
      circ(sd * S * (0.14 + 0.32 * E.o4(u)), -r * 0.8 - S * 0.04 * E.o4(u), r, col);
    }
}
// the two legs, in ground space so planted feet stay flat on the floor whatever the body does. Each leg is one smooth
// bendy stroke, straight when it is stretched and bowing backwards as it squashes, like rubber hose, and ends in a foot
// drawn with the same stroke, so the ankle is one round join rather than a lump
function botLegs(S, p, m, lw) {
  const { lg, bh, bw, cy } = m,
    rot = p.rot || 0,
    co = Math.cos(rot),
    si = Math.sin(rot),
    W2 = (lx, ly) => [lx * co - ly * si, cy + lx * si + ly * co],
    L = S * 0.45 * lg,
    back = [-co, -si],
    up = lw / 2 - S * 0.006; // the ankle sits this far up, so the sole of the foot is on the floor
  ctx.lineWidth = lw;
  for (const i of [0, 1]) {
    const hl = [(i ? 0.2 : -0.2) * bw, bh / 2 - S * 0.06],
      f = p.feet ? p.feet[i] : [0, 0],
      hw = W2(hl[0], hl[1]),
      tk = (p.tuck || 0) * (i ? 1 : 1 - (p.trail || 0)),
      tuckW = W2(hl[0] + f[0] * lg, hl[1] + S * BOT_LEG * lg * (1 - 0.6 * tk) + S * 0.06),
      gx = hw[0] + f[0] * lg,
      gy = -(f[1] || 0) * lg,
      r = sat((L * 1.02 - Math.hypot(gx - hw[0], gy - hw[1])) / (S * 0.1)) * (1 - tk * 0.9);
    let fx = lerp(tuckW[0], gx, r),
      fy = lerp(tuckW[1], gy, r);
    if (p.flail) {
      fx += S * 0.13 * Math.sin(clock * 29 + i * 2.3);
      fy -= S * 0.1 * (1.2 + Math.sin(clock * 23 + i * 1.7));
    }
    // the foot lies flat on the floor once it can reach it, and turns with the body when it is tucked up
    const fa = lerp(rot, 0, r),
      fc = Math.cos(fa),
      fs = Math.sin(fa);
    let ax = fx + fs * up,
      ay = fy - fc * up,
      dx = ax - hw[0],
      dy = ay - hw[1],
      d = Math.hypot(dx, dy) || 1;
    if (d > L) {
      ax = hw[0] + (dx / d) * L;
      ay = hw[1] + (dy / d) * L;
      dx = ax - hw[0];
      dy = ay - hw[1];
      d = L;
    }
    let nx = -dy / d,
      ny = dx / d;
    if (nx * back[0] + ny * back[1] < 0) {
      nx = -nx;
      ny = -ny;
    }
    const bow = Math.min(S * 0.2, Math.sqrt(Math.max(0, L * L - d * d)) * 0.62),
      heel = S * 0.03 * lg,
      toe = S * 0.15 * lg;
    ctx.beginPath();
    ctx.moveTo(hw[0], hw[1]);
    ctx.quadraticCurveTo((hw[0] + ax) / 2 + nx * bow, (hw[1] + ay) / 2 + ny * bow, ax, ay);
    ctx.moveTo(ax - fc * heel, ay - fs * heel);
    ctx.lineTo(ax + fc * toe, ay + fs * toe);
    ctx.stroke();
  }
}
// the antenna: a stalk that curves up out of the top of its head to a ball, leaning by ant. A lamp in the ball shows
// how the title robot is doing
function botAntenna(S, p, bh, col, lw) {
  const al = p.antL === undefined ? 1 : p.antL;
  if (al <= 0.01) return;
  const ant = p.ant || 0,
    ah = S * 0.3 * al,
    tip = [Math.sin(ant) * ah, -bh / 2 - Math.cos(ant) * ah],
    kb = Math.min(1, al * 1.6);
  ctx.lineWidth = lw * Math.min(1, al * 3);
  ctx.beginPath();
  ctx.moveTo(0, -bh / 2 + S * 0.06);
  ctx.quadraticCurveTo(0, -bh / 2 - ah * 0.45, tip[0], tip[1]);
  ctx.stroke();
  circ(tip[0], tip[1], S * 0.085 * kb, col);
  // the ball is a little lamp: lit in a sensor's colour while that sensor sees something (lights), and on the title it
  // also shows how the wiring is (lamp)
  const lk = p.lightsK === undefined ? 1 : p.lightsK;
  let lc = p.lamp || null;
  if (p.lights && lk > 0.02) {
    let best = -1,
      l = 0;
    for (let i = 0; i < 4; i++) if ((p.lights[i] || 0) > l) l = p.lights[(best = i)];
    if (best >= 0 && l > 0.06) lc = mix(lc || col, CABC[best], sat((l - 0.06) / 0.2) * lk);
  }
  if (lc) circ(tip[0], tip[1], S * 0.04 * kb, lc);
}
// the eye: white, with a black pupil that looks about. A blink squashes it shut. Lids in the body's own colour do the
// acting: they narrow it (squint), smile it from below (happy) and droop it while it is dazed, when the pupil rolls
// slowly round. open makes the whole eye bigger; pupil, and glow (an eye taking aim), make the pupil smaller
function botEyeDraw(S, p, col, ex, ey) {
  const er = S * 0.23 * (p.open || 1),
    dz = dazeOf(S, !!p.dizzy),
    sq = Math.max(p.squint || 0, 0.42 * dz),
    hp = p.happy || 0,
    lk = p.look || [0, 0],
    roll = clock * 7,
    px = (lk[0] * (1 - dz) + 0.42 * dz * Math.cos(roll)) * er * 0.36,
    // a smile closes the eye upward: the pupil sinks out of sight behind the lid coming up
    py = (lk[1] * (1 - dz) * (1 - hp) + 0.42 * dz * Math.sin(roll)) * er * 0.3 + hp * er * 0.7,
    pr = er * 0.5 * (p.pupil || 1) * (1 - 0.22 * (p.glow || 0)) * (1 - 0.12 * dz);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.scale(1, p.blink === undefined ? 1 : p.blink);
  circ(0, 0, er, SP.white);
  // everything from here stays inside the eye (a hair wider, so a lid covers the eye's edge cleanly)
  ctx.beginPath();
  ctx.arc(0, 0, er * 1.04, 0, TAU);
  ctx.clip();
  circ(px, py, pr, SP.ink);
  ctx.fillStyle = col;
  if (sq > 0.002) {
    // the top lid comes down further than the bottom one comes up; they meet a little below the middle. A smile
    // lifts the top lid out of its way, so a happy squint is a smile and not a shut eye
    const yt = -er * 1.05 + er * 1.25 * sq * (1 - 0.85 * hp),
      yb = er * 1.05 - er * 0.85 * sq;
    ctx.fillRect(-er * 1.1, -er * 1.1, er * 2.2, yt + er * 1.1);
    ctx.fillRect(-er * 1.1, yb, er * 2.2, er * 1.1 - yb);
  }
  // happy: a lid from below with a round top, which leaves the eye as a smiling arc
  if (hp > 0.002) circ(0, er * (2.25 - 1.6 * hp), er * 1.2, col);
  ctx.restore();
}
// the robot itself. (x, yb) is the ground under it, S its size. p is its pose:
//   lift, x (nudge), rot, sx, sy (squash and stretch), crouch, tuck, trail, feet [[dx, up], [dx, up]], legs (0 folds them away),
//   flail, dust, skid, a (alpha), col (its colour)
//   look [x, y], blink, open, pupil, squint, happy, dizzy, glow (taking aim)
//   ant (antenna lean), antL (antenna length, 0 pulls it all the way in), lamp, lights, lightsK
//   round (0 to 1: its corners round off until it is a disc)
// It keeps the same size, feet, eye centre and body box whatever it is doing, so page changes can place it exactly
function drawBot(x, yb, S, p) {
  p = p || {};
  const m = botMetrics(S, p),
    { lg, bh, bw, cy } = m,
    lift = p.lift || 0,
    col = p.col || SP.ink,
    lw = S * 0.1; // the one line weight: legs, feet and antenna
  ctx.save();
  ctx.globalAlpha *= p.a === undefined ? 1 : p.a;
  ctx.translate(x + (p.x || 0), yb);
  // its shadow on the floor, smaller and fainter the higher it goes
  if (p.shadow !== false && lift > -S * 0.2) {
    const k = 1 / (1 + Math.max(0, lift) / (S * 0.9));
    ctx.save();
    ctx.globalAlpha *= 0.15 * k;
    ctx.scale(1, 0.16);
    circ(0, 0, S * 0.52 * k, SP.ink);
    ctx.restore();
  }
  if (p.dust > 0 && p.dust < 1 && lift < S * 0.3) botDust(S, p, col);
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (lg > 0.01) botLegs(S, p, m, lw * Math.min(1, lg * 3));
  ctx.translate(0, cy);
  ctx.rotate(p.rot || 0);
  botAntenna(S, p, bh, col, lw);
  rr(0, 0, bw, bh, S * (0.24 + 0.26 * (p.round || 0)));
  ctx.fillStyle = col;
  ctx.fill();
  const ex = S * 0.04,
    ey = -S * 0.06 * (p.sy || 1);
  if (!(p.squint >= 1)) botEyeDraw(S, p, col, ex, ey); // (shut tight, there is no eye to see)
  ctx.restore();
}
