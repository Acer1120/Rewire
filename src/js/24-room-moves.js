'use strict';

/* ============================================================ rooms coming and going
   How to play and the rooms (Lab, Progress, Learn, Chapter, Ending) are HTML over the canvas, but none of them just
   slides in. Each comes and goes with a move of its own, made out of what is on the page under it, with the robot in it:
     How to play  the robot jumps up, catches the bottom of the Wiring panel and pulls it down like a projector screen.
                  Out: the screen is let go and snaps back up into the panel; the robot ducks as it goes over.
     Progress     the robot stamps and the floor shoots up like a scoreboard, carrying it off the top. The board's rows
                  flip in and its numbers roll in on reels. Out: the board drops back down with a thud and the robot
                  falls in after it, onto its spot.
     Learn        the robot hops, its landing wakes the eye on the i of Rewire, and the eye opens wide into the room.
                  Out: the eye blinks shut across the screen, and the blink shrinks back into the i.
     Lab          the robot stamps, the page splits under it and slides apart like two doors, and it drops through.
                  Out: the doors slam shut and the robot springs back up out of the floor onto its spot.
     Chapter      the chip on the Mind page flips over, and its back is the chapter's card.
                  Out: the card shrinks to a cartridge and slots back into the chip.
     Ending       the robot sprints a lap back over every stop, and its wake spreads out into the ending.
                  Out: it drops back onto its stop, and the landing blasts the ending away.
   A move is a function of its own time alone, like a page change, so it can be stepped and filmed. Each frame it says
   what the page under it leaves out (page), then draws on the canvas under the room and on a canvas over it (rmCv),
   and gives the room a shape: a CSS clip-path in screen pixels (draw). The robot is the page's own (rmBot), eased into
   the move's pose by a weight, so it never jumps at either end. Esc or a click while a room is still opening plays the
   opening back to where it started. With reduced motion every move is a quick fade. */
const rmCv = $('#roomfx'),
  rmCtx = rmCv.getContext('2d');
let rmv = null, // the move playing: { el, name, dir (1 in, -1 out), t0, s, M, rew, cue, done }
  rmNext = null, // a room asked for while another was on its way out: it opens once that one has gone
  rmA = null, // the room's own entrance animations (CSS), run on the game's clock: { el, list, t0, end }
  rmDirty = false;

/* ---- small tools ---- */
// a page point at depth L, on the screen in CSS pixels, where the page is drawn this frame (drift and kick included)
const rmS = (x, y, L = 1) => [W / 2 + FX + K * (x - cur.cx / L), H / 2 + FY + K * (y - cur.cy / L)];
// and back: a screen point in page units at depth L
const rmP = (x, y, L = 1) => [(x - W / 2 - FX) / K + cur.cx / L, (y - H / 2 - FY) / K + cur.cy / L];
const rmM = (L = 1) => mul(DF(), [1, 0, 0, 1, -cur.cx / L, -cur.cy / L]);
const rpx = v => v.toFixed(1) + 'px';
// clip-paths, in screen pixels: a rounded box [x0, y0, x1, y1, r], and a polygon (evenodd to cut a hole in it)
const rmBox = b =>
  `inset(${rpx(b[1])} ${rpx(W - b[2])} ${rpx(H - b[3])} ${rpx(b[0])}${b[4] > 0.5 ? ' round ' + rpx(b[4]) : ''})`;
const rmPoly = (pts, evenodd) =>
  `polygon(${evenodd ? 'evenodd, ' : ''}${pts.map(p => rpx(p[0]) + ' ' + rpx(p[1])).join(', ')})`;
const RM_NONE = 'inset(50%)'; // nothing showing yet
const rmFull = () => [-2, -2, W + 2, H + 2, 0];
const rmLerpBox = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// draw in plain screen pixels
const rmPx = () => ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
// the points round a circle, for polygons
const rmRing = (cx, cy, r, n = 56) =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * TAU), cy + r * Math.sin((i / n) * TAU)]);
// how far a point is from the furthest corner of the screen
const rmFar = (x, y) => Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
// a jump under gravity from y0 to y1 (y down) between times ta and tb, its top h above the higher end
function rmArc(t, ta, tb, y0, y1, h) {
  const u = seg(t, ta, tb),
    top = Math.min(y0, y1) - h,
    a = Math.sqrt(y0 - top),
    b = Math.sqrt(y1 - top),
    up = a / (a + b);
  return u < up ? top + (y0 - top) * Math.pow(1 - u / up, 2) : top + (y1 - top) * Math.pow((u - up) / (1 - up), 2);
}
// how far the tip of the robot's antenna is above its feet, for a pose
const rmReach = (S, p) => S * (BOT_LEG * (1 - 0.82 * (p.crouch || 0)) + (p.sy || 1) + 0.3) + (p.lift || 0);
/* ---- the robot ---- */
// the robot as its page draws it right now: the title's, or the one on its stop on Levels, in page units, with the
// depth it is drawn at. Other pages have none to lend
function rmBot() {
  const j = pageOf(curN);
  if (!loaded || TR || (j !== 0 && j !== 3)) return null;
  const b = dashFrom(j);
  return { x: b.x + (b.pose.x || 0), yb: b.yb, S: b.S, pose: Object.assign({}, b.pose, { x: 0 }), L: j ? 0.99 : 1, j };
}
// while a move draws the robot, the page draws its own see-through, so it keeps looking about and breathing underneath
const RM_HIDE = { 0: { hold: 1, pose: { a: 0 } }, 3: { bot: { a: 0 } } };
// the robot a move draws: its own place and pose (b), eased over from the page's (B) by b.w
function rmDrawBot(B, b) {
  if (!B || !b) return;
  const w = b.w === undefined ? 1 : b.w;
  setM(rmM(B.L));
  ctx.globalAlpha = 1;
  drawBot(lerp(B.x, b.x, w), lerp(B.yb, b.yb, w), lerp(B.S, b.S || B.S, w), poseMix(B.pose, b.pose, w));
}
// poses, built on standing still
const rmPose = o =>
  Object.assign(
    {
      lift: 0,
      rot: 0,
      sx: 1,
      sy: 1,
      crouch: 0.04,
      tuck: 0,
      duck: 0,
      squint: 0,
      open: 1,
      blink: 1,
      dust: 0,
      skid: false,
      flail: false,
      dizzy: false,
      glow: 0,
      shadow: true,
      feet: [
        [0, 0],
        [0, 0],
      ],
    },
    o
  );
