'use strict';

/* ============================================================ the title's Wiring panel
   The robot's rules, live, and nothing else: a tag for each sensor on the left, a wire from each to a move on the
   right, and over them the rule that just fired. Each thing on the course plays out as one beat:
   - the moment the robot senses it, its sensor's tag lights up;
   - a pulse runs down that tag's wire into its pin, the pin clicks, and the rule rolls into the header on reels
     ("spike → hop()"). The move then acts itself out in step with the robot doing it;
   - it lands. Cleared: the tag gives a little nod. Crashed: the tag recoils and droops, and the wire yanks.
   A loose wire's pulse runs out of its dangling plug and drips away, and the pin it belongs in sits empty and dim.
   Once it is fixed the panel thumps and a pulse runs every wire. drawWiringPanel draws it part by part: wpFrame,
   wpCam, wpRule, wpChip, wpWires and wpTags. */
const DROP = 0.12, // a sensed thing's picture pops in its tag this long after the robot senses it
  PULSE = 0.16, // and its pulse takes this long to run down the wire: the pin clicks this long after the robot senses it
  RULE_MV = MOVES.map(m => m + '()').concat('nothing'); // the move reel's words: a pin's move, or nothing for a loose wire

// how thick the panel's cables are, and how deep a socket is notched into the chip
const wpLw = () => (PORT ? 14 : 11.5),
  wpSd = () => (PORT ? 16 : 13);
// the last thing sensor i sensed, and the last thing whose pulse went to pin j
function wpLast(i) {
  let b = null;
  for (const ob of HM.obs) if (ob.sensed && ob.type === SENS[i] && (!b || ob.senseT > b.senseT)) b = ob;
  return b;
}
function wpPinOb(j) {
  let b = null;
  for (const ob of HM.obs) if (ob.sensed && ob.j === j && (!b || ob.senseT > b.senseT)) b = ob;
  return b;
}
// how long since thing o was cleared or crashed into (-1 until then)
const wpEnd = o => (o.res === 'pass' ? clock - o.resT : o.res === 'crash' ? clock - o.crashT : -1);
// where the robot is in its move for thing o, worked out the way the robot's own pose is (homePose1), so the move's
// picture plays exactly in step with it. P is the robot's pose this frame
function wpAct(o, Lay, P) {
  const d = o.cx - HM.x,
    A = H_A[o.mv] || 0,
    fall = o.res === 'crash' ? clock - o.crashT : -1;
  if (o.mv === 'hop' || o.mv === 'leap') {
    const pre = Lay.RS * 0.45; // the step before a jump, as homePose1 has it
    return {
      c: d >= A ? sm(sat((A + pre - d) / pre)) : 0,
      u: d < A ? sat((A - d) / (2 * A)) : -1,
      land: o.landed ? clock - HM.landT : -1,
      fall,
    };
  }
  if (o.mv === 'duck') return { duck: o.done || !P ? 0 : P.duck || 0, fall };
  // the robot takes aim from the moment it senses a bug until it zaps it (from 270 to 190 out, as homePose1 has it)
  if (o.mv === 'zap')
    return {
      aim: sm(sat((270 * (Lay.k || 1) - d) / (270 * (Lay.k || 1) - 190))),
      fire: o.zapT > 0 ? clock - o.zapT : -1,
      fall,
    };
  return {};
}

/* draws the Wiring panel, part by part. W carries what the parts share: the panel's box and geometry, the text size,
   the panel's strength (PA), how far each part of the build-in has got, and when each pin last clicked */
