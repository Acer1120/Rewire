'use strict';

/* ============================================================ the mind
   Inside the robot the colours flip. Its core is the same rounded square, white now, and wires run into it from the edges.
   One wire has come loose: that is the mistake to fix. On a combo level the chip has a fifth pin, Combo, and the combo
   itself hangs under the chip like a cartridge: function combo() with two reels, one per step, that roll to a new move
   when you tap them. */
// the four wires' colours, one per sensor, and the two wires that go out to the right
const CABC = [SP.blue, SP.orange, SP.yellow, SP.red],
  OUTC = [SP.white, SP.blue];
const portYs = hv => {
  const bot = Math.min(690, hv - DOCKW - 50),
    gap = Math.max(76, Math.min(120, (bot - 210) / 3));
  return [bot - 3 * gap, bot - 2 * gap, bot - gap, bot];
};
// each pin's move is written on the chip, between the pin and the eye. On a small screen those words can't shrink past
// their smallest size, so the chip grows to keep them clear of the eye, as far as the room between the program and the
// dock allows (and the words move a little closer to the pins if that is not enough). Worked out once per size
let chipFit = null;
function mindChip() {
  const key = W + 'x' + H + DOCKW + hasCombo();
  if (chipFit && chipFit.key === key) return chipFit;
  const grow = Math.max(0, ...MOVE_N.map(n => lblW(n, 15) - (lblW(n, 100) * 16.5) / 110)) / 0.2,
    top = -104, // the program's bottom edge, and a little air
    fn = hasCombo() ? FN_H : 0, // the combo's cartridge, under the chip
    bot = H / 2 / K - DOCKW + 24,
    cs = Math.min(280 + grow, Math.max(280, (bot - top) / (1 + fn)));
  return (chipFit = {
    key,
    cs,
    cy: clamp(55, top + cs / 2, Math.max(top + cs / 2, bot - cs / 2 - fn * cs)),
    lx: Math.max(8, 14 - (280 + grow - cs) * 0.2),
  });
}
// where everything on the Mind goes for this screen, in page units: the chip (cx, cy, cs its size), the pins down its
// left (pinL) and right (pinR), where the wires come in (ys) and go out (yo), and the combo's cartridge (fn)
const mindGeo = () => {
  const cf = PORT ? null : mindChip(),
    cx = P2(330, 0),
    cy = PORT ? -10 : cf.cy,
    cs = PORT ? 360 : cf.cs,
    half = W / 2 / K,
    hv = H / 2 / K;
  return {
    cx,
    cy,
    cs,
    lx: PORT ? 14 : cf.lx, // where the pins' words start, right of each pin
    xL: -half - 40,
    xR: half + 40,
    // where the wires come in on the left. On a tall screen they bunch up above the dock, so its words never sit on
    // top of a wire or its sensor's tag
    ys: PORT ? portYs(hv) : [15, 115, 215, 300].map(v => v - Math.max(0, 300 - (hv - DOCKW - 34))),
    yo: PORT ? [portYs(hv)[1] - 30, portYs(hv)[3] + 20] : [200, 330].map(v => Math.min(v, hv - 40)),
    pinL: (hasCombo() ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.3, -0.1, 0.1, 0.3]).map(f => [cx - cs / 2, cy + f * cs]),
    pinR: [-0.15, 0.15].map(f => [cx + cs / 2, cy + f * cs]),
    // the combo's cartridge: its middle, size, and its two reels' middles
    fn: hasCombo() ? fnGeo(cx, cy, cs) : null,
  };
};
// the cartridge is FN_H chip-sizes tall (with the gap over it), and sits just under the chip
const FN_H = 0.42;
function fnGeo(cx, cy, cs) {
  const top = cy + cs * 0.56,
    h = cs * 0.34,
    rw = cs * 0.36,
    rh = cs * 0.15;
  return {
    x: cx,
    y: top + h / 2,
    w: cs * 0.92,
    h,
    top,
    rw,
    rh,
    reels: [-1, 1].map(k => [cx + k * cs * 0.225, top + h * 0.64]),
  };
}
/* the reels: each one is a strip of the four moves behind a window, like a slot machine. Tapping one rolls it on to the
   next move, with a full spin first if it was standing still; it slows, overshoots a touch and clicks into place. Its
   place is a number of moves (p), worked out from when the roll started, so it is the same every frame it is drawn */