// squashed into a crouch by k, ready to spring
const rmCrouch = (k, o) => rmPose(Object.assign({ crouch: 0.6 * k, sx: 1 + 0.12 * k, sy: 1 - 0.16 * k }, o));
// in the air, u from take-off (0) to landing (1): stretched as it leaves, legs tucked, reaching down to land
function rmAir(u, o) {
  const up = Math.exp(-u * 7),
    reach = sm(seg(u, 0.55, 1));
  return rmPose(
    Object.assign(
      {
        crouch: 0,
        sx: 1 - 0.1 * up,
        sy: 1 + 0.16 * up,
        tuck: 0.6 * Math.sin(Math.PI * sat(u * 1.2)) * (1 - reach),
        shadow: false,
      },
      o
    )
  );
}
// t seconds after landing: squashed, then springing back past round and settling (amp: how hard it came down)
function rmLand(t, amp, o) {
  const L = landing(t, amp);
  return rmPose(
    Object.assign(
      L ? { sx: 1 + 0.22 * L.sq, sy: 1 - 0.3 * L.sq, crouch: 0.04 + 0.7 * L.cr, dust: t < 0.45 ? t / 0.45 : 0 } : {},
      o
    )
  );
}
// springing out of a crouch (t seconds after it lets go): the crouch gives way to the air pose over a few frames
const rmSpring = (crouch, air, t) => poseMix(crouch, air, sm(sat(t / 0.05)));
// a stamp on the spot: down into a crouch, a little hop, and down hard at tL (a stamp is how the floor gets the message)
function rmStamp(B, t, tC, tL, h, o) {
  if (t < tC) return { x: B.x, yb: B.yb, pose: rmCrouch(sm(t / tC), o) };
  if (t < tL) {
    const u = seg(t, tC, tL),
      air = rmAir(u, Object.assign({ shadow: true, lift: B.S * h * jumpY(u) }, o));
    return { x: B.x, yb: B.yb, pose: rmSpring(rmCrouch(1, o), air, t - tC) };
  }
  return { x: B.x, yb: B.yb, pose: rmLand(t - tL, 1, o) };
}

/* ---- How to play: the Wiring panel, pulled down like a projector screen ---- */
const MOVE_HOW = {
  setup(dir) {
    const B = rmBot(),
      on = pageOf(curN) === 0,
      s = { B, on };
    if (on) {
      const Lay = homeLay(),
        p = panelGeo(Lay).p,
        a = rmS(p.x, p.y, 0.97),
        b = rmS(p.x + p.w, p.y + p.h, 0.97);
      s.box = [a[0], a[1], b[0], b[1], (PORT ? 34 : 26) * K];
      s.gy = Lay.GY;
    } else s.box = [W * 0.3, H * 0.3, W * 0.7, H * 0.55, 24];
    if (dir > 0) {
      Object.assign(s, { tJ: 0.13, tG: 0.34, tF: 0.84, dur: 0.9, formed: 0.84, land: 0.7 });
      s.cues = [
        [0.02, 'creak', { v: 0.25 }],
        [s.tJ, 'boing', { p: 1.25, v: 0.35 }],
        [s.tG, 'click', { v: 0.6 }],
        [s.tG + 0.02, 'slide', { d: s.tF - s.tG, v: 0.45 }],
        [s.tF, 'clack', { v: 0.55 }],
      ];
    } else {
      Object.assign(s, { tU: 0.06, tP: 0.4, dur: 0.6 });
      s.cues = [
        [0, 'flick', { v: 0.4 }],
        [s.tU, 'whoosh', { d: 0.3, v: 0.35 }],
        [s.tP, 'clunk', { p: 1.15, v: 0.5 }],
      ];
    }
    return s;
  },
  page: (t, s) => ({ hide: s.on ? ['panel'] : [] }),
  draw(t, s, dir, B) {
    const P = s.box,
      F = {},
      bottom = H + (B ? rmReach(B.S, {}) * K + 40 : 40);
    // the panel's own words and wires, on top while it is a panel: they fade off as it stretches, back on as it lands
    const pa = dir > 0 ? 1 - sm(seg(t, s.tG - 0.04, s.tG + 0.12)) : sm(seg(t, s.tP - 0.08, s.dur - 0.06));
    if (s.on && pa > 0) F.over = () => drawFaded(pa, () => drawProp(curN, 'panel', { M: rmM(0.97) }));
    if (dir > 0) {
      // the robot's weight takes the bottom edge down, faster and faster, and it catches at the bottom. The rest of
      // the screen opens out to the edges just behind it
      const u = seg(t, s.tG, s.tF),
        k = u < 0.8 ? 0.72 * Math.pow(u / 0.8, 1.6) : 0.72 + 0.28 * E.o4((u - 0.8) / 0.2),
        jolt = t > s.tG ? 12 * Math.sin(Math.PI * sat((t - s.tG) / 0.12)) * (1 - u) : 0,
        y1 = lerp(P[3], bottom, k) + jolt,
        e = E.io(seg(t, s.tG, s.tF - 0.04));
      F.clip = rmBox([lerp(P[0], -2, e), lerp(P[1], -2, e), lerp(P[2], W + 2, e), y1, lerp(P[4], 0, e)]);
      if (!B) return F;
      const gx = clamp(B.x, rmP(P[0] + 40, 0)[0], rmP(P[2] - 40, 0)[0]),
        hangP = rmPose({ crouch: 0, sy: 1.05, sx: 0.97, shadow: false }),
        reach = rmReach(B.S, hangP),
        yHang = rmP(0, y1)[1] + reach,
        floor = s.gy === undefined ? B.yb : s.gy;
      let b;
      if (t < s.tJ) b = { x: B.x, yb: B.yb, pose: rmCrouch(sm(t / s.tJ), { look: [0, -1], ant: 0.2 }) };
      else if (t < s.tG) {
        // up, stretched, antenna first
        const u2 = seg(t, s.tJ, s.tG);
        b = {
          x: lerp(B.x, gx, E.io(u2)),
          yb: rmArc(t, s.tJ, s.tG, B.yb, rmP(0, P[3])[1] + reach, B.S * 0.1),
          pose: rmSpring(
            rmCrouch(1, { look: [0, -1], ant: 0.2 }),
            rmAir(u2 * 0.5, { look: [0, -1], ant: 0, tuck: 0.35 * Math.sin(Math.PI * u2) }),
            t - s.tJ
          ),
        };
      } else if (yHang < floor) {
        // hanging off the edge by its antenna, legs dangling, swinging from the catch
        const sw = E.wobble(t - s.tG, 4, 10);
        b = {
          x: gx,
          yb: yHang,
          pose: Object.assign({}, hangP, {
            rot: 0.14 * sw,
            ant: -0.14 * sw,
            look: [0.15 * sw, 0.85],
            feet: [
              [B.S * 0.07, B.S * 0.06],
              [-B.S * 0.07, B.S * 0.03],
            ],
          }),
        };
      } else {
        // its feet find the floor: it lets go, and the screen comes on down over it
        if (s.tOff === undefined) s.tOff = t;
        b = { x: gx, yb: floor, pose: rmLand(t - s.tOff, 0.6, { look: [0, -0.4] }) };
      }
      b.w = sm(seg(t, 0, 0.1));
      F.bot = Object.assign(b, { under: true });
      return F;
    }
    // let go: it springs back up into the panel, a touch past it, and wobbles into place
    const u = seg(t, s.tU, s.tP),
      k = E.io(u) + (t > s.tP ? 0.04 * E.wobble(t - s.tP, 8, 24) * taper(t, s.dur, 0.1) : 0),
      y1 = lerp(bottom, P[3], k),
      e = sm(seg(t, s.tU - 0.04, s.tP));
    F.clip = rmBox([lerp(-2, P[0], e), lerp(-2, P[1], e), lerp(W + 2, P[2], e), y1, lerp(0, P[4], e)]);
    F.content = 1 - sat(t / 0.09);
    if (B) {
      // it was standing under the screen all along: it ducks as the edge goes over its head, then looks up after it
      const head = rmS(0, B.yb - rmReach(B.S, {}), B.L)[1],
        d = sm(sat(1 - Math.abs(y1 - head) / (B.S * K * 1.4)));
      F.bot = {
        x: B.x,
        yb: B.yb,
        pose: rmPose({
          crouch: 0.04 + 0.42 * d,
          sx: 1 + 0.08 * d,
          sy: 1 - 0.12 * d,
          squint: 0.6 * d,
          look: [0, -1],
          ant: 0.35 * d,
        }),
        w: 1 - sm(seg(t, s.tP + 0.02, s.dur)),
        under: true,
      };
    }
    return F;
  },
};

