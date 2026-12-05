'use strict';

/* ============================================================ How to play: where things sit, and drawing the stage
   Each step has a layout (howLayout): where the sensor tags, the chip and the course window go, in the stage's own
   units (howView). Moving between steps blends two layouts (mixLayout), and drawHow draws what a step worked out
   (howBlank, in 24-how-steps.js) into whatever layout the stage is in right now. */

/* ---------- where things sit in each step */
const TAG_W = 150,
  TAG_H = 46;
// the stage's own units for a canvas cw x ch pixels: 900 wide (520 in portrait), as tall as the canvas's shape makes it
function howView(cw, ch) {
  const port = ch > cw * 0.9,
    w = port ? 520 : 900;
  return { port, w, h: (w * ch) / cw, s: cw / w };
}
// step k's layout: the sensor tags (left edge, first one's centre, spacing, size), the chip (centre and size, 0 when
// hidden), the course window (box, where its floor is) and how far the wires have grown out of their tags. Sense has
// the tags beside a big course window; every other step has the tags and chip over a wide course
function howLayout(k, V) {
  const P = V.port,
    h = V.h,
    cy = h / 2,
    tags = (x, y, dy, s) => ({ x, y, dy, s });
  if (k === 0)
    return {
      tags: P ? tags(14, cy - 108, 72, 0.8) : tags(30, cy - 120, 80, 1.05),
      chip: P ? { x: 424, y: 116, cs: 0 } : { x: 774, y: 126, cs: 0 },
      course: P
        ? { x: 146, y: cy - 200, w: V.w - 160, h: 400, gy: 0.7, a: 1 }
        : { x: 250, y: 30, w: V.w - 280, h: h - 60, gy: 0.72, a: 1 },
      wires: 0,
    };
  return {
    tags: P ? tags(16, 74, 54, 0.84) : tags(44, 62, 52, 0.86),
    chip: P ? { x: 414, y: 156, cs: 176 } : { x: 774, y: 144, cs: 196 },
    course: P
      ? { x: 14, y: 274, w: V.w - 28, h: h - 288, gy: 0.68, a: 1 }
      : { x: 24, y: 266, w: V.w - 48, h: h - 290, gy: 0.7, a: 1 },
    wires: 1,
  };
}
// a layout m of the way through the move from A to B. Every part moves on the same smooth curve, except that what is
// arriving comes late, so nothing lands on top of something still on its way out
function mixLayout(A, B, m) {
  const ease = E.quartIO,
    lerpAll = (a, b, e, es) => {
      const o = {};
      for (const key in a) o[key] = lerp(a[key], b[key], key === 'cs' || key === 's' ? es : e);
      return o;
    },
    ek = A.chip.cs > 1 ? ease(m) : ease(sat((m - 0.3) / 0.7)),
    pop = A.chip.cs > 1 ? ek : E.backOut(sat((m - 0.3) / 0.7), 1.6);
  return {
    tags: lerpAll(A.tags, B.tags, ease(m), E.backOut(m, 1.2)),
    tagMix: { A: A.tags, B: B.tags, m }, // each tag makes its own way over, one just after another (see tagAt)
    chip: lerpAll(A.chip, B.chip, ek, B.chip.cs > 1 ? pop : ek),
    course: lerpAll(A.course, B.course, ease(m), ease(m)),
    wires: lerp(A.wires, B.wires, ease(sat((m - 0.3) / 0.7))),
  };
}
// tag i's box. While the layout is moving between steps the tags go one just after another, each overshooting its
// place a touch and settling, so they ripple over rather than sliding as one block
const tagAt = (L, i) => {
  let x = L.tags.x,
    y = L.tags.y + i * L.tags.dy,
    s = L.tags.s;
  const M = L.tagMix;
  if (M) {
    const mi = sat((M.m - i * 0.07) / 0.79),
      e = E.backOut(mi, 1.3);
    x = lerp(M.A.x, M.B.x, E.quartIO(mi));
    y = lerp(M.A.y + i * M.A.dy, M.B.y + i * M.B.dy, e);
    s = lerp(M.A.s, M.B.s, e);
  }
  const w = TAG_W * s;
  return { x0: x, x1: x + w, xc: x + w / 2, y, s, w, h: TAG_H * s };
};
// where a plug sits in pin j (just outside the chip's left edge), and how big the chip's parts are
const chipK = L => Math.max(0.0001, L.chip.cs / 270);
const pinAt = (L, j) => [L.chip.x - L.chip.cs / 2 - 20 * chipK(L), L.chip.y + (-0.3 + 0.2 * j) * L.chip.cs];
// where wire i's plug hangs when it is not plugged in: just off the end of its tag, swaying a little
const looseAt = (L, i, t) => {
  const T = tagAt(L, i);
  return [T.x1 + 62 * T.s + 5 * Math.sin(t * 1.4 + i * 2.1), T.y + 26 * T.s + 3 * Math.cos(t * 2.3 + i)];
};
// a wire's end: where it is, how taut the wire is (1 plugged in, 0 hanging), and how big the plug is drawn
const end = (p, taut, r) => ({ x: p[0], y: p[1], taut, r: r === undefined ? 1 : r });
const mixEnd = (a, b, e) => ({
  x: lerp(a.x, b.x, e),
  y: lerp(a.y, b.y, e),
  taut: lerp(a.taut, b.taut, e),
  r: lerp(a.r, b.r, e),
});
const pinEnd = (L, j) => end(pinAt(L, j), 1);
const looseEnd = (L, i, t) => end(looseAt(L, i, t), 0);
// the curve of wire i out of its tag to its end: straight into a pin when plugged in, drooping when it hangs
function wirePts(L, i, e) {
  const T = tagAt(L, i),
    P0 = [T.x1 - 8 * T.s, T.y],
    dx = Math.max(40, e.x - P0[0]);
  return [
    P0,
    [P0[0] + lerp(30 * T.s, 0.42 * dx, e.taut), P0[1] + lerp(10 * T.s, 0, e.taut)],
    [e.x - lerp(16 * T.s, 0.42 * dx, e.taut), e.y + lerp(34 * T.s, 0, e.taut)],
    [e.x, e.y],
  ];
}

