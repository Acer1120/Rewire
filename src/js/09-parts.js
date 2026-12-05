'use strict';

/* ============================================================ the parts every wiring widget is made of
   The title's Wiring panel, How to play and the robot brain all draw the same pieces, so they look and act the same
   everywhere. They are drawn as hardware, flat and inky like the rest of the game: a sensor is a printed label round
   its cable, a plug has metal prongs and a grip, the chip is a chip, with legs, and a move's socket is a notch cut
   into the chip's edge that the plug's nose goes into. */
const PIN_METAL = '#B4B4AD', // a plug's prongs and the chip's legs
  LEG_METAL = '#6E6E69'; // the chip's legs, on the dark board

// one of the four things, drawn small in col, centred on (x, y) in a disc of radius r
function thingGlyph(type, x, y, r, col) {
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (type === 'spike') {
    ctx.moveTo(x - r * 0.5, y + r * 0.36);
    ctx.lineTo(x, y - r * 0.46);
    ctx.lineTo(x + r * 0.5, y + r * 0.36);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'bar') {
    rr(x - r * 0.08, y - r * 0.18, r * 1.05, r * 0.36, r * 0.12);
    ctx.fill();
    ctx.fillRect(x + r * 0.3, y - r * 0.18, r * 0.16, r * 0.66);
  } else if (type === 'gap') {
    ctx.moveTo(x - r * 0.62, y - r * 0.2);
    ctx.lineTo(x - r * 0.24, y - r * 0.2);
    ctx.lineTo(x - r * 0.24, y + r * 0.42);
    ctx.moveTo(x + r * 0.62, y - r * 0.2);
    ctx.lineTo(x + r * 0.24, y - r * 0.2);
    ctx.lineTo(x + r * 0.24, y + r * 0.42);
    ctx.stroke();
  } else {
    ctx.arc(x, y + r * 0.3, r * 0.48, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.18, y - r * 0.12);
    ctx.lineTo(x - r * 0.34, y - r * 0.46);
    ctx.moveTo(x + r * 0.18, y - r * 0.12);
    ctx.lineTo(x + r * 0.34, y - r * 0.46);
    ctx.stroke();
  }
}
// how a thing went, in a disc of radius r centred on (x, y): a white check on green if it got past, a white cross on
// red if it crashed. Every result mark in the game is this one (markShapes in 21-dock.js draws the same for the HTML)
const OK_GREEN = '#2FBF71';
function resultMark(x, y, r, ok) {
  circ(x, y, r, ok ? OK_GREEN : SP.red);
  markStroke(x, y, r * 0.5, ok, SP.white, r * 0.22, 1);
}
// the check and the cross, as points in a box 1 across each way from the middle (the cross is two strokes)
const MARK_PTS = {
  ok: [
    [
      [-0.62, 0.02],
      [-0.2, 0.44],
      [0.64, -0.42],
    ],
  ],
  bad: [
    [
      [-0.46, -0.46],
      [0.46, 0.46],
    ],
    [
      [0.46, -0.46],
      [-0.46, 0.46],
    ],
  ],
};
// a check (ok) or a cross centred on (x, y), s from its middle to its ends, stroked lw wide in col. u (0 to 1) draws it
// in along its length, the way a pen would
function markStroke(x, y, s, ok, col, lw, u) {
  if (u <= 0) return;
  const strokes = MARK_PTS[ok ? 'ok' : 'bad'],
    lens = strokes.map(P => P.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0));
  let left = u * lens.reduce((a, b) => a + b, 0);
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const P of strokes) {
    if (left <= 0) break;
    ctx.moveTo(x + P[0][0] * s, y + P[0][1] * s);
    for (let i = 1; i < P.length && left > 0; i++) {
      const [ax, ay] = P[i - 1],
        [bx, by] = P[i],
        d = Math.hypot(bx - ax, by - ay),
        f = Math.min(1, left / d);
      ctx.lineTo(x + lerp(ax, bx, f) * s, y + lerp(ay, by, f) * s);
      left -= d;
    }
  }
  ctx.stroke();
}