/* ---- Progress: the floor shoots up like a scoreboard ---- */
const MOVE_PROGRESS = {
  setup(dir) {
    // only the title's robot stands on a floor that can go up
    const on = pageOf(curN) === 0,
      s = { B: on ? rmBot() : null, on };
    if (on) {
      const Lay = homeLay(),
        P = propsOf(curN).props;
      s.gy = Lay.GY;
      s.floor = rmS(0, Lay.GY)[1];
      // on a phone, Start and How to play sit on the floor too, and go up with it
      s.ride = ['start', 'how', 'strip'].filter(k => P[k] && P[k].g.y > Lay.GY).map(k => [k, P[k].L]);
      // up until the floor and everything standing on it is off the top
      s.rise = s.floor / K + (Lay.hv + 40 - Lay.GY) + 30;
    } else {
      s.floor = H + 2;
      s.rise = (H + 12) / K;
    }
    if (dir > 0) {
      Object.assign(s, { tC: 0.07, tL: 0.22, tT: 0.68, dur: 0.86, formed: 0.68, land: 0.5 });
      s.cues = [
        [0.02, 'creak', { v: 0.25 }],
        [s.tL, 'thud', { v: 0.55 }],
        [s.tL + 0.02, 'whoosh', { d: s.tT - s.tL, v: 0.45 }],
        [s.tT, 'clack', { v: 0.6 }],
      ];
    } else {
      Object.assign(s, { tF: 0.06, tD: 0.34, tB: 0.45, dur: 0.6 });
      s.cues = [
        [s.tF, 'whoosh', { d: s.tD - s.tF, up: false, v: 0.4 }],
        [s.tD, 'thud', { v: 0.8 }],
        [s.tB, 'thud', { v: 0.45, p: 1.4 }],
      ];
    }
    return s;
  },
  // how far the floor has gone up (page units)
  lift(t, s, dir) {
    if (dir > 0) {
      // a dip under the stamp, then it shoots up and slows into the top
      const dip = 8 * Math.sin(Math.PI * seg(t, s.tL, s.tL + 0.09));
      return s.rise * E.io(seg(t, s.tL + 0.03, s.tT)) - dip;
    }
    // it falls from the top under gravity, hits, and the floor gives a little and comes back
    if (t < s.tD) return s.rise * (1 - Math.pow(seg(t, s.tF, s.tD), 2));
    return -10 * E.wobble(t - s.tD, 9, 24) * taper(t, s.dur, 0.12);
  },
  page: (t, s, dir) => ({
    hide: s.on ? ['course', 'over', 'hint', ...s.ride.map(r => r[0])] : [],
    ky: dir < 0 ? 12 * E.wobble(t - s.tD, 9, 30) : dir > 0 ? 3 * E.wobble(t - s.tL, 9, 30) : 0,
  }),
  draw(t, s, dir, B) {
    const d = MOVE_PROGRESS.lift(t, s, dir),
      top = s.floor - d * K,
      F = { clip: rmBox([-2, Math.max(-2, top), W + 2, H + 2, 0]) };
    if (dir < 0) F.content = 1 - sat(t / 0.08);
    // the floor itself, with everything standing on it, goes up with the board
    if (s.on)
      F.over = () => {
        drawProp(curN, 'course', { M: rmM(1), dy: -d });
        for (const [k, L] of s.ride) drawProp(curN, k, { M: rmM(L), dy: -d });
      };
    if (s.on && d > -1) F.top = () => drawProp(curN, 'over', { M: rmM(0.99), dy: -d });
    if (!B) return F;
    if (dir > 0) {
      const b =
        t < s.tL
          ? rmStamp(B, t, s.tC, s.tL, 0.32, { look: [0.1, 0.5] })
          : {
              // riding it up: squashed flat by the rush, looking up at where it is going
              x: B.x,
              yb: B.yb - d,
              pose: poseMix(
                rmLand(t - s.tL, 1, { look: [0.1, 0.5] }),
                rmCrouch(0.9, { sy: 0.8, sx: 1.16, look: [0, -1], squint: 0.3, ant: 0.5, shadow: false }),
                sm(seg(t, s.tL + 0.02, s.tL + 0.14))
              ),
            };
      b.w = sm(seg(t, 0, 0.08));
      F.bot = b;
      return F;
    }
    // it falls in after the board, and lands on its spot
    const y0 = rmP(0, -B.S * K * 2.4, B.L)[1],
      b =
        t < s.tB
          ? {
              x: B.x,
              yb: lerp(y0, B.yb, Math.pow(seg(t, s.tF + 0.1, s.tB), 2)),
              pose: rmAir(0.35 + 0.65 * seg(t, s.tF + 0.1, s.tB), { look: [0, 0.8], open: 1.15 }),
            }
          : { x: B.x, yb: B.yb, pose: rmLand(t - s.tB, 1, { look: [0, 0.2] }) };
    b.w = 1 - sm(seg(t, s.tB + 0.06, s.dur));
    F.bot = b;
    return F;
  },
};