const comboReels = [0, 1].map(() => ({ from: 0, to: 0, t0: -9, d: 0.4, v: -1 }));
const reelAt = r => lerp(r.from, r.to, reelLand((clock - r.t0) / r.d));
// on a level change (or anything else that set the combo), the reels just show it
function reelSync() {
  if (!game.combo) return;
  comboReels.forEach((r, k) => {
    const v = game.combo[k];
    if (r.v !== v && clock - r.t0 > r.d) Object.assign(r, { from: v, to: v, t0: -9, v });
  });
}
// roll step k of the combo on by dir (1 or -1), with its clicks
function rollReel(k, dir) {
  if (!game.combo) return;
  const r = comboReels[k],
    now = reelAt(r),
    still = clock - r.t0 > r.d;
  game.combo = game.combo.slice();
  game.combo[k] = (game.combo[k] + dir + 4) % 4;
  r.v = game.combo[k];
  r.from = now;
  r.to = Math.round(r.to) + dir * (still ? 5 : 1);
  r.t0 = clock;
  r.d = clamp(0.22 + 0.055 * Math.abs(r.to - now), 0.3, 0.6);
  // a click for each move that rolls past the window, then the clunk as it lands
  let last = Math.floor(now + 0.5),
    n = 0;
  for (let i = 1; i <= 40; i++) {
    const p = lerp(r.from, r.to, reelLand(i / 40)),
      c = Math.floor(p + 0.5);
    if (c !== last && n < 7) {
      sfx('ratchet', { p: 0.85 + 0.06 * n, v: 0.45, dt: (i / 40) * r.d });
      n++;
    }
    last = c;
  }
  sfx('clunk', { p: 1.5, v: 0.4, dt: r.d * 0.62 });
  if (game.flag && game.flag.L === game.cur && game.flag.combo) game.flag = null;
  save();
}
// a point u (0 to 1) of the way along cubic curve P (four points)
const bez = (P, u) => {
  const v = 1 - u;
  return [
    v * v * v * P[0][0] + 3 * v * v * u * P[1][0] + 3 * v * u * u * P[2][0] + u * u * u * P[3][0],
    v * v * v * P[0][1] + 3 * v * v * u * P[1][1] + 3 * v * u * u * P[2][1] + u * u * u * P[3][1],
  ];
};
// plugs you pulled out stay where you let go of them (for this level), instead of flying back to a spot of their own
const mindLoose = { L: -1, at: [null, null, null, null] };
// where a loose plug hangs: where you dropped it, or (as the level starts) below and left of the chip, one spot per
// wire. It sways a little either way
function loosePlug(G, i, t) {
  const p = G.pinL[i],
    sway = [16 * Math.sin(t * 1.3 + i * 1.9), 5 * Math.cos(t * 2.6 + i)],
    at = mindLoose.L === game.cur && mindLoose.at[i];
  if (at) return [at[0] + sway[0] * 0.4, at[1] + sway[1] * 0.6];
  return [p[0] - P2(150, 70) - P2(70, 30) * (3 - i) + sway[0], p[1] + P2(130, 250) + sway[1]];
}
// a plug let go of at (x, y) away from any pin: it stays there, kept on the board and clear of the chip
function leaveLoose(G, i, x, y) {
  if (mindLoose.L !== game.cur) mindLoose.at = [null, null, null, null];
  mindLoose.L = game.cur;
  const px = G.pinL[0][0],
    ys = G.pinL.map(q => q[1]);
  mindLoose.at[i] = [
    clamp(x, G.xL + 60, px - 60),
    clamp(y, Math.min(...ys) - P2(160, 120), Math.max(...ys) + P2(230, 300)),
  ];
}
// wires that share a pin (chapter 3 on) stack on it like piggyback plugs, each one a plug's width further out, so every
// one of them can be seen and picked up: the order of the wires sharing pin j, and how far out wire i sits
const PIGGY = 36;
const sharing = (wire, j, skip) => [0, 1, 2, 3].filter(k => wire[k] === j && k !== skip);
let wdrag = null; // a plug in the hand: { i, x, y, live }
// the six wires as cubic curves: four in from the left edge (to their pins, hanging loose, or held), two out to the right
function cablePts(G, t, plug, drop, wire) {
  wire = wire || game.wire;
  const out = [];
  for (let i = 0; i < 4; i++) {
    const y0 = G.ys[i],
      P0 = [G.xL, y0],
      sw = Math.sin(t * 0.9 + i * 1.7),
      held = wdrag && wdrag.live && wdrag.i === i,
      wg = hintWig(i); // the hint (21-hint-show.js) wiggles the wire under its lens; 0 for every other wire
    if (wire[i] >= 0 && !held) {
      const on = sharing(wire, wire[i], wdrag && wdrag.live ? wdrag.i : -1),
        k = on.indexOf(i),
        P3 = [G.pinL[wire[i]][0] - k * PIGGY, G.pinL[wire[i]][1]],
        // stacked cables come in at their own angles (the outer ones from further below), so they don't lie on top of
        // each other on the way in
        fan = on.length > 1 ? (k - (on.length - 1) / 2) * 46 : 0;
      out.push([
        P0,
        [lerp(G.xL, P3[0], 0.38) + 8 * Math.sin(t * 0.7 + i), y0 + 120 + 10 * sw + wg + fan],
        [P3[0] - 150 - k * 20, P3[1] - wg * 1.6 + fan],
        P3,
      ]);
      continue;
    }
    const D = held ? [wdrag.x, wdrag.y] : loosePlug(G, i, t);
    if (!held) D[1] -= drop || 0;
    out.push([
      P0,
      [lerp(G.xL, D[0], 0.45), y0 + 150 + 10 * sw + wg],
      held ? [D[0] - 150, D[1] + 30] : [D[0] - 40 - wg * 1.6, D[1] + 60],
      D,
    ]);
  }
  for (let k = 0; k < 2; k++) {
    const P0 = G.pinR[k],
      y1 = G.yo[k];
    out.push([
      P0,
      [P0[0] + 190, P0[1]],
      [lerp(P0[0], G.xR, 0.62), y1 + 110 + 8 * Math.sin(t * 0.8 + k * 2)],
      [G.xR, y1],
    ]);
  }
  return out;
}
// wire P (a cubic curve) drawn from u0 to u1 of the way along, in col, wd wide (12 by default)
function drawCable(P, col, u0, u1, plugAng, wd) {
  if (u1 - u0 < 1e-3) return;
  const N = 44;
  ctx.beginPath();
  for (let j = 0; j <= N; j++) {
    const p = bez(P, lerp(u0, u1, j / N));
    ctx[j ? 'lineTo' : 'moveTo'](p[0], p[1]);
  }
  ctx.strokeStyle = col;
  ctx.lineWidth = wd || 12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}