// a point u of the way along the hop or leap arc of a move picture
const glyphArc = (x0, x1, y0, top, u) => [lerp(x0, x1, u), y0 - 4 * top * u * (1 - u)];
// move j as a little line picture in col, centred on (x, y) and about 2r across. u (0 to 1) plays it once: a dot
// goes over the hop and the leap, the duck arrow drops under the bar, the zap flashes, the combo's two steps go in turn
function moveGlyph(j, x, y, r, col, u) {
  const lw = r * 0.23,
    play = u > 0 && u < 1;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const arcPic = (x0, x1, gy, top, gap) => {
    // the ground, with a hole in it for the leap
    ctx.beginPath();
    if (gap) {
      ctx.moveTo(x - r * 0.95, gy);
      ctx.lineTo(x - gap, gy);
      ctx.moveTo(x + gap, gy);
      ctx.lineTo(x + r * 0.95, gy);
    } else {
      ctx.moveTo(x - r * 0.95, gy);
      ctx.lineTo(x + r * 0.95, gy);
    }
    ctx.stroke();
    // the jump, with an arrowhead where it lands
    const y0 = gy - r * 0.28;
    ctx.beginPath();
    for (let k = 0; k <= 16; k++) {
      const p = glyphArc(x0, x1, y0, top, (k / 16) * 0.94);
      ctx[k ? 'lineTo' : 'moveTo'](p[0], p[1]);
    }
    ctx.stroke();
    const a = glyphArc(x0, x1, y0, top, 0.86),
      b = glyphArc(x0, x1, y0, top, 1),
      an = Math.atan2(b[1] - a[1], b[0] - a[0]);
    ctx.beginPath();
    ctx.moveTo(b[0] - Math.cos(an - 0.55) * r * 0.42, b[1] - Math.sin(an - 0.55) * r * 0.42);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(b[0] - Math.cos(an + 0.55) * r * 0.42, b[1] - Math.sin(an + 0.55) * r * 0.42);
    ctx.stroke();
    if (play) {
      const p = glyphArc(x0, x1, y0, top, E.io(u));
      circ(p[0], p[1], r * 0.24, col);
    }
  };
  if (j === 0) arcPic(x - r * 0.62, x + r * 0.62, y + r * 0.62, r * 0.95, 0);
  else if (j === 2) arcPic(x - r * 0.9, x + r * 0.9, y + r * 0.62, r * 1.2, r * 0.34);
  else if (j === 1) {
    // a bar overhead, and an arrow ducking under it
    const dy = play ? r * 0.22 * Math.sin(Math.PI * u) : 0;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.85, y - r * 0.62);
    ctx.lineTo(x + r * 0.85, y - r * 0.62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.2 + dy);
    ctx.lineTo(x, y + r * 0.7 + dy);
    ctx.moveTo(x - r * 0.36, y + r * 0.34 + dy);
    ctx.lineTo(x, y + r * 0.7 + dy);
    ctx.lineTo(x + r * 0.36, y + r * 0.34 + dy);
    ctx.stroke();
  } else if (j === COMBO) {
    // the combo: two steps in a row, as two chevrons. Playing, they step forward one after the other
    for (let k = 0; k < 2; k++) {
      const dx = play ? r * 0.18 * Math.sin(Math.PI * sat(u * 2 - k)) : 0,
        cx = x + (k - 0.5) * r * 0.78 + dx;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.3, y - r * 0.55);
      ctx.lineTo(cx + r * 0.25, y);
      ctx.lineTo(cx - r * 0.3, y + r * 0.55);
      ctx.stroke();
    }
  } else {
    // a bolt, which jumps a size bigger and settles as it fires
    const k = play ? 1 + 0.35 * (1 - E.o4(u)) : 1;
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.9);
    ctx.lineTo(-r * 0.5, r * 0.12);
    ctx.lineTo(-r * 0.02, r * 0.12);
    ctx.lineTo(-r * 0.22, r * 0.9);
    ctx.lineTo(r * 0.5, -r * 0.16);
    ctx.lineTo(r * 0.04, -r * 0.16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/* a sensor's label at (x, y) (its left end and middle), w by h: a printed sleeve round its cable, in the sensor's
   colour, with its thing and its name printed on it. The cable runs through it. When the sensor sees its thing the
   sleeve flashes white. o:
   lit (0 to 1): it has just sensed its thing, and flashes
   miss: it sensed its thing with nothing plugged in to act on it, so it flashes red instead
   pop: the picture swells as the thing lands in it
   stub: how far its cable comes in from the left (0 for none), cw how thick the cable is
   run: how much of the way from the sleeve's end to the box's end the cable carries on (1 by default: all of it)
   dim (0 to 1): dark, for a sensor with nothing to see; a: how strongly it is drawn */
function sensorTag(i, x, y, w, h, o) {
  o = o || {};
  const col = CABC[i],
    lit = sat(o.lit || 0),
    rad = h * 0.14,
    a0 = ctx.globalAlpha,
    flash = o.miss ? SP.red : SP.white,
    dim = o.dim || 0,
    face = mixH(mixH(col, flash, lit), SP.ink, 0.62 * dim),
    // the print turns over to read on the flash, easing rather than switching
    ink = mixH(mixH(dotOn(col), dotOn(flash), sm(sat((lit - 0.25) / 0.5))), face, 0.45 * dim),
    fs = h * 0.5,
    gr = h * 0.42 * (1 + 0.28 * (o.pop || 0)),
    gx = x + h * 0.16 + h * 0.42,
    // the sleeve is as long as its print; the cable carries on out of it to the end of the box
    sw = Math.min(w, h * 1.12 + measure(SENS_N[i], fs, 'normal') * 0.94 + h * 0.36),
    cw = o.cw || h * 0.3;
  ctx.globalAlpha = a0 * (o.a === undefined ? 1 : o.a);
  ctx.fillStyle = mixH(col, SP.ink, 0.62 * dim);
  ctx.fillRect(
    x - (o.stub || 0),
    y - cw / 2,
    (o.stub || 0) + sw / 2 + (w - sw / 2) * (o.run === undefined ? 1 : o.run),
    cw
  );
  rr(x + sw / 2, y, sw, h, rad);
  ctx.fillStyle = face;
  ctx.fill();
  // the sleeve's rolled ends, a shade darker, where it grips the cable
  ctx.fillStyle = mixH(face, SP.ink, 0.25);
  for (const ex of [x, x + sw - h * 0.12]) {
    rr(ex + h * 0.06, y, h * 0.12, h, Math.min(rad, h * 0.06));
    ctx.fill();
  }
  thingGlyph(SENS[i], gx, y, gr, ink);
  text(SENS_N[i], x + h * 1.12, y + fs * 0.36, fs, ink, { wt: 800, st: 'normal' });
  ctx.globalAlpha = a0;
}

/* the chip: the robot's mind, as a real chip. A light block with metal legs along its top and bottom, and in its left
   edge a socket for each move: a notch cut into it that a plug's nose goes into. Box: x, y its top left, w by h. ys:
   the sockets' middles. o:
   sd, sh: how deep and how tall a socket is
   bg: the colour behind the chip, seen through an empty socket
   open[j] (0 to 1): socket j opens up for a plug held near it, its edge in ocol
   rad: the corners; legs: how many a side (5, or 0 for a plain card); body: its colour */
function chipBody(x, y, w, h, ys, o) {
  o = o || {};
  const rad = o.rad === undefined ? Math.min(w, h) * 0.06 : o.rad,
    n = o.legs === undefined ? 5 : o.legs,
    lw = Math.max(4, w * 0.045),
    ll = Math.max(5, h * 0.035),
    sd = o.sd || 10,
    sh = o.sh || 18;
  // legs, out of the top and bottom edges
  ctx.fillStyle = o.leg || LEG_METAL;
  for (let k = 0; k < n; k++) {
    const lx = x + w * (0.22 + (0.66 * k) / Math.max(1, n - 1)) - lw / 2;
    ctx.fillRect(lx, y - ll, lw, ll + 2);
    ctx.fillRect(lx, y + h - 2, lw, ll + 2);
  }
  rr(x + w / 2, y + h / 2, w, h, rad);
  ctx.fillStyle = o.body || SP.light;
  ctx.fill();
  // the sockets: notches the colour of what is behind the chip, a little bigger while a plug is about to go in
  ys.forEach((sy, j) => {
    const op = o.open ? sat(o.open[j] || 0) : 0,
      d = sd * (1 + 0.25 * op),
      hh = sh * (1 + 0.18 * op);
    rr(x + d / 2 - 1, sy, d + 2, hh, Math.min(d, hh) * 0.3);
    ctx.fillStyle = o.bg || SP.ink;
    ctx.fill();
    if (op > 0.01) {
      ctx.strokeStyle = rgba(o.ocol || SP.white, op);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });
}

/* one move printed on the chip, at the chip's left edge x and row middle y, with room w and row height h: the move's
   picture and its name, just inside its socket. o:
   lit (0 to 1): the move is running. A strip in col, the colour of the wire that fired it, runs in from the socket
   under the picture and the name, and they turn over where it has reached
   u: how far through playing its picture
   sd: how deep the socket is (the print starts after it) */
function moveRow(j, x, y, w, h, o) {
  o = o || {};
  const fs = h * 0.5,
    gr = h * 0.3,
    x0 = x + (o.sd || 0),
    gx = x0 + h * 0.22 + gr,
    tx = gx + gr * 1.3 + h * 0.1,
    u = o.u === undefined ? -1 : o.u;
  liveStrip(x0, y, Math.min(w, tx - x + measure(MOVE_N[j], fs, 'normal') * 0.94 + h * 0.3) - (o.sd || 0), h, o, ink => {
    moveGlyph(j, gx, y, gr, ink, u);
    text(MOVE_N[j], tx, y + fs * 0.36, fs, ink, { wt: 800, st: 'normal' });
  });
}
// the lit strip behind a move's print, from x0 (the socket) bw long in a row h tall, and the print over it: draw(ink)
// draws the print in a colour, once in ink and once, clipped to the strip, in what reads on the strip's colour
function liveStrip(x0, y, bw, h, o, draw) {
  const lit = sat(o.lit || 0),
    col = o.col || SP.ink,
    e = E.o4(lit),
    path = () => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x0 - 2, y - h * 0.39, (bw + 2) * e, h * 0.78, [0, h * 0.16, h * 0.16, 0]);
      else ctx.rect(x0 - 2, y - h * 0.39, (bw + 2) * e, h * 0.78);
    };
  draw(SP.ink);
  if (e < 0.01) return;
  path();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  draw(dotOn(col));
  ctx.restore();
}