/* ---- Learn: the eye on the i opens wide ---- */
// the eye on the i of Rewire: where it is (page units), how big, and the depth its letter is drawn at
function iEyeNow() {
  if (pageOf(curN) !== 0) return null;
  const P = propsOf(curN).props;
  for (const k in P) {
    const g = P[k].g;
    if (k[0] !== 'L' || !g || g.ch !== 'i') continue;
    const D = iDot(g.size, g.st);
    if (D) return { x: g.left + D.cx, y: g.base + D.cy, r: D.r * 1.3, L: P[k].L };
  }
  return null;
}
// the eye drawn in screen pixels: rim, white, pupil (looking lk, shrunk by k), and a lid down to `lid` (1 open)
function rmEye(x, y, R, lk, k, lid) {
  rmPx();
  circ(x, y, R, SP.ink);
  circ(x, y, R * 0.74, SP.white);
  const px = x + lk[0] * R * 0.26,
    py = y + lk[1] * R * 0.22;
  if (k > 0.01) {
    circ(px, py, R * 0.38 * k, SP.ink);
    circ(px, py, R * 0.11 * k, SP.white);
  }
  if (lid < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.clip();
    ctx.fillStyle = SP.ink;
    ctx.fillRect(x - R, y - R, R * 2, R * 2 * (1 - lid));
    ctx.restore();
  }
}
const MOVE_LEARN = {
  setup(dir) {
    const B = rmBot(),
      e = iEyeNow(),
      s = { B };
    if (e) {
      const c = rmS(e.x, e.y, e.L);
      s.eye = { x: c[0], y: c[1], R: e.r * K };
    } else if (pageOf(curN) === 1) {
      // on the Mind page it is the chip's own eye that opens
      const G = mindGeo(),
        c = rmS(G.cx, G.cy);
      s.eye = { x: c[0], y: c[1], R: G.cs * 0.135 * K };
    } else s.eye = { x: W / 2, y: H * 0.4, R: 18 };
    s.far = rmFar(s.eye.x, s.eye.y) + 40;
    if (dir > 0) {
      Object.assign(s, { tC: 0.08, tL: 0.26, tO: 0.36, tE: 0.76, dur: 0.84, formed: 0.76, land: 0.6 });
      s.cues = [
        [s.tL, 'thud', { v: 0.45 }],
        [s.tL + 0.03, 'blip', { p: 1.5, v: 0.4 }],
        [s.tO, 'swell', { d: s.tE - s.tO, v: 0.45 }],
      ];
    } else {
      Object.assign(s, { tS: 0.32, tI: 0.46, dur: 0.6 });
      s.cues = [
        [0.04, 'whoosh', { d: 0.3, up: false, v: 0.3 }],
        [s.tS, 'lid', { v: 0.6 }],
        [s.tI + 0.05, 'blip', { p: 1.6, v: 0.3 }],
      ];
    }
    return s;
  },
  draw(t, s, dir, B) {
    const F = {},
      e = s.eye,
      lk0 = (follows.iEye && follows.iEye.v) || [0, 0.6];
    if (dir > 0) {
      // the landing jolts it awake: it squeezes shut, then opens wide and its pupil shrinks to nothing as it opens out
      const sq = Math.sin(Math.PI * seg(t, s.tL, s.tO + 0.02)),
        u = seg(t, s.tO, s.tE),
        r = lerp(e.R * 0.74, s.far, Math.pow(u, 2.1)),
        rim = lerp(e.R * 0.26, Math.min(36, e.R * 1.2), sm(sat(u * 3))),
        // the pupil grows with the eye at first, a big dark eye looking at you, then shrinks away into the light
        pk = 1 - sm(seg(u, 0.25, 0.8)),
        lk = lerpPt(lk0, [0, 0], sm(seg(t, s.tL, s.tO)));
      F.clip = t < s.tO ? RM_NONE : `circle(${rpx(r)} at ${rpx(e.x)} ${rpx(e.y)})`;
      if (t >= s.tL)
        F.over = () => {
          if (t < s.tO) rmEye(e.x, e.y, e.R * (1 + 0.15 * sq), lk, 1, 1 - 0.85 * sq);
          else {
            rmPx();
            ring(e.x, e.y, r + rim / 2, rim, SP.ink);
            if (pk > 0) {
              const pr = r * 0.51 * pk,
                px = e.x + lk[0] * r * 0.35 * pk,
                py = e.y + lk[1] * r * 0.3 * pk;
              circ(px, py, pr, SP.ink);
              circ(px, py, pr * 0.29, SP.white);
            }
          }
        };
      if (!B) return F;
      const b = rmStamp(B, t, s.tC, s.tL, 0.38, { look: rmLookAt(B, e, 1) });
      b.w = sm(seg(t, 0, 0.08));
      F.bot = Object.assign(b, { under: true });
      return F;
    }
    // a blink right across the screen: the lids meet on the eye's line, then the shut eye shrinks back into the i
    const hw0 = 3 * Math.max(e.x, W - e.x),
      h0 = Math.max(e.y, H - e.y) / 0.88 + 12,
      u = seg(t, 0, s.tS),
      h = h0 * (1 - Math.pow(u, 1.3)),
      v = seg(t, s.tS, s.tI),
      hw = lerp(hw0, e.R, E.io(v)),
      lidW = Math.max(4, e.R * 0.5);
    F.content = 1 - sat(t / 0.08);
    if (t < s.tS) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const x = e.x - hw + (2 * hw * i) / 24;
        pts.push([x, e.y - h * (1 - Math.pow((x - e.x) / hw, 2))]);
      }
      for (let i = 24; i >= 0; i--) {
        const x = e.x - hw + (2 * hw * i) / 24;
        pts.push([x, e.y + h * (1 - Math.pow((x - e.x) / hw, 2))]);
      }
      F.clip = rmPoly(pts);
      // the lids' edges
      F.under = () => {
        rmPx();
        ctx.strokeStyle = SP.ink;
        ctx.lineWidth = lidW * 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        ctx.stroke();
      };
    } else {
      F.clip = RM_NONE;
      // shut, the eye is a line that draws back into the dot of the i, then opens again as itself
      const op = sm(seg(t, s.tI, s.dur - 0.02));
      F.over = () => {
        if (op <= 0) {
          rmPx();
          rr(e.x, e.y, hw * 2, lerp(lidW * 2, e.R * 2, E.io(v)), lerp(lidW, e.R, E.io(v)));
          ctx.fillStyle = SP.ink;
          ctx.fill();
        } else rmEye(e.x, e.y, e.R, lk0, 1, op);
      };
    }
    if (B) {
      // it was standing there all along: it looks up at the eye and blinks when it does
      const bl = Math.sin(Math.PI * seg(t, s.tS - 0.05, s.tI + 0.05));
      F.bot = {
        x: B.x,
        yb: B.yb,
        pose: rmPose({ look: rmLookAt(B, e, 1), blink: 1 - 0.95 * bl, crouch: 0.04 + 0.12 * bl }),
        w: 1 - sm(seg(t, s.tI, s.dur)),
        under: true,
      };
    }
    return F;
  },
};
// which way the robot looks to see a screen point
function rmLookAt(B, p, k) {
  const e = rmS(B.x, B.yb - B.S * 1.2, B.L),
    dx = p.x - e[0],
    dy = p.y - e[1],
    d = Math.hypot(dx, dy) || 1;
  return [(dx / d) * k, (dy / d) * k];
}

