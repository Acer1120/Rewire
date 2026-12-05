'use strict';

/* ============================================================ the title screen: a live test bench
   The robot's rules are open in a panel; under it the robot runs an endless course, doing exactly what those rules say.
   The game's opening snaps the wires into the panel, then the spike wire pops out, so the robot crashes on every spike.
   Drag that plug onto HOP and it clears everything. That is the whole app, on the first screen.
   This file has the title's state (HM), its layout, how it starts (homeOpen), plugging wires in, and the page itself.
   The robot's run is in 06-home-runner.js and the Wiring panel in 06-home-wiring.js. */
// the things on the title's course, round and round, HGAP page units apart
const HSEQ = ['spike', 'bar', 'spike', 'gap', 'bug', 'spike', 'bar', 'bug', 'gap', 'spike'];
// HV: the robot's running speed (page units a second). HREV(i): when wire i slides into the panel in the opening
const HV = 290,
  HFALL = 5.4, // the plug works loose on the first hard landing, or this long after the robot first sets off
  HREV = i => 0.12 + i * 0.1,
  HWIRED = () => HREV(3) + 0.7, // the last wire is in
  HGO = 0.45, // the robot sets off this long after it is fully wired
  HWIGGLE = 0.38, // how long the plug wiggles in its pin before it pops out
  HGAP = 520;