/* a plug whose nose is at (x, y), pointing along ang, for a cable wd thick: a block in the cable's colour with a grip
   of two ridges, a darker boot where the cable goes in, a darker nose, and out of the nose two metal prongs (pins 0
   to 1: they are hidden while it is in a socket) */
function plugHead(x, y, ang, col, wd, pins) {
  const L = wd * 2.2,
    H = wd * 1.8,
    B = wd * 1.1,
    dark = mixH(col, SP.ink, 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang || 0);
  if (pins > 0.01) {
    ctx.fillStyle = PIN_METAL;
    const pl = wd * 1.1 * pins;
    for (const k of [-1, 1]) ctx.fillRect(-2, k * H * 0.22 - wd * 0.14, pl + 2, wd * 0.28);
  }
  // the boot, narrowing to the cable
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-L + 1, -H * 0.36);
  ctx.lineTo(-L - B, -wd * 0.48);
  ctx.lineTo(-L - B, wd * 0.48);
  ctx.lineTo(-L + 1, H * 0.36);
  ctx.closePath();
  ctx.fill();
  rr(-L / 2, 0, L, H, H * 0.22);
  ctx.fillStyle = col;
  ctx.fill();
  // the nose, and the grip's ridges
  rr(-wd * 0.2, 0, wd * 0.4, H * 0.86, wd * 0.12);
  ctx.fillStyle = dark;
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = wd * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const k of [0, 1]) {
    const gx = -L * 0.62 - k * wd * 0.42;
    ctx.moveTo(gx, -H * 0.28);
    ctx.lineTo(gx, H * 0.28);
  }
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------ bits
   A bit is the little messenger that carries a sensor's signal down its wire: a round body in the sensor's colour, two
   eyes looking where it is going, and feet that patter as it runs. It hops out of its tag, runs along the top of the
   wire and dives into the socket at the end. If the wire's plug is hanging loose it runs out to the end, finds nothing
   there, wobbles, and falls off. */