/* ---- Lab: the page splits into two doors ---- */
const MOVE_LAB = {
  setup(dir) {
    const B = rmBot(),
      s = { B };
    s.x = B ? rmS(B.x, 0, B.L)[0] : W / 2;
    s.gMax = Math.max(s.x, W - s.x) + 4;
    if (dir > 0) {
      Object.assign(s, { tC: 0.07, tL: 0.21, tO: 0.26, tE: 0.74, dur: 0.8, formed: 0.74, land: 0.54 });
      s.cues = [
        [s.tL, 'thud', { v: 0.6 }],
        [s.tO, 'slide', { d: s.tE - s.tO, v: 0.5 }],
      ];
    } else {
      Object.assign(s, { tS: 0.36, tB: 0.47, dur: 0.6 });
      s.cues = [
        [0.04, 'slide', { d: 0.3, v: 0.45 }],
        [s.tS, 'slap', { v: 0.7 }],
        [s.tS + 0.01, 'thud', { v: 0.6 }],
        [s.tB, 'tick', { p: 0.8, v: 0.5 }],
      ];
    }
    return s;
  },
  // how far each door has gone from the seam, in screen pixels
  gap(t, s, dir) {
    if (dir > 0) return s.gMax * Math.pow(seg(t, s.tO, s.tE), 2.3);
    return t < s.tS ? s.gMax * (1 - Math.pow(seg(t, 0.04, s.tS), 2)) : 0;
  },
  page(t, s, dir) {
    const g = MOVE_LAB.gap(t, s, dir);
    return {
      kx: dir < 0 ? 9 * E.wobble(t - s.tS, 10, 34) : 0,
      ky: dir > 0 ? 6 * E.wobble(t - s.tL, 9, 30) : 0,
      // the page, drawn once and shown as two halves pulled apart
      own:
        g < 0.5
          ? null
          : (hide, params) => {
              renderTo(bufA, curN, { main: true, hide, params }, DF());
              ctx.setTransform(1, 0, 0, 1, 0, 0);
              const sx = Math.round(s.x * DPR),
                gp = g * DPR;
              if (sx > 0) ctx.drawImage(bufA, 0, 0, sx, cv.height, -gp, 0, sx, cv.height);
              if (sx < cv.width)
                ctx.drawImage(bufA, sx, 0, cv.width - sx, cv.height, sx + gp, 0, cv.width - sx, cv.height);
            },
    };
  },
  draw(t, s, dir, B) {
    const g = MOVE_LAB.gap(t, s, dir),
      F = { clip: g < 0.5 ? RM_NONE : rmBox([s.x - g, -2, s.x + g, H + 2, 0]) };
    if (dir < 0) F.content = 1 - sat(t / 0.08);
    if (!B) return F;
    if (dir > 0) {
      // the floor goes from under it: it hangs a moment, looks down, and drops through
      const tF = s.tO + Math.pow((B.S * K * 0.2) / s.gMax, 1 / 2.3) * (s.tE - s.tO);
      let b;
      if (t < tF) b = rmStamp(B, t, s.tC, s.tL, 0.3, { look: [0, 0.4] });
      else {
        const f = t - tF;
        b = {
          x: B.x,
          yb: B.yb + 0.5 * 9000 * f * f,
          pose: rmSpring(
            rmStamp(B, tF, s.tC, s.tL, 0.3, { look: [0, 0.4] }).pose,
            rmPose({
              crouch: 0,
              shadow: false,
              open: 1.2,
              look: [0, 1],
              tuck: 0.3 * sm(sat(f / 0.15)),
              sy: 1 + 0.08 * sat(f / 0.1),
              sx: 1 - 0.05 * sat(f / 0.1),
              ant: -0.3 * sat(f / 0.12),
              feet: [
                [B.S * 0.1, B.S * 0.08],
                [-B.S * 0.1, B.S * 0.08],
              ],
            }),
            f
          ),
        };
      }
      b.w = sm(seg(t, 0, 0.08));
      F.bot = b;
      return F;
    }
    // it springs up out of the floor as the doors close under it, and lands on its spot
    const y0 = rmP(0, H + B.S * K * 0.2, B.L)[1],
      b =
        t < s.tB
          ? {
              x: B.x,
              yb: rmArc(t, 0.1, s.tB, y0, B.yb, B.S * 0.9),
              pose: rmAir(seg(t, 0.1, s.tB), { look: [0, -0.3 + seg(t, 0.1, s.tB)], open: 1.1 }),
            }
          : { x: B.x, yb: B.yb, pose: rmLand(t - s.tB, 0.9, { look: [0, 0.2] }) };
    b.w = t < 0.1 ? 1 : 1 - sm(seg(t, s.tB + 0.04, s.dur));
    F.bot = t < 0.1 ? null : b;
    return F;
  },
};