/* ---------- drawing the stage */
// a sensor: its label on its cable (sensorTag); a ring spreads out of it when it pings, it shakes its head when it was
// the wrong one (shake 0 to 1), and how a run went at its thing sits on its end. run: how far its cable carries on
// past the label (only as far as its wire, if it has one on this step)
function howTag(L, i, on, ping, mark, shake, run) {
  const T = tagAt(L, i),
    s = T.s,
    col = CABC[i],
    bump = ping >= 0 && ping < 0.35 ? Math.sin((Math.PI * ping) / 0.35) * 0.07 : 0,
    sx = shake > 0 ? Math.sin(shake * 34) * 7 * s * shake : 0;
  if (ping >= 0 && ping < 1) {
    const g = E.o4(ping);
    ctx.globalAlpha = (1 - ping) * (1 - ping);
    rr(T.xc, T.y, T.w + 34 * s * g, T.h + 34 * s * g, T.h * 0.14 + 17 * s * g);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3 * s * (1 - ping) + 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // its label on its cable, which comes in from the edge of the stage; lit (over 0.42), it flashes
  ctx.save();
  ctx.translate(T.xc + sx, T.y);
  ctx.scale(1 + bump, 1 + bump);
  sensorTag(i, -T.w / 2, 0, T.w, T.h, {
    lit: sat((on - 0.42) / 0.58),
    pop: ping >= 0 && ping < 0.3 ? Math.sin((Math.PI * ping) / 0.3) : 0,
    stub: (T.x0 + 20) / (1 + bump),
    cw: 10 * s,
    run,
  });
  ctx.restore();
  if (Math.abs(mark) > 0.001) {
    const k = Math.abs(mark);
    ctx.save();
    ctx.translate(T.x1 - 4 * s, T.y - T.h / 2 + 2 * s);
    ctx.scale(k, k);
    resultMark(0, 0, 12 * s, mark > 0);
    ctx.restore();
  }
}
// the chip: the robot's mind, as the title's Wiring panel has it: a chip with legs, a socket notched into its edge for
// each move, the moves printed beside them, and its eye
const HOW_BG = '#1D1D1C'; // the stage's own colour (#how .hw-fig), seen through an empty socket
function howChip(L, S) {
  const { x, y, cs } = L.chip;
  if (cs < 6) return;
  const k = chipK(L),
    ys = [0, 1, 2, 3].map(j => pinAt(L, j)[1]);
  chipBody(x - cs / 2, y - cs / 2, cs, cs, ys, {
    sd: howSd(L),
    sh: 27 * k,
    bg: HOW_BG,
    rad: cs * 0.07,
    legs: 4,
    leg: '#5A5A56',
    body: SP.white,
  });
  // each pin's move: its picture and name, lit by the wire's colour while it runs, and acting itself out after
  for (let j = 0; j < 4; j++) {
    const lit = S.pins[j],
      c = pinCol(S, j);
    moveRow(j, x - cs / 2, ys[j], cs * 0.6, cs * 0.18, {
      lit,
      col: c === SP.white ? SP.ink : c,
      u: lit > 0.01 && lit < 0.99 ? 1 - lit : -1,
      sd: howSd(L),
    });
  }
  // the eye, looking at whatever it is doing, swelling for a moment when a move fires
  const look = follow('howChipLook', S.look, 10);
  chipEye(x + cs * 0.24, y, cs * 0.19 * (1 + 0.06 * S.pulse), {
    look,
    lid: SP.white,
    col: SP.white,
    swell: S.pulse,
    worry: S.worry || 0,
    blink: 1 - blinkAt(clock, 1.1),
  });
  // a step done: a check pops up over the eye (a plain mark, not a smile, so it reads at once)
  const ok = S.happy || 0;
  if (ok > 0.01) resultMark(x + cs * 0.24, y, cs * 0.2 * E.backOut(sat(ok), 2), true);
}
// how deep a socket is notched into the chip
const howSd = L => 18 * chipK(L);
// a pin with a wire in it takes that wire's colour
const pinCol = (S, j) => {
  const i = S.pinOf.indexOf(j);
  return i >= 0 ? CABC[i] : SP.white;
};
// the rule a wire makes, printed on a white marker round the cable the way the Mind's program writes it: "spike",
// an arrow, "hop()". hot: the rule being run (it flashes the wire's colour)
function howPill(P, i, j, a, hot) {
  if (a <= 0.001) return;
  const q = bez(P, 0.56),
    t1 = SENS[i],
    t2 = MOVES[j] + '()',
    fs = 16,
    aw = 22, // room for the arrow between them
    w = lblW(t1, fs) + aw + lblW(t2, fs) + 26,
    h = 30,
    face = hot ? CABC[i] : SP.white,
    col = dotOn(face);
  ctx.save();
  ctx.translate(q[0], q[1]);
  ctx.scale(a, a);
  rr(0, 0, w, h, 5);
  ctx.fillStyle = face;
  ctx.fill();
  // its rolled ends, a shade darker, where it grips the cable
  ctx.fillStyle = mixH(face, SP.ink, 0.18);
  for (const ex of [-w / 2, w / 2 - 4]) ctx.fillRect(ex, -h / 2, 4, h);
  let x = -w / 2 + 13;
  lbl(t1, x, 6, col, { size: fs, wt: 800 });
  x += lblW(t1, fs);
  arrowR(x + aw / 2, 0, 5, col, 2);
  lbl(t2, x + aw, 6, col, { size: fs, wt: 800 });
  ctx.restore();
}
// the course window: the Test page in small, a blue sky over a dark floor. fn draws its contents in course units,
// with G.toW turning a course point into a stage point
function howCourseWin(L, fn) {
  const C = L.course;
  if (C.a <= 0.01) return;
  const s = C.w / C.span,
    gy = C.y + C.h * C.gy,
    ox = C.x + C.w / 2 - C.wx * s;
  ctx.save();
  rr(C.x + C.w / 2, C.y + C.h / 2, C.w, C.h, 22);
  ctx.clip();
  ctx.fillStyle = SP.blue;
  ctx.fillRect(C.x, C.y, C.w, C.h);
  ctx.fillStyle = SP.ink;
  ctx.fillRect(C.x, gy, C.w, C.y + C.h - gy);
  const G = { toW: (x, y) => [ox + x * s, gy + y * s], s };
  ctx.translate(ox, gy);
  ctx.scale(s, s);
  fn(G);
  ctx.restore();
  L.toW = G.toW;
}
// rings going out from a point, over and over, in a colour: the way the hint's answer shows where to press
function howRings(x, y, r, col, a) {
  const u = (clock * 0.9) % 1;
  ctx.globalAlpha = a * (1 - u);
  ring(x, y, r + 26 * E.o4(u), 3, col);
  ctx.globalAlpha = a * (1 - ((u + 0.5) % 1));
  ring(x, y, r + 26 * E.o4((u + 0.5) % 1), 3, col);
  ctx.globalAlpha = 1;
}
// the hint's answer for a plug: rings round the plug's tip p and the pin q it goes in, and a dotted way between them
function howPath(p, q, col, a) {
  howRings(p[0], p[1], 14, col, a);
  howRings(q[0], q[1], 14, col, a);
  ctx.save();
  ctx.globalAlpha = a * 0.8;
  ctx.setLineDash([2, 11]);
  ctx.lineDashOffset = RM ? 0 : -clock * 40;
  ctx.strokeStyle = SP.white;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0] + 14, p[1]);
  ctx.quadraticCurveTo((p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 60, q[0] - 18, q[1]);
  ctx.stroke();
  ctx.restore();
}