/* one bit at (x, y), r big, in col. o:
   face: which way it faces (1 right, -1 left)
   step: its gait's phase; it patters as this changes
   sq: squash (positive flattens it, negative stretches it)
   rot: how far it tips over
   look: [x, y] where its pupils point, -1 to 1
   wide: its eyes wide with alarm (0 to 1)
   a: how strongly it is drawn */
function drawBit(x, y, r, col, o) {
  o = o || {};
  if (r <= 0.2) return;
  const face = o.face || 1,
    sq = o.sq || 0,
    wide = o.wide || 0,
    a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha = a0 * (o.a === undefined ? 1 : o.a);
  ctx.translate(x, y);
  ctx.rotate(o.rot || 0);
  // legs, under the body: one forward while the other is back
  const st = (o.step || 0) * TAU;
  ctx.strokeStyle = SP.ink;
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = 'round';
  for (const k of [-1, 1]) {
    const ph = Math.sin(st + (k > 0 ? Math.PI : 0));
    ctx.beginPath();
    ctx.moveTo(k * r * 0.32, r * 0.55);
    ctx.lineTo(k * r * 0.32 + ph * r * 0.32 * face, r * (1.05 - 0.2 * Math.max(0, ph)));
    ctx.stroke();
  }
  ctx.scale(1 + sq * 0.28, 1 - sq * 0.28);
  circ(0, 0, r, col);
  // eyes: white, with pupils that look ahead, or shrink to dots when it is alarmed
  const er = r * (0.3 + 0.08 * wide),
    lk = o.look || [face, 0];
  for (const k of [-1, 1]) {
    const ex = face * r * 0.26 + k * r * 0.32,
      ey = -r * 0.14;
    circ(ex, ey, er, SP.white);
    circ(ex + lk[0] * er * 0.42, ey + lk[1] * er * 0.42, er * (0.56 - 0.24 * wide), SP.ink);
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}
// a point u of the way along wire P, lifted off it by up (so a bit stands on top of the wire), and the wire's direction
function onWire(P, u, up) {
  const p = bez(P, sat(u)),
    q = bez(P, Math.min(1, sat(u) + 0.01)),
    p0 = u >= 0.99 ? bez(P, 0.98) : p,
    dx = (u >= 0.99 ? p[0] - p0[0] : q[0] - p[0]) || 1e-6,
    dy = u >= 0.99 ? p[1] - p0[1] : q[1] - p[1],
    d = Math.hypot(dx, dy) || 1,
    nx = dy / d,
    ny = -dx / d;
  return { x: p[0] + nx * up, y: p[1] + ny * up, ang: Math.atan2(dy, dx) };
}
/* a bit running down wire P (wd wide), u of the way (0 to 1). It hops out of the wire's start, scampers along the top in
   little bounces, and (dive) shrinks into the socket at the end */
function bitRun(P, u, r, wd, col, dive) {
  if (u <= 0 || u >= 1) return;
  const pop = sat(u / 0.12), // out of the tag
    hop = Math.abs(Math.sin(u * Math.PI * 4)),
    d = dive ? 1 - sm(sat((u - 0.84) / 0.16)) : 1,
    w = onWire(P, 0.04 + 0.96 * u, wd / 2 + r * 0.95 + hop * r * 0.55 * d);
  drawBit(w.x, w.y, r * E.backOut(pop, 2.2) * d, col, {
    step: u * 7,
    rot: w.ang * 0.6,
    // squashed as it lands, stretched as it goes up
    sq: 0.5 * (1 - sm(sat(hop / 0.3))) - 0.15 * sm(sat((hop - 0.3) / 0.4)),
    look: [Math.cos(w.ang), Math.sin(w.ang)],
  });
}
/* a bit at the loose end of wire P, t seconds after it got there: it skids up to the edge and wobbles there wide-eyed,
   looks back the way it came, then down over the edge, topples off and falls away */
function bitLost(P, t, r, wd, col) {
  if (t < 0 || t > 1.5) return;
  const w = onWire(P, 1, wd / 2 + r * 0.95),
    TEE = 0.55,
    teeter = v => 0.42 * Math.sin(v * 17) * (0.6 + 0.4 * sat(v / 0.2)) * sm(sat(v / 0.1)),
    k = sm(sat(t / 0.2)), // it skids to a stop: squashed, then wide-eyed
    bk = sm(sat((t - 0.1) / 0.12)) * (1 - sm(sat((t - 0.3) / 0.14))), // a look back up the wire
    dn = sm(sat((t - 0.3) / 0.14)); // then down over the edge
  let x = w.x,
    y = w.y,
    rot = w.ang * 0.6 + teeter(Math.min(t, TEE)),
    a = 1;
  if (t >= TEE) {
    const f = t - TEE;
    x += 70 * f;
    y += 0.5 * 1500 * f * f - 60 * f;
    rot += 7 * f;
    a = 1 - sm(sat((f - 0.6) / 0.35));
  }
  const fw = [Math.cos(w.ang), Math.sin(w.ang)];
  drawBit(x, y, r, col, {
    rot,
    look: [lerp(lerp(fw[0], -fw[0], bk), 0.6, dn), lerp(lerp(fw[1], -0.4, bk), 1, dn)],
    wide: k,
    sq: 0.5 * (1 - sm(sat(t / 0.15))),
    step: 7 + t * 9,
    a,
  });
}

/* ------------------------------------------------------------ the chip's eye
   The chip is the robot's mind, and its one eye shows how it feels, with no signs or symbols: lids in the chip's own
   colour reshape the eye (half shut and drooping while it sleeps, slanted under a raised brow while it worries, an arc
   from below when it is happy), and the pupil rolls round while it is dizzy.
   o (all 0 to 1 unless said):
   look: [x, y] where the pupil points, -1 to 1
   col: the pupil's colour (lid: the chip's colour, behind the eye)
   swell: the pupil swelling as a move fires
   sleep, worry, happy, wide (alarm: the eye grows and the pupil shrinks)
   blink: 0 open, 1 shut
   dizzy: seconds into a dizzy spell (the lid droops and the pupil rolls round), or negative for none */
function chipEye(x, y, r, o) {
  const lid = o.lid || SP.light,
    wide = o.wide || 0,
    R = r * (1 + 0.12 * wide),
    lk = o.look || [0, 0];
  ctx.save();
  // clipped a hair wider than the eye, so the lids cover its edge cleanly
  ctx.beginPath();
  ctx.arc(x, y, R + 1.5, 0, TAU);
  ctx.clip();
  circ(x, y, R, SP.ink);
  // a dizzy spell (o.dizzy is how long it has gone on, up to 0.9 s): the lid droops and the pupil rolls round slowly,
  // winding down as it comes to
  const dz = o.dizzy >= 0 ? sm(sat(o.dizzy / 0.14)) * (1 - sm(sat((o.dizzy - 0.6) / 0.3))) : 0,
    an = (o.dizzy || 0) * 9,
    pr = R * 0.4 * (1 + 0.24 * (o.swell || 0)) * (1 - 0.42 * wide);
  if (pr > 0.3)
    circ(
      x + (lk[0] * (1 - dz) + 0.5 * dz * Math.cos(an)) * R * 0.34,
      y + (lk[1] * (1 - dz) + 0.5 * dz * Math.sin(an)) * R * 0.3 + (o.sleep || 0) * R * 0.3,
      pr,
      o.col || SP.light
    );
  ctx.fillStyle = lid;
  // the top lid: down to shut, half down and breathing while it sleeps, drooping while it is dizzy, and a little way
  // down (tipped a touch) while it worries
  const top = Math.max(
    o.blink || 0,
    0.5 * (o.sleep || 0) + 0.04 * (o.sleep || 0) * Math.sin(clock * 2.2),
    0.4 * dz,
    0.16 * (o.worry || 0)
  );
  if (top > 0.002) {
    const yl = y - R + 2 * R * top,
      tl = (o.worry || 0) * R * 0.1 * (1 - (o.blink || 0));
    ctx.beginPath();
    ctx.moveTo(x - R * 1.3, y - R * 1.4);
    ctx.lineTo(x + R * 1.3, y - R * 1.4);
    ctx.lineTo(x + R * 1.3, yl + tl);
    ctx.lineTo(x - R * 1.3, yl - tl);
    ctx.closePath();
    ctx.fill();
  }
  // happy: a lid from below with a round top, which leaves the eye as a smiling arc
  if ((o.happy || 0) > 0.002) circ(x, y + R * (2.25 - 1.6 * o.happy), R * 1.2, lid);
  ctx.restore();
  // a brow over it: worried, its inner end (toward the moves) goes up; alarmed, it shoots up high and level
  const bw = o.worry || 0,
    bro = Math.max(bw, 0.85 * wide);
  if (bro > 0.02) {
    const a0 = ctx.globalAlpha,
      lift = R * (1.3 + 0.25 * wide),
      tilt = R * 0.24 * bw;
    ctx.globalAlpha = a0 * sat(bro * 1.5);
    ctx.strokeStyle = SP.ink;
    ctx.lineWidth = R * 0.17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - R * 0.7, y - lift - tilt);
    ctx.quadraticCurveTo(x, y - lift - R * 0.14, x + R * 0.7, y - lift + tilt);
    ctx.stroke();
    ctx.globalAlpha = a0;
  }
}