// the title's state: the panel's wiring (wire: the pin each sensor's plug is in, -1 loose), a plug in the hand (drag)
// or picked (sel), the opening (it: when it began), the run (x along the course, v speed, obs the things on it, crash),
// and when each little thing last happened, so it can be drawn from the clock
const HM = {
  wire: [0, 1, 2, 3],
  sel: -1,
  drag: null,
  rel: [null, null, null, null],
  it: -1,
  introDone: false,
  fell: false,
  run0: -1,
  built: false, // the game's opening built the title in front of you, so the title's own opening is skipped
  go1: -1, // when it first sets off: it gets set for that one, and the spike plug is loose a few seconds after
  x: 0,
  obs: [],
  n: 0,
  crash: null,
  respawnT: -9,
  resumeT: -9, // when it set off again on coming back to the title
  away: -1, // when it stopped because you went into Settings from the title (it sets off again when you come back)
  streak: 0,
  cases: 0,
  stop: -1,
  sig: [-9, -9, -9, -9],
  pinT: [-9, -9, -9, -9],
  firstCrash: -1,
  seenHint: false,
  fixedT: -1,
  // the Wiring panel's own animation: when the plug fell out, when a pulse reached a loose plug, the rule on its reels,
  // and when everything first came good
  fallT: -9,
  wiggleT: -9,
  jarT: -9, // the landing that shook the panel
  oopsT: -9, // the robot noticing the plug fall out
  joyT: -9, // the robot pleased to be fixed
  spark: [-9, -9, -9, -9], // when a pulse last got to each loose plug's bare end
  plugT: [-9, -9, -9, -9], // when each wire was last plugged in: a pulse runs down it to try it
  rule: null, // the last rule that fired: { t, s, m } (sensor and move reel entries) and where the reels were (s0, m0)
  goodT: -9,
};
// where everything on the title goes for this screen: the title (size, tY), the lines under it, Start (btnY), the floor
// (GY), the robot (RX, RS its size, k its scale), and the Wiring panel's box. Two layouts: landscape and portrait
function homeLay() {
  const hw = W / 2 / K,
    hv = H / 2 / K,
    ig = iconGeo();
  if (!PORT) {
    // the kicker over the title sits clear of the Levels / Lab / Progress / Learn links (#nav in rooms.css)
    const size = fit('Rewire', 650, 300, BIG),
      navB = clamp(H * 0.034, 14, 34) + clamp(Math.min(W, H) * 0.018, 14, 17) * 2.6 + 4,
      py0 = Math.max(-315, -hv + 135, (navB + 24) / K - hv + size * 0.325 + 12),
      tY = py0 + size * 0.715,
      GY0 = Math.max(330, hv - 120),
      // the robot's antenna reaches this far above the floor, and wants this much air under the panel
      reach = 172 * 1.6 + 56;
    let py = py0,
      ph = clamp(GY0 - 330 - py0, 286, 318),
      GY = GY0;
    // a short screen (a phone on its side) pushes the title down under the links, and the panel with it, onto the
    // robot's head: the panel lifts as far as it needs to (but no higher than the kicker's line, and clear of the links
    // and the settings icon), and the floor drops a little if that is still not enough
    if (py0 + ph > GY0 - reach + 32) {
      py = Math.min(
        py0,
        Math.max(
          py0 - size * 0.325 - lblPx(16) * 0.72,
          (navB + 14) / K - hv,
          ig.y + 1.5 * (ig.bh + ig.gap) + ig.bh / 2 + 30,
          GY0 - reach - ph
        )
      );
      GY = Math.max(GY0, Math.min(hv - 90, py + ph + reach));
      ph = clamp(GY - reach - py, 250, ph);
    }
    return {
      hw,
      hv,
      x0: -730, // the same left column as every other page, and the HTML over them
      size,
      tY,
      tagY: tY + 80,
      subY: tY + 126,
      btnY: tY + 180,
      GY,
      RX: 300,
      RS: 172,
      k: 172 / 140,
      jump: 1,
      panel: { x: 70, y: py, w: 650, h: ph },
      top: ig.y,
      mono: 15,
    };
  }
  const short = hv < 860,
    size = fit('Rewire', 784, 300, BIG),
    top = ig.y,
    // the title clears the links over it (#nav), the i's eye included
    navB = clamp(H * 0.034, 14, 34) + clamp(Math.min(W, H) * 0.018, 14, 17) * 2.6 + 4,
    tY = Math.max(top + 64, (navB + 12) / K - hv + size * 0.1) + size * 0.715,
    tagY = tY + 96,
    subY = tagY + 60;
  const GY = hv - (short ? 250 : 300),
    py = tagY + (short ? 116 : 160),
    ph = clamp(GY - 460 - py, 250, 470);
  return {
    hw,
    hv,
    x0: -392,
    size,
    tY,
    tagY,
    subY,
    btnY: GY + (short ? 112 : 128),
    GY,
    RX: -140,
    RS: 186,
    k: 186 / 140,
    jump: 186 / 140,
    panel: { x: -392, y: py, w: 784, h: ph },
    top,
    mono: Math.min(26, ph * 0.06),
  };
}
// the robot at rest: where every transition expects it
const homeGeo = () => {
  const L = homeLay(),
    S = L.RS;
  return { hx: L.RX, hy: L.GY - S * BOT_LEG - S / 2, hs: S, er: S * 0.23, ey: -S * 0.06 };
};
// the Wiring panel's parts: the rule along the top, then a row per sensor with its tag on the left, its wire, and the
// chip's pins down the right. One margin (m) all round
function panelGeo(Lay) {
  const p = Lay.panel,
    m = PORT ? 30 : 26,
    head = PORT ? Math.min(84, p.h * 0.2) : 62,
    rows = (p.h - head - m) / 4,
    cw = Math.min(PORT ? 250 : 178, p.w * 0.3),
    tw = Math.min(PORT ? 214 : 164, p.w * 0.26);
  const tagH = Math.min(PORT ? 58 : 42, rows * 0.72),
    ys = [0, 1, 2, 3].map(i => p.y + head + rows * (i + 0.5)),
    chip = { x: p.x + p.w - m - cw, y: p.y + head - 4, w: cw, h: p.h - head - m + 8 };
  return {
    p,
    head,
    rows,
    ys,
    tagX: p.x + m,
    tagW: tw,
    tagH,
    portX: p.x + m + tw + 9,
    chip,
    pinX: chip.x,
    sock: PORT ? 15 : 11, // how far a pin's socket sticks out of the chip
  };
}
// where a loose plug hangs: just out from its tag and down a little, swaying. It swings out when a pulse runs out of
// it, and harder when the robot crashes for want of it, lifting a little as it swings like a weight on a string
function plugRest(PG, i) {
  const last = wpLast(i),
    ce = last && last.res === 'crash' ? clock - last.crashT : -1,
    kick = RM ? 0 : (PORT ? 13 : 10) * E.wobble(clock - HM.spark[i], 4.5, 11) + (PORT ? 22 : 17) * E.wobble(ce, 3.2, 9);
  return [
    PG.portX + (PORT ? 84 : 66) + 6 * Math.sin(clock * 1.2 + i * 2) + kick,
    PG.ys[i] + PG.rows * 0.6 + 3 * Math.sin(clock * 2 + i) - 0.3 * Math.abs(kick),
  ];
}
// where each wire's plug is right now
function plugPos(PG, i) {
  const j = HM.wire[i],
    rest = j >= 0 ? [PG.pinX - PG.sock, PG.ys[j]] : plugRest(PG, i);
  if (HM.drag && HM.drag.i === i && HM.drag.live) return { p: [HM.drag.x, HM.drag.y], on: false };
  const r = HM.rel[i];
  if (r) {
    const v = clock - r.t0;
    if (v > 2.2) HM.rel[i] = null;
    else {
      const k = r.snap ? 1 - E.o4(sat(v / 0.16)) : Math.exp(-4.4 * v) * Math.cos(8.6 * v);
      return {
        p: [rest[0] + (r.p[0] - rest[0]) * k, rest[1] + (r.p[1] - rest[1]) * k],
        on: j >= 0 && (r.snap ? v > 0.16 : false),
      };
    }
  }
  return { p: rest, on: j >= 0 };
}
// the title's own opening: the four wires slide into the panel one by one, then the robot sets off. The game opens
// with START instead (homeOpen); this is for a title shown without it (the tests and the bench settling on it)
function homeIntroStart() {
  HM.it = clock;
  HM.built = false;
  HM.wire = [0, 1, 2, 3];
  HM.run0 = HM.go1 = RM ? clock : clock + HWIRED() + HGO;
  if (RM) {
    HM.introDone = true;
    HM.fell = true;
    HM.wire[0] = -1;
    return;
  }
  [0, 1, 2, 3].forEach(i =>
    tw({ delay: HREV(i) + 0.7, d: 0 }).then(() => {
      if (pageOf(curN) === 0) sfx('clunk', { p: 1 + 0.1 * i, v: 0.4 });
    })
  );
}
// the title as the game's opening (START, 19-transition-start.js) leaves it at time end: a fresh course, every wire
// in, the title's own opening skipped (built: START builds the page in front of you instead), and the robot standing
// still until it sets off a moment after. With reduced motion the spike plug is out from the start
function homeOpen(end) {
  const n4 = v => [v, v, v, v];
  Object.assign(HM, {
    wire: [0, 1, 2, 3],
    sel: -1,
    drag: null,
    rel: n4(null),
    it: end,
    built: true,
    introDone: RM,
    fell: RM,
    x: 0,
    v: 0,
    obs: [],
    n: 0,
    crash: null,
    respawnT: -9,
    resumeT: -9,
    away: -1,
    stop: -1,
    streak: 0,
    cases: 0,
    sig: n4(-9),
    pinT: n4(-9),
    firstCrash: -1,
    fixedT: -1,
    fallT: -9,
    wiggleT: -9,
    jarT: -9,
    oopsT: -9,
    joyT: -9,
    spark: n4(-9),
    plugT: n4(-9),
    rule: null,
    goodT: -9,
  });
  if (RM) HM.wire[0] = -1;
  HM.run0 = HM.go1 = end + (RM ? 0 : HGO);
}
// the spike plug, shaken loose: it wiggles in its pin for a moment, then pops out and drops to hang from its tag, and
// the robot looks up
function homeWorkLoose() {
  if (HM.wiggleT > 0 || HM.wire[0] !== 0 || HM.drag) return;
  HM.wiggleT = clock;
  tw({ delay: HWIGGLE, d: 0 }).then(() => {
    if (HM.wire[0] === 0 && !HM.drag) {
      const PG = panelGeo(homeLay());
      HM.wire[0] = -1;
      HM.rel[0] = { t0: clock, p: [PG.pinX - PG.sock, PG.ys[0]] };
      HM.fallT = clock;
      HM.oopsT = clock + 0.12;
      if (pageOf(curN) === 0) {
        sfx('pop', { p: 0.6, v: 0.6 });
        sfx('twang');
      }
    }
    HM.fell = true;
    tw({ delay: 1.4, d: 0 }).then(() => (HM.introDone = true));
  });
}
// Start pressed on the title: the robot stops, then How to play opens the first time, or the level starts
function homeStart() {
  if (busy || !loaded || pageOf(curN) !== 0 || HM.stop >= 0) return;
  if (HM.crash) {
    HM.crash.o.done = true;
    HM.crash.o.gone = true;
    HM.crash = null;
  }
  HM.stop = clock;
  sfx('whoosh', { d: 0.3, v: 0.25 });
  // it settles onto both feet over 0.3 s (homePose); what comes next starts once it stands still
  tw({ delay: 0.34, d: 0 }).then(() => {
    if (pageOf(curN) !== 0 || busy) return;
    if (!game.seenTut) showHow(true);
    else fwd();
  });
}
// plugging on the title: drag a plug to a pin, or tap a plug then a pin. Plugs wire i into pin j (-1: pulls it out);
// a plug already in that pin swaps over
function homePlug(i, j) {
  const from = HM.wire[i],
    PG = panelGeo(homeLay()),
    at = plugPos(PG, i).p;
  if (j < 0) {
    if (from >= 0) {
      HM.wire[i] = -1;
      HM.rel[i] = { t0: clock, p: at };
      sfx('twang');
    } else HM.rel[i] = { t0: clock, p: at };
  } else if (from !== j) {
    const k = HM.wire.indexOf(j);
    if (k >= 0 && k !== i) {
      const kp = plugPos(PG, k).p;
      HM.wire[k] = from;
      HM.rel[k] = { t0: clock, p: kp, snap: from >= 0 };
    }
    HM.wire[i] = j;
    HM.rel[i] = { t0: clock, p: at, snap: true };
    HM.plugT[i] = clock;
    sfx('clunk', { p: 1.1 + 0.1 * j, v: 0.7 });
    HM.streak = 0;
    if (!HM.wire.includes(-1) && HM.fixedT < 0) HM.fixedT = clock;
    if (!HM.wire.includes(-1)) HM.joyT = clock;
  } else HM.rel[i] = { t0: clock, p: at, snap: true };
  // the rule you just made (or unmade) rolls into the panel's header
  if (from !== j) {
    const r0 = HM.rule;
    HM.rule = { t: clock, s: i, m: j >= 0 ? j : 4, s0: r0 ? r0.s : i, m0: r0 ? r0.m : 0, first: !r0 };
  }
  HM.sel = -1;
  HM.seenHint = true;
}
// the pin on the panel nearest (x, y) in page units, if it is close enough to take a plug (-1 if none)
const pinNearHome = (x, y) => {
  const PG = panelGeo(homeLay());
  let best = -1,
    bd = PORT ? 90 : 64;
  PG.ys.forEach((py, j) => {
    const d = Math.hypot(PG.pinX - x, py - y);
    if (d < bd) {
      bd = d;
      best = j;
    }
  });
  return best;
};