/* ---- Chapter: the chip flips over into the card ---- */
const MOVE_CHAPTER = {
  setup(dir) {
    const s = { on: pageOf(curN) === 1 };
    if (s.on) {
      const G = mindGeo(),
        a = rmS(G.cx - G.cs / 2, G.cy - G.cs / 2),
        b = rmS(G.cx + G.cs / 2, G.cy + G.cs / 2);
      s.chip = [a[0], a[1], b[0], b[1], G.cs * 0.2 * K];
      s.G = G;
    } else s.chip = [W / 2 - 80, H / 2 - 80, W / 2 + 80, H / 2 + 80, 32];
    if (dir > 0) {
      Object.assign(s, { tC: 0.13, tM: 0.42, tE: 0.76, dur: 0.86, formed: 0.76, land: 0.66 });
      s.cues = [
        [0.02, 'creak', { v: 0.3 }],
        [s.tC, 'flick', { v: 0.5 }],
        [s.tM, 'whoosh', { d: s.tE - s.tM, v: 0.4 }],
        [s.tE, 'thud', { v: 0.6 }],
      ];
    } else {
      Object.assign(s, { tS: 0.28, tI: 0.42, dur: 0.6 });
      s.cues = [
        [0.03, 'whoosh', { d: 0.25, up: false, v: 0.3 }],
        [s.tI, 'clunk', { v: 0.6 }],
        [s.tI + 0.01, 'click', { v: 0.5 }],
      ];
    }
    return s;
  },
  // the chip is drawn over the room while it flips, and while the cartridge goes in (before that the card covers it)
  page: (t, s, dir) => ({ hide: s.on && (dir > 0 || t >= s.tS) ? ['hero'] : [] }),
  // the chip drawn over the room: where its middle goes, how big it is, how squashed
  chip(s, cx, cy, sc, sx, sy) {
    if (!s.on) return;
    const G = s.G,
      c = rmP(cx, cy);
    drawProp(curN, 'hero', { M: rmM(1), x: c[0], y: c[1], s: sc, sx, sy });
    return G;
  },
  draw(t, s, dir) {
    const C = s.chip,
      ccx = (C[0] + C[2]) / 2,
      ccy = (C[1] + C[3]) / 2,
      F = {};
    if (dir > 0) {
      // set: it sinks a little, then flips over as it rises to fill the screen
      const set = Math.sin(Math.PI * seg(t, 0, s.tC + 0.06)),
        f = E.io(seg(t, s.tC, s.tE)),
        th = Math.PI * sm(seg(t, s.tC, s.tE)),
        box = rmLerpBox(C, rmFull(), f),
        bx = (box[0] + box[2]) / 2,
        by = (box[1] + box[3]) / 2,
        cs = Math.abs(Math.cos(th));
      if (th < Math.PI / 2) {
        F.clip = RM_NONE;
        const sc = (box[2] - box[0]) / (C[2] - C[0]);
        F.over = () => MOVE_CHAPTER.chip(s, bx, by + set * 6, sc, cs * (1 + 0.05 * set), 1 - 0.07 * set);
      } else
        F.clip = rmBox([bx - ((box[2] - box[0]) / 2) * cs, box[1], bx + ((box[2] - box[0]) / 2) * cs, box[3], box[4]]);
      return F;
    }
    // into a cartridge over the chip, then down into it with a click
    const cw = (C[2] - C[0]) * 0.62,
      chh = (C[3] - C[1]) * 0.56,
      cart = [ccx - cw / 2, C[1] - chh, ccx + cw / 2, C[1] + 4, Math.min(14, cw * 0.1)],
      f = E.io(seg(t, 0.03, s.tS)),
      dn = E.i2(seg(t, s.tS, s.tI)),
      box = rmLerpBox(rmFull(), cart, f),
      sq = t > s.tI ? E.wobble(t - s.tI, 8, 26) * taper(t, s.dur, 0.08) : 0;
    // going in, the part inside the chip is hidden by it
    if (t > s.tS) {
      box[1] += dn * chh;
      box[3] = Math.min(box[3] + dn * chh, C[1] + 4);
    }
    F.content = 1 - sat(t / 0.08);
    F.clip = box[3] - box[1] < 1 ? RM_NONE : rmBox(box);
    if (s.on && t >= s.tS) F.over = () => MOVE_CHAPTER.chip(s, ccx, ccy + sq * 8, 1, 1 + 0.05 * sq, 1 - 0.08 * sq);
    return F;
  },
};