/* ------------------------------------------------------------ confetti
   A burst of flat paper bits in the game's colours, thrown up and out of (ox, oy) and tumbling down, t seconds after
   the burst. k scales it; n pieces. The same throw every time, so it can be stepped through frame by frame */
const CONF_COLS = () => [SP.blue, SP.orange, SP.yellow, SP.red, SP.white, '#2FBF71'];
function confetti(ox, oy, t, k, n) {
  if (t <= 0 || t > 2.4 || RM) return;
  const hh = q => {
      const v = Math.sin(q * 12.9898 + 4.1) * 43758.5453;
      return v - Math.floor(v);
    },
    cols = CONF_COLS(),
    a0 = ctx.globalAlpha;
  for (let q = 0; q < (n || 34); q++) {
    const a = hh(q),
      b = hh(q + 40),
      c = hh(q + 80),
      vx = (a - 0.5) * 760 * k,
      vy = -(300 + b * 460) * k,
      x = ox + vx * t - vx * 0.35 * t * t,
      y = oy + vy * t + 0.5 * 1250 * k * t * t;
    ctx.save();
    ctx.globalAlpha = a0 * (1 - sm(sat((t - 1.7) / 0.6)));
    ctx.translate(x, y);
    ctx.rotate(q + (c - 0.5) * 16 * t);
    ctx.scale(1, Math.cos(t * (6 + c * 8) + q));
    ctx.fillStyle = cols[q % cols.length];
    ctx.fillRect(-5 * k * (0.7 + c * 0.6), -3 * k, 10 * k * (0.7 + c * 0.6), 6 * k);
    ctx.restore();
  }
  ctx.globalAlpha = a0;
}