function drawWiringPanel(Lay, PG, o) {
  const pe = titleRise(0.18); // it rises into place just after the title
  if (pe <= 0) return;
  const p = PG.p,
    tI = o.tI,
    W = {
      p,
      PG,
      o,
      tI,
      Lay,
      ms: Lay.mono,
      kk: Lay.k || 1,
      // the game's opening slides the tags in itself (o.tags)
      intro: i =>
        o.tags ? o.tags[i] : HM.introDone || HM.built ? 1 : HM.it < 0 ? 0 : E.o4(sat((tI - 0.1 - i * 0.07) / 0.5)),
      // how long since pin j last clicked (it clicks as a pulse dives into it)
      hotOf: j => clock - HM.pinT[j],
      PA: 1,
    };
  ctx.save();
  ctx.globalAlpha *= sat(pe * 2.2);
  W.PA = ctx.globalAlpha; // the panel's own strength, which everything in it is drawn relative to
  wpFrame(W, pe);
  const cam = wpCam(W);
  if (cam) {
    ctx.save();
    rr(p.x + p.w / 2, p.y + p.h / 2, p.w, p.h, PORT ? 34 : 26);
    ctx.clip();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.fx, -cam.fy);
  }
  ctx.globalAlpha = W.PA * W.intro(0);
  wpRule(W);
  ctx.globalAlpha = W.PA;
  wpChip(W);
  wpWires(W);
  wpTags(W);
  if (cam) ctx.restore();
  ctx.restore();
}

// the panel itself: it rises in from a little below and a touch smaller, jolts when the robot lands hard, when the
// plug pops and at every crash, and thumps when it all comes good
function wpFrame(W, pe) {
  const { p } = W,
    R = PORT ? 34 : 26,
    jolt = RM
      ? 0
      : 8 * E.wobble(clock - HM.jarT, 7, 30) +
        5 * E.wobble(clock - HM.fallT, 7, 32) +
        (HM.crash ? 4 * E.wobble(clock - HM.crash.t0, 8, 34) : 0),
    sc = (0.94 + 0.06 * pe) * (RM ? 1 : 1 + 0.045 * E.wobble(clock - HM.goodT, 5, 15)),
    cx = p.x + p.w / 2,
    cy = p.y + p.h / 2;
  ctx.translate(cx + jolt, cy + 46 * (1 - pe));
  ctx.scale(sc, sc);
  ctx.translate(-cx, -cy);
  rr(cx, cy, p.w, p.h, R);
  ctx.fillStyle = SP.ink;
  ctx.fill();
}
// the panel's own camera: it pushes in on the spike plug while it works loose and pops out, holds a moment, and
// eases back out. Picking up a plug sends it back out (quickly, but not in one frame), so the plug stays under the
// pointer. Off with reduced motion
function wpCam(W) {
  const { p, PG } = W,
    w = clock - HM.wiggleT,
    on = !RM && HM.wiggleT > 0 && w > 0 && w < 2.2 && !(HM.drag && HM.drag.live),
    e0 = on ? (w < 0.42 ? sm(w / 0.42) : w < 1.15 ? 1 : 1 - E.io(sat((w - 1.15) / 0.95))) : 0,
    e = follow('wiringCam', [e0, 0], 14)[0];
  if (e < 0.002) return null;
  return {
    z: 1 + 0.14 * e,
    fx: lerp(p.x + p.w / 2, PG.pinX - PG.sock - 50, 0.6 * e),
    fy: lerp(p.y + p.h / 2, PG.ys[0], 0.6 * e),
  };
}
// the rule that last fired, on two reels either side of an arrow, along the top of the panel over the tags. Both start
// spinning as the robot senses the thing and stop left to right just after its pin clicks: the thing, then the move.
// They hold the last rule until the next thing comes along (or you plug a wire in, which rolls in the rule you made)
function wpRule(W) {
  const r = HM.rule;
  if (!r) return;
  const { PG } = W,
    fs = wpFs(W),
    px = lblPx(fs),
    h = px * 1.5,
    y = PG.p.y + PG.head * 0.58,
    wS = Math.max(...SENS.map(s => lblW(s, fs))),
    wM = Math.max(...RULE_MV.map(s => lblW(s, fs))),
    wA = px * 1.6,
    x0 = PG.tagX + 2, // in line with the tags; the arrow sits still whatever the thing is
    // each reel rolls on to its new entry (a full turn if it is the same one)
    s = reelRoll(r.s0, (r.s - r.s0 + 4) % 4 || 4, r.t, 0.3),
    m = reelRoll(r.m0, (r.m - r.m0 + 5) % 5 || 5, r.t + 0.06, 0.32),
    a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * sat((clock - r.t) / 0.12 + (r.first ? 0 : 1)); // the very first rule fades in as it spins
  drawReel(x0 + wS / 2, y, wS + 4, h, s, 4, k =>
    lbl(SENS[k], wS / 2, px * 0.36, mixH(CABC[k], SP.white, 0.3), { size: fs, al: 'right', wt: 800 })
  );
  arrowR(x0 + wS + wA / 2, y, px * 0.3, SP.light, px * 0.12);
  drawReel(x0 + wS + wA + wM / 2, y, wM + 4, h, m, 5, k =>
    lbl(RULE_MV[k], -wM / 2, px * 0.36, k === 4 ? SP.red : SP.white, { size: fs, wt: 800 })
  );
  ctx.globalAlpha = a0;
}
// the rule's type: big enough to read from across the room, on any screen
const wpFs = W => W.ms * 1.45;

