'use strict';

/* ---- Test to Home (the H key): the robot clocks out.
   The run stops. The robot turns to face you and squats, then springs up and at you. Its kick sends the test page
   dropping away under it like a sheet, and the title screen is right there behind, waiting. The robot grows from its
   little course size to the title's as it comes, tucks its legs over the top, reaches down and lands on the title's own
   spot with a thump. Then it is the title's robot, standing, and it sets off running again. ---- */
const HOMEWARD = {
  name: 'home',
  needA: true,
  needB: true,
  holds: [[0, 9]], // the run stops where it is
  keepCam: true, // and the camera stays, so the robot leaves from exactly where it was
  hideA: ['hopper', 'brain'],
  // the title's robot is in the air until it lands
  hideB: (t, s) => (!s || t < s.tL ? ['hero', 'over', 'hint'] : []),
  // the title's robot is stood still while this plays; it runs again once the page is live
  events: [
    [
      0,
      () => {
        if (HM.stop < 0) HM.away = clock;
      },
    ],
  ],
  paramsB: (t, s) => (s && t >= s.tL ? hwLanded(t, s) : null),
  setup() {
    const G = homeGeo(),
      Lay = homeLay(),
      b0 = testBotNow(),
      Hd = H / K,
      tA = 0.18,
      tL = 0.7,
      y0 = b0.y - (b0.pose.lift || 0),
      y1 = Lay.GY,
      P = Lay.panel;
    // the jump is at you, so it is worked out in depth: the robot goes from where it is on the course to the title's
    // spot, nearer, at a steady speed, with gravity on the way. Seen from here it rises nearly straight up and then
    // rushes in, growing faster the closer it gets
    const Z0 = 1 / b0.S,
      Z1 = 1 / G.hs,
      at = (u, h) => {
        const Z = lerp(Z0, Z1, u);
        return [lerp(b0.x * Z0, G.hx * Z1, u) / Z, (lerp(y0 * Z0, y1 * Z1, u) - 4 * h * u * (1 - u)) / Z, 1 / Z];
      };
    // as high a jump as it can take without its dark body crossing the dark Wiring panel
    const clear = h => {
      for (let u = 0; u <= 1; u += 0.02) {
        const [x, y, S] = at(u, h);
        if (x + S * 0.6 > P.x - 16 && x - S * 0.6 < P.x + P.w + 16 && y - S * 1.68 < P.y + P.h + 18) return false;
      }
      return true;
    };
    let hJ = Hd * 0.2 * Z0;
    while (hJ > 0 && !clear(hJ)) hJ -= 0.02;
    const path = u => at(u, Math.max(0, hJ));
    // the page falls from rest with gravity, kicked off by the jump, and is gone just before the landing
    const tF = tA - 0.02,
      g = (2 * Hd * 1.12) / Math.pow(tL - 0.04 - tF, 2);
    const cues = [
      [0, 'blip', { p: 1.2 }],
      [0.03, 'creak', { v: 0.3 }],
      [tA, 'boing', { p: 1.1, v: 0.5 }],
      [tA + 0.02, 'whoosh', { d: tL - tA, at: 0.6, up: false, v: 0.45 }],
      [tL, 'thud', { v: 0.95 }],
    ];
    return { G, Lay, b0, Hd, tA, tL, path, tF, g, cues, dur: tL + 0.52, kickAt: tL };
  },
  // where the robot is, how big, and how it stands, until it lands
  bot(t, s) {
    const b0 = s.b0,
      feet = [
        [0, 0],
        [0, 0],
      ];
    if (t < s.tA) {
      // it stops, turns to you and squats, looking up at where it is going. The squat is still sinking when it
      // springs, so the jump comes out of it instead of after a pause at the bottom.
      const e = E.io(0.82 * seg(t, 0, s.tA)) / E.io(0.82);
      return {
        x: b0.x,
        y: b0.y,
        S: b0.S,
        pose: poseMix(
          b0.pose,
          { look: [0.25, -0.6], open: 1.15, crouch: 0.66, sx: 1.13, sy: 0.83, rot: 0, lift: 0, ant: 0.25, feet },
          e
        ),
      };
    }
    // in the air
    const u = seg(t, s.tA, s.tL),
      dir = s.G.hx >= b0.x ? 1 : -1,
      [x, y, S] = s.path(u),
      st = Math.exp(-((t - s.tA) / 0.08)), // stretched as it leaves, back to square in a moment
      tk = Math.sin(Math.PI * seg(u, 0.08, 0.86)), // legs tucked over the top, then reaching down for the floor
      reach = sat((u - 0.78) / 0.22);
    return {
      x,
      y,
      S,
      pose: Object.assign({}, b0.pose, {
        // the antenna whips back on take-off and wobbles out
        ant: -0.6 * st + 0.2 * E.wobble(t - s.tA - 0.05, 7, 10),
        // it looks right at you on the way up, then down at its spot
        look: lerpDir([0.1, -0.2], [0, 0.15], E.io(seg(u, 0.45, 0.95))),
        open: lerp(1.2, 1, reach),
        blink: 1,
        crouch: 0,
        lift: 0,
        sx: 1 - 0.12 * st - 0.04 * reach * (1 - reach) * 4,
        sy: 1 + 0.17 * st + 0.06 * reach * (1 - reach) * 4,
        tuck: 0.85 * tk,
        rot: 0.16 * dir * Math.sin(Math.PI * seg(u, 0, 0.9)),
        flail: false,
        shadow: false,
        dust: 0,
        feet,
      }),
    };
  },
  draw(t, A, B, s) {
    // the knock of the landing: one quick dip that eases back, with no bounce after it (a bounce stops and starts,
    // which on a small screen moves a pixel, stops, and moves again)
    const u = t - s.tL,
      knock = u <= 0 ? 0 : 1.9 * (1 - Math.exp(-60 * u)) * Math.exp(-11 * u);
    frame(0, 14 * knock * taper(t, s.dur, 0.25));
    // the title screen, waiting under the test
    fillAll(B.bg);
    css();
    ctx.drawImage(B.buf, 0, 0, W, H);
    // the brain panel has done its job: it fades as the robot squats, so the dark robot never crosses a dark panel
    const kb = 1 - E.io(seg(t, 0.02, 0.26));
    // the test drops away like a sheet, tipping as it goes
    const ft = Math.max(0, t - s.tF),
      dy = 0.5 * s.g * ft * ft;
    if (dy < s.Hd * 1.2) {
      const tip = 0.08 * sat(dy / s.Hd);
      css();
      ctx.save();
      ctx.translate(0, H + dy * K);
      ctx.rotate(tip);
      ctx.drawImage(A.buf, 0, -H, W, H);
      ctx.restore();
      if (kb > 0.002) fadeParts(A.n, [[['brain'], kb, dy]], DF());
    }
    // the robot, until the title's own takes over on landing
    if (t < s.tL) {
      const b = this.bot(t, s);
      setM(DF());
      drawBot(b.x, b.y, b.S, b.pose);
    }
  },
};
// the robot as the title draws it, from the landing on: a squash, dust, and it stands up into its own pose
function hwLanded(t, s) {
  const lt = t - s.tL,
    Ld = landing(lt, 0.95);
  return {
    hold: 1 - E.io(seg(t, s.tL + 0.2, s.dur)),
    look: [0, 0.15],
    blink: 1,
    pose: Object.assign({}, HOME_REST, {
      lift: 0,
      rot: 0,
      x: 0,
      sx: 1 + (Ld ? 0.2 * Ld.sq : 0),
      sy: 1 - (Ld ? 0.28 * Ld.sq : 0),
      crouch: 0.04 + (Ld ? 0.6 * Ld.cr : 0),
      dust: lt < 0.45 ? lt / 0.45 : 0,
      feet: [
        [0, 0],
        [0, 0],
      ],
    }),
  };
}