/* ------------------------------------------------------------ live parts
   Pieces the title's Wiring panel uses (the robot brain uses some of them too): a pulse running down a wire, the
   drops of one that ran out of a loose plug, and a move row that acts its move out in step with the robot. (Their
   slot-machine reels are in 23-reels.js, with every other reel.) */

/* a pulse: the signal running down wire P (wd wide), u (0 to 1) of the way along. It is a bead that swells the wire,
   with a light core; behind it the wire's core stays lit back to tail (0 to 1), so you can see the way it went.
   a: how strongly the bead is drawn (it shrinks into the plug as it arrives) */
function wirePulse(P, u, tail, wd, col, a) {
  if (u <= 0) return;
  if (u - tail > 0.01) drawCable(P, mixH(col, SP.white, 0.62), tail, u, 0, wd * 0.36);
  if (a <= 0.01) return;
  const p = bez(P, sat(u));
  circ(p[0], p[1], wd * 0.88 * a, col);
  circ(p[0], p[1], wd * 0.42 * a, SP.white);
}
// a pulse that ran out of the end of a loose plug at (x, y), pointing along ang: t seconds on, three drops of it fall
// away and shrink
function pulseLeak(x, y, ang, t, wd, col) {
  if (t < 0 || t > 0.6) return;
  for (let k = 0; k < 3; k++) {
    const f = t - k * 0.06;
    if (f <= 0) continue;
    const v = 60 + 25 * k,
      dx = Math.cos(ang) * v * f + (k - 1) * 16 * f,
      dy = Math.sin(ang) * v * f + 0.5 * 1100 * f * f,
      r = wd * (0.42 - 0.08 * k) * (1 - sm(sat((f - 0.18) / 0.26)));
    if (r > 0.3) circ(x + dx, y + dy, r, col);
  }
}