// a wire's end: a round plug a little wider than the wire
function plugAt(x, y, ang, col, s) {
  if (s > 0) circ(x, y, 11 * s, col);
}
// what reads on top of colour col: white on blue and red, ink on the rest
const dotOn = col => (col === SP.blue || col === SP.red ? SP.white : SP.ink);
// the pin under a held plug, if it is close enough to snap to
function pinNear(G, x, y) {
  let best = -1,
    bd = 78;
  G.pinL.forEach((p, j) => {
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (d < bd) {
      bd = d;
      best = j;
    }
  });
  return best;
}
// the chip, for the Mind's geometry G. o (all optional, 0 to 1): chip, its size; pins, how far they stick out; core, its
// eye's core; boost, how lit it is; labels, its pins' words (and the combo's cartridge); hot, the pin a plug is over;
// reelHot, the combo reel under the pointer
function drawChip(G, o) {
  const { cx, cy, cs } = G,
    pins = o.pins === undefined ? 1 : o.pins,
    ch = o.chip === undefined ? 1 : o.chip,
    sz = ch <= 0 ? 0 : cs * lerp(0.42, 1, ch);
  if (pins > 0) {
    G.pinL.forEach(([px, py], j) => {
      const dead = pinDead(j);
      ctx.fillStyle = dead ? '#5A5A58' : SP.white;
      ctx.fillRect(px - 22 * pins, py - 7, 22 * pins + 2, 14);
      if (dead && pins >= 1) {
        ctx.strokeStyle = SP.red;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - 30, py - 12);
        ctx.lineTo(px - 12, py + 12);
        ctx.moveTo(px - 12, py - 12);
        ctx.lineTo(px - 30, py + 12);
        ctx.stroke();
      }
    });
    ctx.fillStyle = SP.white;
    for (const [px, py] of G.pinR) ctx.fillRect(px - 2, py - 7, 22 * pins + 2, 14);
  }
  // the combo's cartridge comes out from behind the chip with the labels, and goes back in with them
  const la = o.labels === undefined ? 0 : o.labels;
  if (G.fn && ch >= 0.98) drawFnCart(G, la, o.reelHot === undefined ? -1 : o.reelHot);
  if (sz > 0.5) {
    rr(cx, cy, sz, sz, sz * 0.2);
    ctx.fillStyle = SP.white;
    ctx.fill();
    circ(cx, cy, cs * 0.3, SP.ink);
  }
  circ(cx, cy, cs * 0.1 * (o.core === undefined ? 1 : o.core) * (1 + (o.boost || 0) * 0.3), SP.white);
  // each pin's move, written on the chip beside it (a scorch mark where the label burnt off and no test has shown it yet)
  if (la > 0.01 && ch >= 0.98) {
    G.pinL.forEach(([px, py], j) => {
      const kn = knownPin(j),
        dead = pinDead(j),
        hot = o.hot === j,
        fs = P2(15, 17);
      ctx.globalAlpha = la * (dead ? 0.4 : 1);
      const lx = G.lx === undefined ? 14 : G.lx;
      if (hot) {
        rr(px + lx + 32, py, 76, 30, 15);
        ctx.fillStyle = dead ? SP.red : SP.ink;
        ctx.fill();
      }
      if (!kn && !dead) {
        scorch(px + lx, py, fs, hot ? SP.white : SP.ink);
        return;
      }
      const lab = j === COMBO ? 'Combo' : dead ? 'Burnt' : MOVE_N[pinMove(j)];
      lbl(lab, px + lx, py + P2(5.5, 7), hot ? SP.white : SP.ink, { size: fs });
    });
    ctx.globalAlpha = 1;
  }
}
// where a pin's label has burnt off: a sooty smudge in its place, a blob with a couple of specks, starting at x
function scorch(x, y, fs, col) {
  const a0 = ctx.globalAlpha,
    w = fs * 2.4;
  ctx.globalAlpha = a0 * 0.3;
  rr(x + w / 2, y, w, fs * 0.8, fs * 0.4);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.globalAlpha = a0 * 0.45;
  circ(x + w * 0.22, y - fs * 0.05, fs * 0.2, col);
  circ(x + w * 0.62, y + fs * 0.08, fs * 0.15, col);
  circ(x + w + fs * 0.35, y - fs * 0.3, fs * 0.09, col);
  ctx.globalAlpha = a0;
}
// the combo's cartridge: "function combo()" over two reels, first move on the left, second on the right. k (0 to 1)
// slides it out from behind the chip; hot is the reel under the pointer
function drawFnCart(G, k, hot) {
  const F = G.fn,
    cs = G.cs,
    e = E.o4(sat(k));
  if (e <= 0.001) return;
  const blind = lvl().blind,
    fl = game.flag && game.flag.L === game.cur && game.flag.combo ? game.flag.step : -1;
  ctx.save();
  ctx.translate(0, -(1 - e) * (F.h + cs * 0.1));
  // two legs plug it into the bottom of the chip
  ctx.fillStyle = SP.white;
  for (const sx of [-1, 1]) ctx.fillRect(F.x + sx * cs * 0.3 - cs * 0.035, F.top - cs * 0.08, cs * 0.07, cs * 0.1);
  rr(F.x, F.y, F.w, F.h, cs * 0.07);
  ctx.fill();
  lbl('function combo()', F.x - F.w / 2 + cs * 0.055, F.top + F.h * 0.27, rgba(SP.ink, 0.6), {
    size: P2(14, 17),
    wt: 800,
  });
  arrowR(F.x, F.reels[0][1], cs * 0.028, rgba(SP.ink, 0.45), cs * 0.011);
  const fs = F.rh * 0.4;
  F.reels.forEach(([rx, ry], j) => {
    const hv = ease1('reelHov' + j, hot === j ? 1 : 0, 22),
      s = 1 + 0.04 * hv;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(s, s);
    rr(0, 0, F.rw, F.rh, F.rh * 0.26);
    ctx.fillStyle = SP.ink;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the moves come down into the window, and the ones either side peek in at its edges, faded
    drawReel(
      0,
      0,
      F.rw,
      F.rh,
      reelAt(comboReels[j]),
      4,
      m => {
        const burnt = !blind && moveDead(m),
          col = burnt ? SP.red : SP.white;
        moveGlyph(m, -F.rw * 0.24, 0, F.rh * 0.22, col, -1);
        lbl(MOVE_N[m], -F.rw * 0.06, fs * 0.36, col, { size: fs, wt: 800 });
        if (burnt) {
          ctx.fillStyle = col;
          ctx.fillRect(-F.rw * 0.08, -1.5, lblW(MOVE_N[m], fs) + F.rw * 0.04, 3);
        }
      },
      { step: F.rh * 0.66, down: true, drum: 0, fade: 0.7, clip: false }
    );
    ctx.restore();
    // the step that crashed last test
    if (fl === j) {
      const u = (clock * 1.1) % 1;
      ctx.globalAlpha = 1 - u;
      rr(0, 0, F.rw + 14 * E.o4(u) + 6, F.rh + 14 * E.o4(u) + 6, F.rh * 0.3 + 6);
      ctx.strokeStyle = SP.red;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // pointed at: a ring round it, and the window lifts a touch
    if (hv > 0.01) {
      rr(0, 0, F.rw + 8, F.rh + 8, F.rh * 0.3 + 4);
      ctx.strokeStyle = rgba(SP.ink, 0.6 * hv);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  });
  ctx.restore();
}
// the words in the mind: the level, its hint, what each wire senses, and how to run it. a: 0..1 for fading in and out
// each sensor's label (sensorTag, the same as on the title) riding its own wire where it comes in at the left edge
// (dim when that thing is not on this course)
function drawMindText(G, a) {
  if (a <= 0.01) return;
  const L = lvl(),
    course = new Set(sensedOf(L.course)),
    P = cablePts(G, clock, 0, 0),
    xt = -W / 2 / K + P2(44, 30);
  for (let i = 0; i < 4; i++) {
    const on = course.has(SENS[i]),
      lab = SENS_N[i],
      fs = P2(13, 22);
    const tw = lblW(lab, fs) + fs * 3.2;
    let u = 0;
    for (let k = 0; k <= 60; k++) {
      const q = bez(P[i], k / 120);
      if (q[0] >= xt) {
        u = k / 120;
        break;
      }
    }
    const q = bez(P[i], u);
    ctx.globalAlpha = a;
    sensorTag(i, xt, q[1], tw, fs * 2.1, { dim: on ? 0 : 1, run: 0 });
  }
  ctx.globalAlpha = 1;
}
// inside the robot: faint board traces behind the wires. They light up near the pointer, and now and then a blip of data runs along one.
let PCB = null;
function pcbTraces(G) {
  const key = W + 'x' + H + PORT;
  if (PCB && PCB.key === key) return PCB;
  const g = 40,
    nx = Math.ceil((W / 2 / K + 60) / g),
    ny = Math.ceil((H / 2 / K + 60) / g),
    used = new Set(),
    list = [];
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ok = (i, j) =>
    !used.has(i + ',' + j) && !(Math.abs(i * g - G.cx) < G.cs * 0.78 && Math.abs(j * g - G.cy) < G.cs * 0.78);
  for (let tries = 0; list.length < (PORT ? 24 : 38) && tries < 900; tries++) {
    let i = Math.round((rnd() * 2 - 1) * nx),
      j = Math.round((rnd() * 2 - 1) * ny);
    if (!ok(i, j)) continue;
    const dx = rnd() < 0.5 ? -1 : 1,
      segs = [
        [dx, 0, 2 + ((rnd() * 6) | 0)],
        [dx, rnd() < 0.5 ? -1 : 1, 1 + ((rnd() * 3) | 0)],
        [dx, 0, 1 + ((rnd() * 6) | 0)],
      ],
      cells = [[i, j]];
    let bad = false;
    for (const [sx, sy, n] of segs)
      for (let k = 0; k < n && !bad; k++) {
        i += sx;
        j += sy;
        if (!ok(i, j)) bad = true;
        else cells.push([i, j]);
      }
    if (bad || cells.length < 4) continue;
    cells.forEach(([a, b]) => used.add(a + ',' + b));
    const pts = cells
        .filter((c, k) => k === 0 || k === cells.length - 1 || c[1] - cells[k - 1][1] !== cells[k + 1][1] - c[1])
        .map(([a, b]) => [a * g, b * g]),
      cum = [0];
    for (let k = 1; k < pts.length; k++)
      cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    list.push({ pts, cum, len: cum[cum.length - 1] });
  }
  return (PCB = { key, list });
}
function alongPcb(tr, u) {
  const d = clamp(u, 0, 1) * tr.len;
  let k = 1;
  while (k < tr.pts.length - 1 && tr.cum[k] < d) k++;
  const a = tr.pts[k - 1],
    b = tr.pts[k],
    f = (d - tr.cum[k - 1]) / Math.max(1e-6, tr.cum[k] - tr.cum[k - 1]);
  return lerpPt(a, b, f);
}
function drawPcb(G, f, L) {
  if (f <= 0) return;
  const P = pcbTraces(G),
    mwx = (ptr.x - W / 2) / K + cur.cx / L,
    mwy = (ptr.y - H / 2) / K + cur.cy / L;
  ctx.globalAlpha = f;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const gr = ctx.createRadialGradient(mwx, mwy, 0, mwx, mwy, 320);
  gr.addColorStop(0, 'rgba(255,255,255,.26)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  for (const t of P.list) t.pts.forEach((p, k) => ctx[k ? 'lineTo' : 'moveTo'](p[0], p[1]));
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,.055)';
  ctx.stroke();
  if (ptr.x >= 0) {
    ctx.strokeStyle = gr;
    ctx.stroke();
  }
  ctx.beginPath();
  for (const t of P.list)
    for (const e of [t.pts[0], t.pts[t.pts.length - 1]]) {
      ctx.moveTo(e[0] + 5, e[1]);
      ctx.arc(e[0], e[1], 5, 0, TAU);
    }
  ctx.strokeStyle = 'rgba(255,255,255,.09)';
  ctx.stroke();
  if (ptr.x >= 0) {
    ctx.strokeStyle = gr;
    ctx.stroke();
  }
  for (let k = 0; k < 4; k++) {
    const ph = clock / 3.6 + k * 0.27,
      tr = P.list[(k * 7 + Math.floor(ph) * 5) % P.list.length],
      u = (ph % 1) * 1.4 - 0.2;
    for (let j = 0; j < 7; j++) {
      const uu = u - (j * 70) / tr.len;
      if (uu < 0 || uu > 1) continue;
      const q = alongPcb(tr, uu);
      circ(q[0], q[1], 3 * (1 - j / 8), `rgba(255,255,255,${0.5 * (1 - j / 7)})`);
    }
  }
  ctx.globalAlpha = 1;
}
// current runs along a live wire as a short comet: a line that tapers off behind its head
function comet(P, u, r, col) {
  const N = 12,
    len = 0.075,
    a0 = ctx.globalAlpha; // drawn at whatever strength it is asked for, and left that way

  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  for (let j = 0; j < N; j++) {
    const a0 = u - len * (1 - j / N),
      a1 = u - len * (1 - (j + 1) / N);
    if (a1 <= 0) continue;
    const p0 = bez(P, Math.max(0, a0)),
      p1 = bez(P, a1);
    ctx.globalAlpha = (a0 * (j + 1)) / N;
    ctx.lineWidth = 2 * r * (0.25 + (0.75 * (j + 1)) / N);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();
  }
  ctx.globalAlpha = a0;
  const q = bez(P, u);
  circ(q[0], q[1], r, col);
}
// where the program sits on a wide screen (a tall one has no room for it), and a rounded box added to the current path
const PROG_BOX = [-120, -395, 630, -118];
function rrPath(x0, y0, x1, y1, r) {
  ctx.moveTo(x0 + r, y0);
  ctx.arcTo(x1, y0, x1, y1, r);
  ctx.arcTo(x1, y1, x0, y1, r);
  ctx.arcTo(x0, y1, x0, y0, r);
  ctx.arcTo(x0, y0, x1, y0, r);
  ctx.closePath();
}
// the Mind page: what it draws, as parts for the renderer (see 12-renderer.js)
const mind = {
  name: 'mind',
  live: true,
  bg: SP.ink,
  chrome: SP.white,
  title: ['Mind'],
  build(a) {
    const G = mindGeo(),
      t = clock,
      P = cablePts(G, t, 0, a.q('drop', 0));
    a.geo = G;
    reelSync();
    if (G.fn)
      G.fn.reels.forEach(([rx, ry], j) => a.hit('reel' + j, rx - G.fn.rw / 2, ry - G.fn.rh / 2, G.fn.rw, G.fn.rh));
    const pul = a.intro('pulse'),
      held = wdrag && wdrag.live ? wdrag.i : -1,
      hot = held >= 0 ? pinNear(G, wdrag.x, wdrag.y) : -1;
    let boost = 0;
    a.prop('pcb', 2.4, { x: 0, y: 0 }, () => {
      const fp = a.intro('pcb'),
        fc = a.intro('chip');
      // the traces keep clear of the program, so its words sit on plain dark
      ctx.save();
      if (!PORT) {
        ctx.beginPath();
        ctx.rect(-W / K, -H / K, (2 * W) / K, (2 * H) / K);
        rrPath(PROG_BOX[0] - 30, PROG_BOX[1] - 24, PROG_BOX[2] + 30, PROG_BOX[3] + 10, 40);
        ctx.clip('evenodd');
      }
      drawPcb(G, (fp >= 0 ? fp : 1) * Math.min(1, (fc >= 0 ? fc : 1) * 2), 2.4);
      ctx.restore();
    });
    for (let i = 0; i < 6; i++) {
      const isIn = i < 4,
        nm = isIn ? 'cab' + i : 'out' + (i - 4),
        col = isIn ? CABC[i] : OUTC[i - 4],
        on = !isIn || (wireOn(i) && i !== held);
      a.prop(nm, 1, { x: P[i][3][0], y: P[i][3][1] }, () => {
        const f = a.intro(nm);
        if (f <= 0) return;
        if (isIn && on) {
          drawCable(P[i], col, 1 - f, 1);
          if (f >= 1) {
            const q = P[i][3];
            // a plug stacked on another gets an ink rim, so each one reads on its own
            if (sharing(game.wire, game.wire[i], held).length > 1) circ(q[0] - 14, q[1], 14, SP.ink);
            plugAt(q[0] - 14, q[1], 0, col, 1);
          }
        } else if (isIn) {
          drawCable(P[i], col, 0, f);
          const q = bez(P[i], f);
          plugAt(q[0], q[1], 0, col, i === held ? 1.25 : 1);
          if (f >= 1 && i !== held) {
            const u = (clock * 0.9 + i * 0.3) % 1;
            ring(q[0], q[1], 14 + 22 * E.o4(u), 4 * (1 - u), col);
          }
        } else drawCable(P[i], col, 0, f);
        if (pul > 0 && on) {
          const u = (t * 0.42 + i * 0.29) % 1,
            r = 5 * pul * sat((1 - u) / 0.06) * sat(u / 0.06);
          if (r > 0.2) comet(P[i], u, r, dotOn(col));
        }
      });
      if (isIn) {
        const e = P[i][3],
          ex = on ? e[0] - 18 : e[0],
          // a plug stacked on a shared pin only owns its own width, so the one you point at is the one you get
          stacked = on && sharing(game.wire, game.wire[i], held).length > 1;
        if (stacked) a.hit('plug' + i, ex - PIGGY / 2 + 4, e[1] - 22, PIGGY, 44);
        else a.hit('plug' + i, ex - 34, e[1] - 22, 68, 44);
        a.prop('mark' + i, 1, { x: e[0], y: e[1] }, () => {
          if (a.intro(nm) < 1 || i === held) return;
          const px = on ? e[0] - 14 : e[0];
          if (game.sel === i) {
            ring(px, e[1], 19 + 3 * Math.sin(clock * 8), 4, SP.white);
          }
          if (game.flag && game.flag.L === game.cur && game.flag.si === i) {
            const u = (clock * 1.1) % 1;
            ring(px, e[1], 16 + 26 * E.o4(u), 5 * (1 - u), SP.red);
          }
        });
      }
      if (i < 4 && on) {
        const u = (t * 0.42 + i * 0.29) % 1,
          d = Math.min(u, 1 - u);
        boost += Math.exp(-(d / 0.035) * (d / 0.035)) * pul;
      }
    }
    a.prop('tags', 1, { x: 0, y: 0 }, () => drawMindText(G, a.intro('text')));
    // while a plug is picked up (tap to wire), every pin that will take it breathes
    if (game.sel >= 0)
      a.prop('pinglow', 1, { x: G.cx, y: G.cy }, () =>
        G.pinL.forEach((p, j) => {
          if (!pinDead(j)) ring(p[0] - 10, p[1], 15 + 4 * Math.sin(clock * 7 + j), 3, rgba(SP.white, 0.8));
        })
      );
    a.hero({
      x: G.cx,
      y: G.cy,
      r: G.cs * 0.5,
      hr: G.cs / 2,
      sq: 27.2,
      draw: () => {
        drawChip(G, {
          chip: a.intro('chip'),
          core: a.intro('core'),
          pins: a.intro('pins'),
          boost: Math.min(1, boost),
          labels: a.intro('text'),
          hot,
          reelHot: hov.reel,
        });
        if (hot >= 0) {
          const p = G.pinL[hot];
          ring(p[0] - 10, p[1], 26 + 3 * Math.sin(clock * 9), 4, pinDead(hot) ? SP.red : CABC[held]);
        }
        const dk = clock - st.deadT;
        if (dk < 0.5 && st.deadJ >= 0) {
          const p = G.pinL[st.deadJ];
          ring(p[0] - 20, p[1], 18 + 30 * E.o4(dk / 0.5), 5 * (1 - dk / 0.5), SP.red);
        }
      },
    });
    // the first level teaches itself: an arrow from the loose plug to HOP, then a ring round the core
    if (game.cur === 0 && !game.done[0] && held < 0)
      a.prop('coach', 1, { x: G.cx, y: G.cy }, () => {
        const k = a.intro('text');
        if (k <= 0) return;
        ctx.globalAlpha *= k;
        const ka = ctx.globalAlpha;
        if (!wireOn(0)) {
          const A0 = P[0][3],
            B0 = [G.pinL[0][0] - 16, G.pinL[0][1]],
            C0 = [lerp(A0[0], B0[0], 0.5), Math.min(A0[1], B0[1]) - P2(120, 160)];
          const pt = u => [
            lerp(lerp(A0[0], C0[0], u), lerp(C0[0], B0[0], u), u),
            lerp(lerp(A0[1], C0[1], u), lerp(C0[1], B0[1], u), u),
          ];
          ctx.strokeStyle = rgba(SP.white, 0.7);
          ctx.lineWidth = 3;
          ctx.setLineDash([2, 10]);
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let n = 0; n <= 40; n++) {
            const q = pt((n / 40) * 0.94);
            ctx[n ? 'lineTo' : 'moveTo'](q[0], q[1]);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          const q1 = pt(0.94),
            q0 = pt(0.88),
            an = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]);
          ctx.fillStyle = SP.white;
          ctx.beginPath();
          ctx.moveTo(q1[0] + Math.cos(an) * 14, q1[1] + Math.sin(an) * 14);
          ctx.lineTo(q1[0] + Math.cos(an + 2.5) * 14, q1[1] + Math.sin(an + 2.5) * 14);
          ctx.lineTo(q1[0] + Math.cos(an - 2.5) * 14, q1[1] + Math.sin(an - 2.5) * 14);
          ctx.fill();
          const u = E.io(sat(((clock * 0.55) % 1) * 1.25)),
            g = pt(u * 0.94);
          ctx.globalAlpha = ka * (1 - sat((u - 0.85) / 0.15));
          ring(g[0], g[1], 12, 3, SP.blue);
          ctx.globalAlpha = ka;
        } else {
          const u = (clock * 0.8) % 1;
          ring(G.cx, G.cy, G.cs * (0.12 + 0.22 * E.o4(u)), 6 * (1 - u), SP.white);
        }
      });
    {
      const x = P2(-730, -400),
        size = fit('Mind', P2(330, 500), P2(170, 300), BIG) * a.big,
        by = P2(-215, -470);
      title(a, 'Mind', x, by, size, SP.white, 0, BIG, 0.92);
      // the level you are fixing, over the title, and its stars once it is fixed (the dock under it has the hint)
      a.prop('kicker', 1, { x, y: by - size * 0.86 }, () => {
        const L = game.cur,
          fs = P2(26, 46),
          y = by - size * 0.86,
          n = `Level ${L + 1}`,
          o = { size: fs, wt: 450 },
          x1 = x + 4 + lblW(n, fs) + fs * 0.45,
          A = a.intro('text');
        ctx.globalAlpha *= A;
        lbl(n, x + 4, y, SP.white, o);
        lbl(LEVELS[L].name, x1, y, SP.white, { size: fs, wt: 800 });
        if (game.done[L]) {
          const r = fs * 0.36,
            sx = x1 + lblW(LEVELS[L].name, fs) + fs * 0.9;
          for (let k = 0; k < 3; k++) star(sx + k * r * 2.6, y - fs * 0.36, r, k < (game.stars[L] || 1), SP.white);
        }
      });
    }
    // the program the wires make, as code
    a.prop('program', 1, { x: 0, y: 0 }, () => drawMindProgram(PORT ? null : PROG_BOX, a.intro('text')));
    setIcon(a, SP.white);
  },
};