// draws the whole stage for this frame, blending the step it is leaving into the one it is on
function drawHow() {
  const cnv = how.cv;
  if (!cnv) return;
  const r = cnv.getBoundingClientRect(),
    dpr = Math.min(2, window.devicePixelRatio || 1),
    cw = Math.round(r.width * dpr),
    ch = Math.round(r.height * dpr);
  if (cw < 2 || ch < 2) return;
  if (cnv.width !== cw || cnv.height !== ch) {
    cnv.width = cw;
    cnv.height = ch;
  }
  const V = howView(r.width, r.height),
    keep = ctx;
  how.V = V;
  ctx = cnv.getContext('2d');
  lblScale = V.s; // its small labels keep to the same smallest size as the game's
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.setTransform(V.s * dpr, 0, 0, V.s * dpr, 0, 0);
    ctx.globalAlpha = 1;
    const m = sat((clock - how.kT) / HOW_MOVE),
      moving = how.from !== how.k && m < 1,
      ep = E.quartIO(m),
      La = howLayout(how.from, V),
      Lb = howLayout(how.k, V),
      L = moving ? mixLayout(La, Lb, m) : Lb;
    L.view = V;
    const Sb = HOW_SCENES[how.k](L, V),
      Sa = moving ? HOW_SCENES[how.from](L, V, true) : null;
    // shared parts: blended between the two steps as the parts move
    const S = Sb;
    if (Sa) for (const key of ['on', 'pins', 'show']) S[key] = S[key].map((v, i) => lerp(Sa[key][i], v, ep));
    // a plug moving from one pin to another comes out and round, rather than sliding through the pins between
    const ends = Sa
      ? Sb.ends.map((e, i) => {
          const a = Sa.ends[i],
            o = mixEnd(a, e, ep),
            d = Math.hypot(e.x - a.x, e.y - a.y);
          if (a.taut > 0.9 && e.taut > 0.9 && d > 12) {
            const bow = Math.sin(Math.PI * ep);
            o.x -= Math.min(80, 20 + d * 0.45) * bow;
            o.taut -= 0.55 * bow;
            o.r += 0.15 * bow;
          }
          return o;
        })
      : Sb.ends;
    // each step says what is lit; on screen every light eases on and off instead of switching, and the rules on the
    // wires spring in with a little overshoot
    S.on = S.on.map((v, i) => ease1('howOn' + i, v, 24));
    S.pins = S.pins.map((v, i) => ease1('howPin' + i, v, 28));
    S.pills = S.pills.map((v, i) => ease1('howPill' + i, v, 22, 0.55));
    S.show = S.show.map((v, i) => ease1('howShow' + i, v, 9));
    S.pulse = ease1('howPulse', S.pulse || 0, 30, 0.6);
    S.worry = ease1('howWorry', S.worry || 0, 14);
    S.happy = ease1('howHappy', S.happy || 0, 16, 0.7);
    S.pinOf = ends.map(e => {
      let best = -1,
        bd = 30;
      for (let j = 0; j < 4; j++) {
        const p = pinAt(L, j),
          d = Math.hypot(p[0] - e.x, p[1] - e.y);
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
      return best;
    });
    how.endsNow = ends; // for picking plugs up, and for the Eye
    how.Lnow = L;
    // the course window's camera: each step says where it looks, blended while the layout moves
    const cam = Sa ? { x: lerp(Sa.cam.x, Sb.cam.x, ep), span: lerp(Sa.cam.span, Sb.cam.span, ep) } : Sb.cam;
    L.course = Object.assign({}, L.course, { wx: cam.x, span: cam.span });
    howCourseWin(L, G => howCourse(G, Sa, Sb, moving ? 1 - sm(sat(m / 0.5)) : 0));
    // wires (only the ones this step uses), then the tags over their ends, then the chip, then the rules on the wires
    for (let i = 0; i < 4; i++) {
      const grow = L.wires * S.show[i];
      if (grow <= 0.001) continue;
      const e = ends[i],
        P = wirePts(L, i, e),
        T = tagAt(L, i),
        bad = S.bad[i] > 0 ? 0.5 + 0.5 * Math.sin(clock * 14) : 0,
        held = play.hold === i || play.sel === i;
      drawCable(P, CABC[i], 0, grow, 0, 10 * T.s);
      if (grow > 0.97) {
        const pk = e.r * E.backOut(sat((grow - 0.97) / 0.03), 2) * (held ? 1.15 : 1),
          q = bez(P, 0.96),
          ang = lerp(Math.atan2(e.y - q[1], e.x - q[0]), 0, sat(e.taut)),
          wd = 10 * T.s;
        if (bad > 0) ring(e.x - wd, e.y, wd * 1.4 * pk + 7 + 5 * bad, 3, rgba(SP.red, 0.4 + 0.6 * bad));
        if (play.sel === i) ring(e.x - wd, e.y, wd * 2.2, 3, rgba(SP.white, 0.6 + 0.4 * Math.sin(clock * 8)));
        // the tip of the plug, where it is drawn: the middle of its head, back from its nose (for the hint)
        const nx = e.x + (20 * chipK(L) + howSd(L) * 0.6) * e.taut;
        how.tips[i] = [nx - Math.cos(ang) * wd * 1.1 * pk, e.y - Math.sin(ang) * wd * 1.1 * pk];
        if (pk > 0.01) {
          ctx.save();
          ctx.translate(nx, e.y);
          ctx.scale(pk, pk);
          plugHead(0, 0, ang, CABC[i], wd, 1 - sat(e.taut * 1.6));
          ctx.restore();
        }
      }
    }
    // the bit carrying a signal: down its wire into the socket, or out to a loose end and off it
    const cm = Sb.comet;
    if (cm && L.wires * S.show[cm.i] > 0.97) {
      const P = wirePts(L, cm.i, ends[cm.i]),
        s = tagAt(L, cm.i).s,
        rad = 11 * s,
        wd = 10 * s;
      if (!cm.lost) bitRun(P, cm.u, rad, wd, CABC[cm.i], true);
      else if (cm.u < 0.35) bitRun(P, cm.u / 0.35, rad, wd, CABC[cm.i], false);
      else bitLost(P, ((cm.u - 0.35) / 0.65) * 1.5, rad, wd, CABC[cm.i]);
    }
    for (let i = 0; i < 4; i++) {
      const ping = Sb.ping[i] >= 0 ? Sb.ping[i] : Sa && Sa.ping[i] >= 0 ? Sa.ping[i] : -1,
        mark = Sb.mark[i] + (Sa ? Sa.mark[i] * (1 - ep) : 0);
      howTag(L, i, S.on[i], ping, mark, Sb.shake[i], sat(L.wires * S.show[i] * 6));
    }
    // a tag you can press now (Sense): the one under the pointer gets a ring
    if (how.k === 0 && !moving && how.doneT < 0)
      for (let i = 0; i < 4; i++) {
        const hv = ease1('howAskHov' + i, play.hover === i ? 1 : 0, 26);
        if (hv < 0.01) continue;
        const T = tagAt(L, i),
          g = 8 + 4 * hv;
        ctx.globalAlpha = hv;
        rr(T.xc, T.y, T.w + g * 2 * T.s, T.h + g * 2 * T.s, T.h * 0.14 + g * T.s);
        ctx.strokeStyle = rgba(CABC[i], 0.9);
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    howChip(L, S);
    for (let i = 0; i < 4; i++) {
      const j = S.pinOf[i];
      if (j >= 0 && L.wires * S.show[i] > 0.97) howPill(wirePts(L, i, ends[i]), i, j, S.pills[i], Sb.hotPill === i);
    }
    // holding a plug: every socket shows it can take it, and the one it would drop into rings brightest
    if (play.hold >= 0 && L.chip.cs > 40) {
      const near = howPinNear([play.hx, play.hy]);
      for (let j = 0; j < 4; j++) {
        const q = pinAt(L, j),
          on = ease1('howSock' + j, near === j ? 1 : 0, 26),
          pu = 0.5 + 0.5 * Math.sin(clock * 7 + j);
        ctx.globalAlpha = 0.35 + 0.15 * pu + 0.5 * on;
        ring(
          q[0] + 20 * chipK(L) + howSd(L) / 2,
          q[1],
          13 + 4 * pu * (1 - on) + 10 * on,
          3,
          near === j ? SP.white : CABC[play.hold]
        );
        ctx.globalAlpha = 1;
      }
    }
    // the hint's answer, on the stage itself: the way from the plug's tip to its pin, or rings round the tag to tap
    // (its eye, and the ring it draws round the plug, float over the stage: 21-hint-show.js)
    const sh = moving ? {} : howHintShow(),
      ka = ease1('howAns', sh.plug >= 0 || sh.tag >= 0 ? 1 : 0, 12);
    if (sh.plug >= 0 && play.hold < 0) howPath(howTip(sh.plug), pinAt(L, sh.pin), CABC[sh.plug], ka);
    else if (sh.tag >= 0) {
      const T = tagAt(L, sh.tag);
      howRings(T.xc, T.y, T.h * 0.55, CABC[sh.tag], ka);
    }
    // a wire in: confetti out of the chip
    if (Sb.party >= 0 && L.chip.cs > 40) confetti(L.chip.x, L.chip.y, Sb.party, L.chip.cs / 270, 26);
    if (Sb.over) Sb.over(1);
  } finally {
    ctx = keep;
    lblScale = 0;
  }
}