/* a move printed on the chip that acts its move out in step with the robot, for the title's Wiring panel. It is laid
   out like moveRow (lit by a strip run in from its socket in the colour of the wire that fired it), with a bigger
   picture, and the row puffs up while its move runs. w is the room it has: it never puffs up past that, and a row too
   wide for it at rest is drawn a little smaller. o: lit, col and sd as for moveRow, plus
   pop: the row's swell over its rest size (0 for none), and act, where the robot is in the move (null when idle):
   c: crouched for a jump (0 to 1); u: how far through the air (0 to 1, or -1 on the floor); land: seconds since it
   touched down (or -1); fall: seconds since it crashed partway through (or -1); duck: how far down under the bar (0 to
   1); aim: taking aim at a bug (0 to 1); fire: seconds since the zap went (or -1). The acting shows only while the row
   is lit */
function moveRowLive(j, x, y, w, h, o) {
  o = o || {};
  const lit = sat(o.lit || 0),
    sd = o.sd || 0,
    fs = h * 0.46,
    gr = h * 0.34,
    x0 = x + sd,
    gx = x0 + h * 0.22 + gr,
    tx = gx + gr * 1.25 + h * 0.12,
    pw = tx - x0 + measure(MOVE_N[j], fs, 'normal') * 0.94 + h * 0.3, // the lit strip, at full size
    k = Math.min(1 + (o.pop || 0), (w - sd) / pw);
  ctx.save();
  ctx.translate(x0, y);
  ctx.scale(k, k);
  ctx.translate(-x0, -y);
  liveStrip(x0, y, pw, h * 1.05, o, ink => {
    moveAct(j, gx, y, gr, ink, lit > 0.01 ? Object.assign({ on: sat(lit * 3) }, o.act) : null);
    text(MOVE_N[j], tx, y + fs * 0.36, fs, ink, { wt: 800, st: 'normal' });
  });
  ctx.restore();
}
// move j's picture (as moveGlyph draws it, centred on (x, y), about 2r across, in col), acting out where the robot is
// in the move (act, as for moveRowLive). The hop and the leap get a dot for the robot that crouches, flies the arc and
// squashes as it lands; the duck arrow folds down under its bar and stays down while the robot slides; the bolt draws
// in while it takes aim and kicks as it fires
function moveAct(j, x, y, r, col, a) {
  if (!a) return moveGlyph(j, x, y, r, col, -1);
  if (j === 1) {
    const d = sat(a.duck || 0);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = r * 0.23;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.85, y - r * 0.62);
    ctx.lineTo(x + r * 0.85, y - r * 0.62);
    ctx.moveTo(x, y - r * (0.2 - 0.5 * d));
    ctx.lineTo(x, y + r * (0.7 + 0.12 * d));
    ctx.moveTo(x - r * 0.36, y + r * (0.34 + 0.12 * d));
    ctx.lineTo(x, y + r * (0.7 + 0.12 * d));
    ctx.lineTo(x + r * 0.36, y + r * (0.34 + 0.12 * d));
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (j === 3) {
    const aim = a.fire >= 0 ? 0 : sat(a.aim || 0),
      s = 1 - 0.16 * aim;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.06 * aim * Math.sin(clock * 50));
    ctx.scale(s, s);
    moveGlyph(3, 0, 0, r, col, a.fire >= 0 ? a.fire / 0.6 : -1);
    ctx.restore();
    return;
  }
  moveGlyph(j, x, y, r, col, -1);
  // the arc moveGlyph draws for this move, and the robot on it
  const half = (j === 0 ? 0.62 : 0.9) * r,
    top = (j === 0 ? 0.95 : 1.2) * r,
    y0 = y + 0.34 * r,
    rd = r * 0.32;
  let p = [x - half, y0],
    sx = 1,
    sy = 1;
  if (a.u >= 0) {
    p = glyphArc(x - half, x + half, y0, top, a.u);
    // stretched as it rises and falls, round at the top
    const st = 0.24 * Math.abs(1 - 2 * a.u);
    sx = 1 - st * 0.6;
    sy = 1 + st;
  } else {
    sx = 1 + 0.45 * (a.c || 0);
    sy = 1 - 0.4 * (a.c || 0);
  }
  const L = a.land >= 0 ? landing(a.land, 1) : null;
  if (L) {
    sx += 0.5 * L.sq;
    sy -= 0.55 * L.sq;
  }
  // crashed partway: it drops off the arc
  if (a.fall > 0) p = [p[0] - r * 0.5 * a.fall, p[1] + 30 * r * a.fall * a.fall];
  ctx.save();
  ctx.globalAlpha *= (a.on === undefined ? 1 : a.on) * (a.fall > 0 ? 1 - sm(sat(a.fall / 0.35)) : 1);
  ctx.translate(p[0], p[1] + rd * (1 - sy));
  ctx.scale(sx, sy);
  circ(0, 0, rd, col);
  ctx.restore();
}