// the chip: a plain light card with a socket notched into its edge for each move, and the moves printed beside them.
// A move lights in the colour of the wire that fired it and its picture acts the move out with the robot; a socket with
// nothing in it sits empty, and its move dim
function wpChip(W) {
  const { PG, o, ms, Lay, PA } = W;
  const C = PG.chip,
    lw = wpLw(),
    // while a plug is held, the socket it would go into opens up for it
    near = HM.drag && HM.drag.live ? pinNearHome(HM.drag.x, HM.drag.y) : -1;
  chipBody(C.x, C.y, C.w, C.h, PG.ys, {
    sd: wpSd(),
    sh: lw * 1.8 + 4,
    bg: SP.ink,
    rad: PORT ? 14 : 10,
    legs: 0,
    open: PG.ys.map((y, j) => ease1('wpOpen' + j, near === j ? 0.75 + 0.25 * Math.sin(clock * 9) : 0, 26)),
    ocol: HM.drag ? CABC[HM.drag.i] : SP.white,
  });
  const room = C.w - (PORT ? 18 : 14);
  PG.ys.forEach((y, j) => {
    const ob = wpPinOb(j),
      click = ob ? clock - ob.senseT - PULSE : -1,
      e = ob ? wpEnd(ob) : -1,
      crash = !!ob && ob.res === 'crash',
      // lit from the click until the thing is cleared (a gentle let-go) or crashed into (drained at once)
      lit = click >= 0 ? E.o4(sat(click / 0.14)) * (e < 0 ? 1 : 1 - sm(sat(e / (crash ? 0.2 : 0.34)))) : 0,
      wi = HM.wire.indexOf(j),
      col = ob ? CABC[SENS.indexOf(ob.type)] : wi >= 0 ? CABC[wi] : SP.ink,
      // a pin with no wire in it sits dim: the rows come on one by one as the wires go in at the start
      inPin = wi >= 0 && (HM.introDone || o.RV[wi] >= 1),
      dim = follow('wiringPin' + j, [inPin ? 0 : 1, 0], 9)[0],
      mo = RM ? 0 : 1,
      shake = crash && e >= 0 ? 3 * E.wobble(e, 6, 40) * mo : 0,
      // the row puffs up as its pin clicks and stays up while the move runs; cleared, it settles back with a bounce
      pop =
        0.1 * lit +
        mo * (click >= 0 ? 0.07 * E.wobble(click, 7, 18) : 0) +
        mo * (e >= 0 && !crash ? 0.05 * E.wobble(e - 0.1, 7, 20) : 0),
      rh = Math.min(PG.rows * 0.86, ms * 2.7);
    ctx.globalAlpha = PA * (1 - 0.62 * dim);
    moveRowLive(j, C.x + shake, y, room, rh, {
      lit,
      col,
      pop,
      sd: wpSd(),
      act: ob && ob.mv && click >= 0 ? wpAct(ob, Lay, o.P) : null,
    });
    ctx.globalAlpha = PA;
  });
}