/* ---- Ending: a lap back over every stop, and the wake ---- */
const MOVE_ENDING = {
  setup(dir) {
    const B = rmBot(),
      s = { B };
    if (B) {
      const bx = rmS(B.x, 0, B.L)[0];
      s.go = bx > W / 2 ? -1 : 1; // off the way with the most to run
      s.edge = rmP(s.go < 0 ? -B.S * K * 1.6 : W + B.S * K * 1.6, 0, B.L)[0];
      // the ground under it: over the stops on Levels, the floor on the title
      if (B.j === 3) {
        const G = levelGeo();
        s.yAt = x => lvPt(G, clamp((x - G.x0) / (-2 * G.x0), 0, 1))[1] - G.R * 1.4 + 3;
      } else s.yAt = () => B.yb;
    }
    if (dir > 0) {
      Object.assign(s, { tG: 0.14, tE: 0.82, dur: 0.9, formed: 0.82, land: 0.7 });
      s.cues = [
        [0.02, 'creak', { v: 0.25 }],
        [s.tG, 'whoosh', { d: s.tE - s.tG, v: 0.5 }],
        [s.tG + 0.1, 'shimmer', { v: 0.35 }],
      ];
    } else {
      Object.assign(s, { tL: 0.34, tX: 0.54, dur: 0.6 });
      s.cues = [
        [0.06, 'whoosh', { d: 0.26, up: false, v: 0.35 }],
        [s.tL, 'boom', { v: 0.5 }],
        [s.tL + 0.01, 'thud', { v: 0.7 }],
      ];
    }
    return s;
  },
  // where the runner is, from 0 (on its stop) to 1 (past the edge): off fast, flat out after
  run(t, s) {
    const u = seg(t, s.tG, s.tE);
    return u < 0.22 ? (0.5 * u * u) / 0.22 / 0.89 : (u - 0.11) / 0.89;
  },
  page: (t, s, dir) => ({ ky: dir < 0 ? 12 * E.wobble(t - s.tL, 9, 30) : 0 }),
  draw(t, s, dir, B) {
    const F = {};
    if (dir > 0) {
      if (!B) {
        // no robot here: the wake comes across on its own
        const x = lerp(W + 40, -40, E.io(seg(t, 0.05, 0.7)));
        F.clip = rmBox([x, -2, W + 2, H + 2, 0]);
        return F;
      }
      const k = MOVE_ENDING.run(t, s),
        x = lerp(B.x, s.edge, k),
        yb = t < s.tG ? B.yb : s.yAt(x),
        S = B.S,
        // the wake: a trail that follows the ground it ran over, blunt at the robot's back and fanning out behind
        // it, wider and wider until it is all there is
        g = seg(t, s.tG + 0.03, s.tE),
        A = lerp(1.4, 9, g * g) + 260 * Math.pow(seg(t, s.tE - 0.24, s.tE), 2.4),
        mid = d => {
          const px = x - s.go * d;
          return rmS(px, s.yAt(clamp(px, Math.min(B.x, s.edge), Math.max(B.x, s.edge))) - S * 0.62, B.L);
        },
        up = [],
        dn = [];
      if (g > 0)
        for (let i = 0; i <= 28; i++) {
          const d = S * 0.42 + (Math.pow(i / 28, 1.6) * (W * 1.4)) / K,
            p = mid(d),
            w = A * Math.sqrt(Math.max(0, d * K - S * 0.42 * K));
          up.push([p[0], p[1] - w]);
          dn.unshift([p[0], p[1] + w]);
        }
      F.clip = g > 0 ? rmPoly([...up, ...dn]) : RM_NONE;
      let b;
      if (t < s.tG) b = { x: B.x, yb: B.yb, pose: rmCrouch(sm(t / s.tG), { look: [s.go, 0.1], rot: -0.1 * s.go }) };
      else {
        const g = gait(Math.abs(x - B.x), S * 1.6, 0.3, S * 0.22),
          push = Math.sin(Math.PI * sat((t - s.tG) / 0.2));
        b = {
          x,
          yb,
          pose: rmSpring(
            rmCrouch(1, { look: [s.go, 0.1], rot: -0.1 * s.go }),
            rmPose({
              lift: S * 0.1 * g.air,
              rot: s.go * (0.22 + 0.04 * g.down),
              sx: 1 + 0.04 * g.down - 0.05 * push,
              sy: 1 - 0.06 * g.down + 0.1 * push,
              crouch: 0.16 * g.down,
              tuck: 0.25 * g.air,
              squint: 0.4,
              look: [s.go, 0.1],
              ant: -0.4 * s.go,
              feet: g.feet.map(f => [f[0] * s.go, f[1]]),
            }),
            t - s.tG
          ),
        };
      }
      b.w = sm(seg(t, 0, 0.08));
      F.bot = b;
      return F;
    }
    F.content = 1 - sat(t / 0.08);
    // the blast: a hole from its feet out past every corner
    const c = B ? rmS(B.x, B.yb - B.S * 0.3, B.L) : [W / 2, H / 2],
      r = (rmFar(c[0], c[1]) + 20) * E.o4(seg(t, s.tL, s.tX));
    F.clip =
      r < 1
        ? rmBox(rmFull())
        : rmPoly(
            [[-2, -2], [W + 2, -2], [W + 2, H + 2], [-2, H + 2], [-2, -2], ...rmRing(c[0], c[1], r), [c[0] + r, c[1]]],
            true
          );
    if (!B) return F;
    const y0 = rmP(0, -B.S * K * 2.2, B.L)[1],
      b =
        t < s.tL
          ? {
              x: B.x,
              yb: lerp(y0, B.yb, Math.pow(seg(t, 0.08, s.tL), 2)),
              pose: rmAir(0.3 + 0.7 * seg(t, 0.08, s.tL), { look: [0, 0.8], open: 1.15 }),
            }
          : { x: B.x, yb: B.yb, pose: rmLand(t - s.tL, 1, { look: [0, 0.3] }) };
    b.w = t < 0.08 ? 1 : 1 - sm(seg(t, s.tL + 0.08, s.dur));
    F.bot = t < 0.08 ? null : b;
    return F;
  },
};

/* ---- reduced motion: a quick fade ---- */
const MOVE_FADE = {
  setup: dir => (dir > 0 ? { dur: 0.2, formed: 0.2, land: 0 } : { dur: 0.16 }),
  draw: (t, s, dir) => ({ op: dir > 0 ? sat(t / s.dur) : 1 - sat(t / s.dur) }),
};
const RMOVES = {
  how: MOVE_HOW,
  progress: MOVE_PROGRESS,
  learn: MOVE_LEARN,
  lab: MOVE_LAB,
  chapter: MOVE_CHAPTER,
  ending: MOVE_ENDING,
};