/* ------------------------------------------------------------ rolling lines and presses
   Pieces the robot brain on the Test page uses: words that roll over like a slot-machine reel when they change, and
   a chip that dips as it is pressed. */

// a line of words that rolls like a reel whenever it changes: the old line goes up out of its window as the new one
// comes up from below, runs a touch past and settles, so two lines are never drawn over each other. It shows v (any
// string; '' shows nothing) in a window w by h whose left end is x and middle is y; draw(v) draws one line with the
// window's left middle at the origin. A change that comes while it is still rolling carries on from where it is.
// d: how long a roll takes
const reelLines = {};
function reelText(id, v, x, y, w, h, draw, d) {
  const m = reelLines[id] || (reelLines[id] = { list: [v], from: 0, t: -9, d: 0.22 });
  if (v !== m.list[m.list.length - 1]) {
    const pos = lineRoll(m),
      gone = Math.max(0, Math.floor(pos) - 1); // lines that have rolled well out of sight are forgotten
    m.list.push(v);
    m.list.splice(0, gone);
    m.from = pos - gone;
    m.t = clock;
    m.d = d || 0.22;
  }
  drawReel(x + w / 2, y, w, h, lineRoll(m), 1e6, k => {
    if (!m.list[k]) return;
    ctx.translate(-w / 2, 0);
    draw(m.list[k]);
  });
}
// where a rolling line's reel is: from where it was when the last change came, on to its newest line. It picks up
// speed, slows, goes a touch past and settles back, like reelRoll but with a smaller overshoot, for words
function lineRoll(m) {
  const to = m.list.length - 1,
    u = (clock - m.t) / m.d;
  if (u >= 1 || RM) return to;
  if (u <= 0) return m.from;
  const w = Math.min(1, u / 0.8),
    v = sat((u - 0.45) / 0.55);
  return m.from + (to - m.from) * w * w * (3 - 2 * w) + 0.14 * Math.sin(Math.PI * v) * (1 - v);
}
// how far in a chip is pressed, t seconds after it was pressed: it dips, comes back up a hair past its rest and
// settles (0 at rest; scale it by how deep the press goes). Before it is pressed (t below 0) it is at rest
const pressDip = t => (t <= 0 || RM ? 0 : E.wobble(t, 9, 22));