// the wires: out of each tag's end, hanging a little, to their pins; a loose one hangs down from its tag with its plug
// pointing at the floor, and swings when its pulse runs out of it or the robot crashes. Pulses run down them
function wpWires(W) {
  const { PG, hotOf, o } = W,
    lw = wpLw();
  for (let i = 0; i < 4; i++) {
    // the wire comes out of its tag's end, wherever the tag has been knocked to
    const T = wpTagPose(PG, i),
      tx = PG.portX - 16 - PG.tagX,
      s = [T.x + tx * Math.cos(T.rot), T.y + tx * Math.sin(T.rot)],
      pp = plugPos(PG, i),
      wig = i === 0 && HM.wire[0] === 0 ? (clock - HM.wiggleT) / HWIGGLE : -1,
      // working loose: it judders, a little further out of its pin each time
      e0 =
        wig > 0 && wig < 1
          ? [
              pp.p[0] - (PORT ? 22 : 16) * (0.35 + 0.65 * wig) * Math.abs(Math.sin(wig * 22)),
              pp.p[1] + (PORT ? 5 : 4) * Math.sin(wig * 37),
            ]
          : pp.p,
      held = HM.drag && HM.drag.i === i && HM.drag.live,
      plugged = HM.wire[i] >= 0 && !held,
      rv = o.RV[i],
      last = wpLast(i),
      ce = last && last.res === 'crash' ? clock - last.crashT : -1,
      // a crash yanks a plugged wire: its plug jerks back out of the pin and slams home again
      yank = plugged && ce >= 0 && !RM ? E.wobble(ce, 6, 15) : 0,
      e = [e0[0] - lw * 1.1 * Math.max(0, yank), e0[1]];
    if (rv <= 0) continue;
    // how far it hangs: none while plugged in, all the way while loose (it drops into that as it comes out)
    const r = HM.rel[i],
      dg = plugged || (r && r.snap) ? 0 : held ? 0.35 : r ? sm(sat((clock - r.t0) / 0.3)) : 1,
      dx = Math.max(40, (e[0] - s[0]) * 0.45),
      sag =
        PG.rows * 0.3 +
        3 * Math.sin(clock * 1.3 + i * 1.7) +
        PG.rows * 0.12 * E.wobble(clock - HM.sig[i], 6, 17) +
        PG.rows * 0.4 * Math.abs(yank),
      B = [
        s,
        [s[0] + lerp(dx, 30, dg), s[1] + lerp(sag, 2, dg)],
        [e[0] - lerp(dx, 5, dg), e[1] + lerp(sag, -PG.rows * 0.55, dg)],
        e,
      ];
    const upto = Math.min(1, rv);
    drawCable(B, CABC[i], 0, upto, 0, lw);
    // while the wire is going in, its bit carries the plug across, riding on it, and hops off into the socket
    const tip = bez(B, upto),
      tip0 = bez(B, Math.max(0, upto - 0.04)),
      ang = Math.atan2(tip[1] - tip0[1], tip[0] - tip0[0]) || 0;
    if (upto < 1) {
      const k = sm(sat((upto - 0.78) / 0.22)), // last stretch: the plug slots in and its bit hops off into the socket
        hop = Math.abs(Math.sin(upto * 18)) * lw * 0.5;
      plugHead(tip[0] + (PG.sock + wpSd() * 0.6) * k, tip[1], ang * (1 - k), CABC[i], lw, 1 - k);
      drawBit(tip[0] - lw * 1.2 + lw * 2.4 * k, tip[1] - (lw * 1.95 + hop) * (1 - k), lw * 1.05 * (1 - k), CABC[i], {
        step: upto * 8,
        rot: ang * 0.5 * (1 - k),
        look: [1, 0.3],
      });
      continue;
    }
    wpPulses(W, i, B, plugged, lw);
    if (!plugged) {
      plugHead(tip[0], tip[1], ang, CABC[i], lw, 1);
      if (HM.sel === i || hov.hplug === i)
        ring(tip[0] - Math.cos(ang) * lw * 1.4, tip[1] - Math.sin(ang) * lw * 1.4, lw * 2.6, 3, rgba(CABC[i], 0.7));
      // a pulse that got here has nowhere to go: it runs out of the plug's pins and drips away
      const fr = [tip[0] + Math.cos(ang) * lw * 1.1, tip[1] + Math.sin(ang) * lw * 1.1];
      ctx.save();
      rr(W.p.x + W.p.w / 2, W.p.y + W.p.h / 2, W.p.w, W.p.h, PORT ? 34 : 26);
      ctx.clip();
      pulseLeak(fr[0], fr[1], ang, clock - HM.spark[i], lw, CABC[i]);
      ctx.restore();
    } else {
      // the click: the plug is shoved home as its pulse dives in, and springs back
      const hj = hotOf(HM.wire[i]),
        push = hj > 0 && hj < 0.4 ? sm(sat(hj / 0.035)) * (1 - sm(sat((hj - 0.035) / 0.24))) : 0;
      plugHead(e[0] + PG.sock + wpSd() * 0.6 + lw * 0.4 * push, e[1], 0, CABC[i], lw * (1 + 0.08 * push), 0);
    }
  }
}
// the pulses on wire i (curve B): one for each thing its sensor senses, one to try a wire just plugged in, and one
// down every wire in a wave when it all comes good. A pulse on a wire that is not plugged in runs out of the end
function wpPulses(W, i, B, plugged, lw) {
  const col = CABC[i],
    run = (v, dur) => {
      const u = sat(v);
      // it dives into the plug as it arrives, and the lit path behind it drains in after it
      wirePulse(
        B,
        u * u * (3 - 2 * u),
        sm(sat((v - 0.7) / (0.3 + 0.25 / dur))),
        lw,
        col,
        1 - sm(sat((u - 0.82) / 0.18))
      );
    };
  for (const ob of HM.obs) {
    if (!ob.sensed || ob.type !== SENS[i]) continue;
    const v = (clock - ob.senseT) / PULSE;
    if (v > 0 && v < 1 + 0.4 / PULSE) run(v, PULSE);
  }
  if (!plugged) return;
  const g = (clock - HM.goodT - 0.15 - i * 0.1) / 0.32,
    pg = (clock - HM.plugT[i] - 0.2) / 0.32; // just plugged in: a pulse tries the new wire
  if (g > 0 && g < 2.2) run(g, 0.32);
  else if (pg > 0 && pg < 2.2) run(pg, 0.32);
}