/* ---- playing them ---- */
// starts a room's move (How to play counts as a room here), in (dir 1) or out (dir -1). done runs once a room going
// out has gone
function rmPlay(el, name, dir, done) {
  if (rmv) rmEnd();
  const M = RM ? MOVE_FADE : RMOVES[name] || MOVE_FADE,
    s = M.setup(dir);
  rmv = { el, name, dir, t0: clock, s, M, rew: null, cue: 0, done };
  // the title's robot stops on the spot while a room is over it, and the course right by it sinks away
  if (dir > 0 && s.B && s.B.j === 0) {
    if (HM.stop < 0 && HM.away < 0) HM.away = clock;
    const Lay = homeLay(),
      k = Lay.k || 1;
    for (const o of HM.obs) {
      const x = Lay.RX + (o.cx - HM.x);
      if (!o.done && !o.gone && Math.abs(x - Lay.RX) < 150 * k) {
        o.done = true;
        o.goneT = clock;
      }
    }
  }
  if (dir > 0) {
    el.dataset.move = name;
    el.style.clipPath = M === MOVE_FADE ? '' : RM_NONE; // nothing shows until the move's first frame
    if (M === MOVE_FADE) el.style.opacity = '0';
    rmAnimsStart(el, s.land || 0);
  } else rmAnimsStop();
  rmCv.style.pointerEvents = 'auto';
}
// the move's own time: counting up, or, going back, from where it got to down to 0
function rmTime() {
  if (!rmv) return 0;
  if (!rmv.rew) return clock - rmv.t0;
  // it eases to a stop where it was and back, so going back never jumps, even from the fastest part of a move
  const R = rmv.rew;
  return R.tI * (1 - sm(sat((clock - R.t0) / R.d)));
}
// Esc or a click while a room is still coming in: it goes back the way it came, from wherever it had got to.
// Returns false if it is already all there (then it goes out with its own move)
function rmBack(done) {
  if (!rmv || rmv.dir < 0 || rmv.rew) return false;
  const t = clock - rmv.t0;
  if (t >= rmv.s.formed) return false;
  rmv.rew = { tI: t, t0: clock, d: clamp(t * 1.1, 0.22, 0.5) };
  rmv.done = done;
  sfx('whoosh', { d: rmv.rew.d, up: false, v: 0.25 });
  return true;
}
// a room is moving: in, out, or going back
const rmBusy = () => !!rmv;
// a room is up and nothing is moving: the page under it need not be drawn
const rmCovers = () => !rmv && (!!roomOn || how.on);
// before the page is drawn: what the move needs from it this frame
function rmPage() {
  // a move that has run its time ends before the page is drawn, so this frame is the page at rest
  if (rmv && (rmv.rew ? clock - rmv.rew.t0 >= rmv.rew.d : rmTime() >= rmv.s.dur)) rmEnd();
  const o = { on: !!rmv, hide: null, params: null, own: null, kx: 0, ky: 0 };
  if (!rmv) return o;
  const v = rmv,
    P = (v.M.page && v.M.page(rmTime(), v.s, v.dir)) || {};
  o.hide = asSet(P.hide);
  o.params = v.s.B ? Object.assign({}, RM_HIDE[v.s.B.j], P.params) : P.params || null;
  o.own = P.own || null;
  o.kx = P.kx || 0;
  o.ky = P.ky || 0;
  return o;
}
// after the page is drawn: the move's own drawing under and over the room, and the room's shape
function rmDraw() {
  if (rmA) rmAnimsTick();
  if (!rmv) {
    if (rmDirty) rmClear();
    return;
  }
  const v = rmv,
    s = v.s;
  // a page change has taken over (the transition bench does this): the room goes as it is
  if (TR) return rmEnd();
  const t = rmTime();
  if (v.rew ? clock - v.rew.t0 >= v.rew.d : t >= s.dur) return rmEnd();
  while (!v.rew && s.cues && v.cue < s.cues.length && s.cues[v.cue][0] <= t) {
    const c = s.cues[v.cue++];
    sfx(c[1], c[2] || {});
  }
  const B = s.B ? rmBot() : null,
    F = v.M.draw(t, s, v.dir, B) || {};
  ctx = mainCtx;
  try {
    if (F.under) F.under();
    if (F.bot && F.bot.under) rmDrawBot(B, F.bot);
  } finally {
    ctx.globalAlpha = 1;
  }
  rmClear();
  ctx = rmCtx;
  try {
    if (F.over) F.over();
    if (F.bot && !F.bot.under) rmDrawBot(B, F.bot);
    if (F.top) F.top();
  } finally {
    ctx.globalAlpha = 1;
    ctx = mainCtx;
  }
  rmDirty = true;
  const st = v.el.style;
  st.clipPath = F.clip || '';
  st.opacity = F.op === undefined ? '' : F.op.toFixed(3);
  // the room moves with any kick, so it stays on the shapes drawn for it
  st.transform = FX || FY ? `translate(${rpx(FX)}, ${rpx(FY)})` : '';
  const c = F.content === undefined ? '' : F.content.toFixed(3);
  for (const ch of v.el.children) if (ch.style.opacity !== c) ch.style.opacity = c;
  // once it is all there, clicks go to the room, not to the canvas over it
  if (v.dir > 0 && !v.rew && t >= s.formed) rmCv.style.pointerEvents = 'none';
}
// the move is over: the room is all there, or gone (then the title's robot sets off again and a waiting room opens)
function rmEnd() {
  const v = rmv;
  rmv = null;
  rmCv.style.pointerEvents = 'none';
  rmClear();
  const st = v.el.style;
  st.clipPath = st.opacity = st.transform = '';
  for (const ch of v.el.children) ch.style.opacity = '';
  if (v.dir > 0 && !v.rew) return;
  rmAnimsStop();
  // the title's robot sets off again (unless a page change is on its way: Start, after How to play)
  if (v.s.B && v.s.B.j === 0 && pageOf(curN) === 0 && !TR && HM.stop < 0 && HM.away >= 0 && HM.it > 0) {
    HM.resumeT = clock;
    HM.run0 = clock;
    HM.away = -1;
  }
  if (v.done) v.done();
  if (rmNext) {
    const n = rmNext;
    rmNext = null;
    n();
  }
}
// clears the canvas over the room (#roomfx), sized to the screen
function rmClear() {
  if (rmCv.width !== cv.width || rmCv.height !== cv.height) {
    rmCv.width = cv.width;
    rmCv.height = cv.height;
  } else if (rmDirty) {
    rmCtx.setTransform(1, 0, 0, 1, 0, 0);
    rmCtx.clearRect(0, 0, rmCv.width, rmCv.height);
  }
  rmDirty = false;
}
// a click on the canvas over a room while it is still coming in sends it back
rmCv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!rmv || rmv.dir < 0 || rmv.rew) return;
  if (rmv.el === howEl) closeHow();
  else closeRoom();
});

/* ---- the room's own rows ---- */
// The rows in a room come in with CSS animations (rooms.css), timed from the moment the move lets them (--land).
// They are held and stepped on the game's clock here, so they line up with the move, step with the tests, and go
// back with it if it goes back
function rmAnimsStart(el, land) {
  el.style.setProperty('--land', land.toFixed(3) + 's');
  el.classList.add('on');
  const list =
    typeof el.getAnimations === 'function'
      ? el
          .getAnimations({ subtree: true })
          .filter(
            a =>
              typeof CSSAnimation !== 'undefined' &&
              a instanceof CSSAnimation &&
              isFinite(a.effect.getComputedTiming().endTime)
          )
      : [];
  list.forEach(a => a.pause());
  rmA = { el, list, t0: clock, end: Math.max(0, ...list.map(a => a.effect.getComputedTiming().endTime)) / 1000 };
  rmAnimsTick();
}
function rmAnimsTick() {
  const t = rmv && rmv.el === rmA.el && rmv.dir > 0 ? rmTime() : clock - rmA.t0;
  for (const a of rmA.list) a.currentTime = Math.max(0, t) * 1000;
  if (t > rmA.end + 0.05 && !(rmv && rmv.el === rmA.el)) rmAnimsStop();
}
// lets them go: they are at their ends by now (or the room is going), so nothing shows a change
function rmAnimsStop() {
  if (!rmA) return;
  for (const a of rmA.list) a.finish();
  rmA = null;
}