// the title's words, buttons and panel come in one after another once the opening has played: each rises a little way
// and fades up, d seconds after the first. Before the opening has finished they are not there yet; after, they stay put
function titleRise(d) {
  if (HM.it < 0) return 0;
  if (RM || HM.built) return 1;
  return E.o4(sat((clock - HM.it - d) / 0.62));
}
// draws fn risen in by titleRise(d)
function risen(d, fn) {
  const e = titleRise(d);
  if (e <= 0.001) return;
  if (e >= 1) return fn();
  ctx.save();
  ctx.globalAlpha *= sat(e * 1.8);
  ctx.translate(0, 34 * (1 - e));
  fn();
  ctx.restore();
}

// the title page: what it draws, as parts for the renderer (see 12-renderer.js)
const home = {
  name: 'home',
  live: true,
  bg: SP.light,
  chrome: SP.ink,
  title: ['Rewire'],
  build(a) {
    const Lay = homeLay(),
      G = homeGeo(),
      PG = panelGeo(Lay),
      S = Lay.RS,
      P = homePose(Lay),
      started = doneCount() > 0 || game.cur > 0;
    // how far each wire has slid into the panel (the game's opening plugs them in itself: its rv)
    const tI = HM.it < 0 ? 0 : clock - HM.it,
      done = HM.introDone || HM.built,
      RV = a.q(
        'rv',
        [0, 1, 2, 3].map(i => (done ? 1 : HM.it < 0 ? 0 : E.io(sat((tI - HREV(i)) / 0.7))))
      );
    const loose = HM.wire.map((w, i) => (w < 0 ? i : -1)).filter(i => i >= 0),
      allGood = !loose.length && HM.streak >= 3;
    // the robot looks where the action is: at the thing ahead, at the plug in your hand, or at you
    let look0 = [clamp(smx * 1.15, -1, 1), clamp(smy * 1.15, -1, 1)];
    const ahead = HM.obs.find(q => !q.done && q.cx - HM.x < 420 && q.cx - HM.x > -40);
    if (HM.drag && HM.drag.live) {
      const dx = HM.drag.x - G.hx,
        dy = HM.drag.y - (G.hy + G.ey),
        d = Math.hypot(dx, dy) || 1;
      look0 = [dx / d, dy / d];
    } else if (HM.it > 0 && clock < HM.run0)
      look0 = [-0.15, -1]; // watching its wires go in
    else if (clock - HM.oopsT > 0 && clock - HM.oopsT < 1.1)
      look0 = [-0.2, -1]; // what was that?
    else if (clock - HM.joyT > 0 && clock - HM.joyT < 0.9)
      look0 = [-0.15, -1]; // fixed!
    else if (P.look && HM.stop < 0) look0 = P.look;
    else if (ahead && HM.stop < 0) look0 = [1, 0.35];
    if (HM.stop >= 0) look0 = [0, 0];
    // a page change may hold the robot to a look and pose of its own (diving into its eye, it faces the camera);
    // hold says how strongly, so it can ease in and out of that rather than switch
    const hold = a.q('hold', 1),
      lookL = P.dizzy ? look0 : follow('hlook', look0, 24),
      lookQ = a.q('look', lookL),
      look = lerpPt(lookL, lookQ, hold),
      bl = lerp(blinkAt(clock, 0), a.q('blink', 1), hold),
      openL = (P.open || 1) + 0.12 * Math.sin(Math.PI * sat((clock - HM.stop) / 0.35)) * (HM.stop >= 0 ? 1 : 0),
      open = lerp(openL, a.q('open', openL), hold),
      lensL = a.q('lensL', true);
    const lamp =
      HM.stop >= 0 || allGood
        ? SP.white
        : loose.length && HM.fell
          ? Math.sin(clock * 5.2) > 0
            ? SP.red
            : '#5A1D18'
          : HM.built || tI > HREV(3) + 0.7
            ? SP.white
            : '#3A3A38';

    // ---- the course: ground, pits, posts, spikes and bugs (the bars' beams go over the robot, so they come later)
    a.prop('course', 1, { x: 0, y: Lay.GY }, () => drawHomeCourse(Lay));
    // ---- the panel: the robot's rules, live
    if (allGood && HM.goodT < HM.fixedT) HM.goodT = clock;
    a.prop('panel', 0.97, { x: PG.p.x + PG.p.w / 2, y: PG.p.y + PG.p.h / 2 }, () =>
      drawWiringPanel(Lay, PG, { RV, tI, loose, allGood, look, P, tags: a.q('tags', null) })
    );
    PG.ys.forEach((y, i) => {
      const e = plugPos(PG, i).p;
      a.hit('hp' + i, e[0] - 30, e[1] - 26, 52, 52);
    });
    PG.ys.forEach((y, j) => a.hit('hpin' + j, PG.pinX - 26, y - PG.rows / 2, PG.chip.w * 0.7, PG.rows));
    // the robot (it is the hero: press it to go on, like Start). Where you can press it (tx, ty) rides along with it
    // when it jumps or is knocked back, and is a little wider than it, so a click on the robot always lands
    a.hero({
      x: G.hx,
      y: G.hy,
      tx: G.hx + (P.x || 0),
      ty: G.hy - (P.lift || 0),
      r: S * 0.85,
      hr: S / 2,
      sq: 27.2,
      draw: () => {
        // a page change can lean the antenna (ant) and set the lamp and the lights under the eye (lamp, lights)
        const ant = sprung(
            'home',
            -0.28 * clamp((HM.v || 0) / HV, 0, 1) - 1.25 * P.duck + 0.05 * Math.sin(clock * 1.7) + a.q('ant', 0),
            P.lift
          ),
          lq = a.q('lights', null),
          lights = homeLights(tI).map((l, i) => (lq ? lerp(l, lq[i], hold) : l));
        drawBot(
          G.hx,
          Lay.GY,
          S,
          Object.assign(
            {},
            P,
            {
              look,
              blink: bl,
              open,
              lens: lensL,
              lamp: hold > 0.5 ? a.q('lamp', lamp) : lamp,
              ant,
              lights,
              lift: P.lift + S * 0.2 * Math.sin(Math.PI * sat((clock - HM.joyT) / 0.45)),
              squint: Math.max(P.squint || 0, 0.45 * Math.sin(Math.PI * sat((clock - HM.joyT) / 0.9))),
            },
            heldPose(P, a.q('pose', null), hold)
          )
        );
        if (HM.stop >= 0) {
          const u = (clock - HM.stop) / 0.5;
          if (u < 1) ring(G.hx, G.hy, S * (0.6 + 1.2 * E.o4(u)), 8 * (1 - u), rgba(SP.blue, 1 - u));
        }
      },
    });
    // over the robot: the bars' beams, the zap, and the rule it just used
    a.prop('over', 0.99, { x: Lay.RX, y: Lay.GY }, () => drawHomeOver(Lay, S, P));
    // a nudge after the first crash: which plug, and where it goes
    if (HM.firstCrash > 0 && !HM.seenHint && HM.wire[0] < 0 && HM.stop < 0) {
      const k = sat((clock - HM.firstCrash - 0.9) / 0.5);
      if (k > 0)
        a.prop('hint', 0.96, { x: 0, y: 0 }, () => {
          const e = plugPos(PG, 0).p,
            tgt = [PG.pinX - 14, PG.ys[0]],
            fs = Lay.mono;
          ctx.globalAlpha = k;
          ctx.setLineDash([2, 10]);
          ctx.lineDashOffset = -clock * 26;
          ctx.strokeStyle = 'rgba(236,236,232,.75)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(e[0] + 20, e[1] - 8);
          ctx.quadraticCurveTo((e[0] + tgt[0]) / 2, Math.min(e[1], tgt[1]) - PG.rows * 0.7, tgt[0], tgt[1] - 4);
          ctx.stroke();
          ctx.setLineDash([]);
          // a ghost of the plug, flying the way to go
          const g = (clock * 0.55) % 1,
            at = v => [
              lerp(e[0], tgt[0], E.io(v)),
              lerp(e[1], tgt[1], E.io(v)) - Math.sin(Math.PI * v) * PG.rows * 0.55,
            ],
            q = at(g),
            q1 = at(Math.min(1, g + 0.02));
          ctx.globalAlpha = k * 0.6 * sat(g * 6) * (1 - Math.max(0, g - 0.8) * 5);
          plugHead(q[0], q[1], g > 0.97 ? 0 : Math.atan2(q1[1] - q[1], q1[0] - q[0]), SP.blue, PORT ? 12 : 10, 1);
          ctx.globalAlpha = k;
          ctx.save();
          ctx.translate(PG.p.x + 28, PG.p.y + PG.p.h + fs * 2.1);
          ctx.rotate(-Math.PI / 2);
          arrowR(0, 0, fs * 0.55, SP.blue, fs * 0.16);
          ctx.restore();
          lbl('Drag it onto Hop', PG.p.x + 28 + fs * 1.1, PG.p.y + PG.p.h + fs * 2.4, SP.blue, { size: fs });
          ctx.globalAlpha = 1;
        });
    }

    // ---- the words
    setIcon(a, SP.ink);
    const size = Lay.size * a.big;
    a.letterFx = (i, sz) => {
      let dy = 0,
        rot = 0;
      const t0 = clock - (st.hopT[i] === undefined ? -9 : st.hopT[i]);
      if (t0 < 0.4) {
        const u = t0 / 0.4;
        dy = -sz * 0.2 * 4 * u * (1 - u);
      }
      for (const j of [i - 1, i + 1]) {
        if (j < 0 || j > 5) continue;
        const tj = clock - (st.hopT[j] === undefined ? -9 : st.hopT[j]);
        if (tj < 0.8) rot += (i - j) * 0.12 * E.wobble(tj, 6, 14);
      }
      return dy || rot ? { dy, rot } : null;
    };
    // the dot of the i in Rewire is an eye of its own. It watches the robot, follows a plug you are holding, glances
    // at the spike plug when it pops out, and winces when the robot crashes
    a.iEye = (x, y, r) => {
      const R = r * 1.3,
        oo = clock - HM.oopsT,
        at =
          HM.drag && HM.drag.live
            ? [HM.drag.x, HM.drag.y]
            : oo > 0 && oo < 1.1
              ? plugPos(PG, 0).p
              : [G.hx, G.hy + (G.ey || 0) - P.lift],
        dx = at[0] - x,
        dy = at[1] - y,
        d = Math.hypot(dx, dy) || 1,
        lk = follow('iEye', [dx / d, dy / d], 9),
        wince = HM.crash ? sm(sat((clock - HM.crash.t0) / 0.1)) * (1 - sm(sat((clock - HM.crash.t0 - 0.6) / 0.3))) : 0,
        // (the game's opening keeps it shut, a plain dot, until the i has landed: iLid)
        lid = Math.min(blinkAt(clock, 0.53), 1 - 0.6 * wince, a.q('iLid', 1));
      circ(x, y, R, SP.ink);
      circ(x, y, R * 0.74, SP.white);
      const px = x + lk[0] * R * 0.26,
        py = y + lk[1] * R * 0.22;
      circ(px, py, R * 0.38, SP.ink);
      circ(px, py, R * 0.11, SP.white);
      if (lid < 1) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, R, 0, TAU);
        ctx.clip();
        ctx.fillStyle = SP.ink;
        ctx.fillRect(x - R, y - R, R * 2, R * 2 * (1 - lid));
        ctx.restore();
      }
    };
    title(a, 'Rewire', Lay.x0 - size * 0.045, Lay.tY, size, SP.ink, 0, BIG, 0.93);
    // under the title, what is wrong. Once the panel's wiring is fixed, the line turns over to Start
    const fixK = HM.fixedT > 0 && allGood && HM.stop < 0 ? E.io4(sat((clock - HM.fixedT - 0.9) / 0.6)) : 0;
    a.prop('tag', 0.93, { x: Lay.x0, y: Lay.tagY }, () =>
      risen(0.07, () => {
        const k = fixK,
          ts = P2(42, 56),
          o = { wt: 800, st: 'normal', ls: -0.015 };
        if (k < 1) {
          ctx.globalAlpha = 1 - k;
          text('Its wires are wrong.', Lay.x0, Lay.tagY - ts * 0.35 * k, ts, SP.ink, o);
        }
        if (k > 0) {
          ctx.globalAlpha = k;
          text('Fixed. Press Start.', Lay.x0, Lay.tagY + ts * 0.35 * (1 - k), ts, SP.blue, o);
        }
      })
    );
    // start, and how it works (white on the ground on phones)
    const onDark = PORT,
      bh = P2(78, 124),
      bw = P2(232, 380),
      by = Lay.btnY,
      lab = started ? 'Continue' : 'Start',
      ink = onDark ? SP.white : SP.ink;
    a.prop('start', 0.93, { x: Lay.x0 + bw / 2, y: by }, () =>
      risen(0.24, () => {
        // a key, like every button in the game: the cap sits up on a blue plinth a little wider than it, and lifts
        // off it as you point at it
        const c = onDark ? SP.white : SP.ink,
          tc = onDark ? SP.ink : SP.white,
          eh = P2(8, 12),
          rim = P2(3, 4),
          lift = eh * 0.3 * hov.start;
        box(Lay.x0 + bw / 2, by + eh, bw + rim * 2, bh + rim * 2, SP.blue, 0, bh * 0.2 + rim);
        ctx.save();
        ctx.translate(0, -lift);
        box(Lay.x0 + bw / 2, by, bw, bh, c, 0, bh * 0.2);
        const fs = P2(30, 46);
        text(lab, Lay.x0 + bw / 2, by + fs * 0.36, fs, tc, { st: 'normal', wt: 800, al: 'center' });
        ctx.restore();
      })
    );
    a.hit('start', Lay.x0, by - bh / 2, bw, bh);
    // How to play: a plain link, underlined, its line thickening as you point at it
    const hx = Lay.x0 + bw + P2(36, 44),
      hfs = P2(22, 36),
      hwd = (font(hfs, { wt: 700, st: 'normal' }), ctx.measureText('How to play').width);
    a.prop('how', 0.93, { x: hx + hwd / 2, y: by }, () =>
      risen(0.3, () => {
        text('How to play', hx, by + hfs * 0.36, hfs, ink, { wt: 700, st: 'normal' });
        const th = lerp(2.5, P2(4, 5), sat(hov.how * 1.4));
        ctx.fillStyle = rgba(ink, lerp(0.35, 1, sat(hov.how * 1.4)));
        ctx.fillRect(hx, by + hfs * 0.58, hwd, th);
      })
    );
    a.hit('how', hx - 12, by - bh / 2, hwd + 24, bh);
  },
};