// how sensor tag i is doing right now. It lights up the moment its sensor sees its thing, and holds a little lit while
// the move plays. Then the thing lands: cleared, the tag gives a little nod; crashed, it recoils, droops from its left
// end and dims, then shakes it off. x and y: where its left end is; rot: how far it droops; a: how strongly it is drawn
function wpTagPose(PG, i) {
  const ob = wpLast(i),
    t = ob ? clock - ob.senseT : -1,
    e = ob ? wpEnd(ob) : -1,
    crash = !!ob && ob.res === 'crash',
    mo = RM ? 0 : 1,
    droop = crash && e >= 0 ? sm(sat(e / 0.12)) * (1 - sm(sat((e - 0.72) / 0.32))) * mo : 0,
    recoil = crash && e >= 0 ? -(PORT ? 10 : 8) * E.wobble(e, 5, 24) + 2.5 * E.wobble(e - 0.78, 7, 32) : 0,
    nod = !crash && e >= 0 ? (PORT ? 4 : 3) * E.wobble(e, 6, 16) : 0;
  return {
    lit:
      t >= 0
        ? sm(sat(t / 0.16)) *
          lerp(1, 0.4, sm(sat((t - 0.35) / 0.35))) *
          (e < 0 ? 1 : 1 - sm(sat(e / (crash ? 0.18 : 0.3))))
        : 0,
    pop: t > DROP && t < DROP + 0.26 ? Math.sin((Math.PI * (t - DROP)) / 0.26) : 0,
    x: PG.tagX + recoil * mo,
    y: PG.ys[i] + (nod + (PORT ? 5 : 4) * droop) * mo,
    rot: 0.09 * droop,
    a: 1 - 0.3 * droop,
  };
}
// the sensor tags, each as wpTagPose has it, sliding in from the left at the start
function wpTags(W) {
  const { PG, PA, intro } = W;
  PG.ys.forEach((y, i) => {
    const tv = intro(i);
    if (tv <= 0.01) return;
    const T = wpTagPose(PG, i);
    ctx.save();
    ctx.globalAlpha = PA * tv * T.a;
    const x = T.x - 30 * (1 - tv);
    ctx.translate(x, T.y);
    ctx.rotate(T.rot);
    sensorTag(i, 0, 0, PG.tagW, PG.tagH, { lit: T.lit, pop: T.pop, stub: Math.max(0, x - W.p.x), cw: wpLw() });
    ctx.restore();
  });
  ctx.globalAlpha = PA;
}
