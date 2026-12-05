'use strict';

/* ============================================================ the robot's brain, as code
   The wiring is a program: one rule per sensor, "if it sees a spike, hop". The Mind page shows that program as you
   change it. The Test page shows it running, one step at a time, for every thing on the course:
     1 Sense   the robot sees something coming
     2 Check   it goes down its rules in order, asking "is it this?", until one matches
     3 Act     it runs the move that rule is plugged into (or nothing, if the wire is loose)
     4 Result  it gets past, or it crashes, and you see why
   Everything here is worked out from the same lap plan the robot moves by, so the brain and the robot never disagree.
   A rule can call the combo instead of a move. Then Act runs the combo's two moves one after the other: the Mind shows
   the combo written out as a function under the rules, and the Test page lights the step it is on. */
const BRAIN = {
  look: 0.95, // it senses a thing this long before it meets it (or sooner, so it has decided in time)
  ahead: 0.62, // and at least this long before it starts the move
  sense: 0.12, // Sense lasts this long
  step: 0.13, // then each rule takes this long to check
  ask: 0.6, // how far into a rule's time the answer shows (the cursor has nearly got there)
  lead: 0.14, // the brain has decided at least this long before the robot moves
  call: 0.1, // the call runs down the matched rule's arrow in this long, and the move's chip goes in
  hold: 0.6, // the result stays up this long, unless the next thing comes sooner
};
const ROW0 = 1.1; // the Mind's program: its first rule sits this many rows under its top (a row apart from there)
// how a rule reads: the move a sensor's wire is plugged into, or why there is none
function ruleMove(wire, i, L, lv) {
  const j = wire[i];
  if (j < 0) return { txt: 'nothing', none: true };
  if (j === COMBO) return { txt: 'combo()', mv: 'combo', combo: true };
  if (lv) return { txt: MOVES[j] + '()', mv: MOVES[j] };
  const mv = MOVES[pinMove(j, L)];
  return knownPin(j, L) ? { txt: mv + '()', mv } : { txt: `pin${j + 1}()`, mv, blind: true };
}
// the picture a rule's chip shows: its move's, the combo's, or none for a loose wire or a pin not yet known
const ruleGlyph = R => (R.none || R.blind ? -1 : R.combo ? COMBO : MOVES.indexOf(R.mv));
// on the first lap of a run that dropped in, the robot lands and stands a moment before it runs; the brain starts then
const brainFrom = (R, P) => {
  if (R.holdT === undefined) return undefined;
  const c0 = lapC(R.holdT, P);
  return pt < R.holdT ? Infinity : pt < R.holdT + P.T - c0 ? c0 : undefined;
};
/* what the brain is doing at lap time c: the thing it is dealing with (q), which step it is on (phase), which rule it
   is looking at (line, and lu, how far through that rule's time), and when each step of this thing starts (T: S sense,
   C check, M the match, R the result, E the end of the result). Between things, prev is the thing it last dealt with
   (on a lap after the first, the last thing of the lap before). from: the lap time the run really starts at (after
   the robot has landed and stood a moment); nothing is sensed before it */
function brainAt(P, c, from) {
  if (from !== undefined && c < from) return { phase: 'ready', line: -1, n: 0 };
  let q = null,
    tS = 0;
  for (const z of P.slots) {
    // it has to have decided before the move starts: a zap goes off well before the bug arrives (ta: when it first
    // acts, tA: when it meets the thing it sees). A rule further down takes longer to get to, so it starts sooner
    const need = Math.max(BRAIN.ahead, BRAIN.sense + BRAIN.step * (z.si + 1) + BRAIN.lead),
      s = Math.max(from === undefined ? -9 : from, Math.min(z.tA - BRAIN.look, z.ta - need));
    if (c >= s) {
      q = z;
      tS = s;
    }
  }
  if (!q) return { phase: 'wait', line: -1, n: 0, prev: from === undefined ? P.slots[P.slots.length - 1] : null };
  const tC = tS + BRAIN.sense,
    tM = tC + BRAIN.step * (q.si + 1),
    n = P.slots.indexOf(q) + 1,
    T = { S: tS, C: tC, M: tM, R: q.tr, E: q.tr + BRAIN.hold },
    at = o => Object.assign({ q, n, T }, o);
  if (c < tC) return at({ phase: 'sense', line: -1, u: c - tS });
  if (c < tM)
    return at({
      phase: 'check',
      line: Math.floor((c - tC) / BRAIN.step),
      lu: ((c - tC) % BRAIN.step) / BRAIN.step,
      u: c - tS,
    });
  // a combo's second step, once the robot gets to it
  const sub = q.combo ? (q.t2 !== undefined && c >= q.t2 - 0.08 ? 1 : 0) : -1;
  if (c < q.tr) return at({ phase: 'act', line: q.si, u: c - tM, sub });
  if (c < T.E || n === P.slots.length) return at({ phase: 'result', line: q.si, u: c - q.tr, sub });
  return { phase: 'wait', line: -1, n, prev: q };
}
// where the robot is in part p's move at lap time c, read off the lap plan the same way its pose is, so a move's
// picture acts the move out in step with it (see moveAct). null when the part has no move
function brainAct(P, p, c) {
  if (!p || !p.mv || p.t0 === undefined) return null;
  if (p.mv === 'zap') return { aim: sm(sat((c - p.zt + 0.3) / 0.3)), fire: c >= p.zt ? c - p.zt : -1 };
  const i = P.segs.findIndex(sg => Math.abs(sg.t0 - p.t0) < 1e-6 && sg.kind !== 'crash');
  if (i < 0) return null;
  const sg = P.segs[i],
    cut = P.segs[i + 1] && P.segs[i + 1].kind === 'crash', // it crashed partway through
    span = sg.hb - sg.ha,
    at = sat((segH(sg, sat((c - sg.t0) / (sg.t1 - sg.t0))) - sg.ha) / span);
  if (sg.kind === 'duck') return { duck: sm(sat(at / 0.22)) * (1 - sm(sat((at - 0.78) / 0.22))) };
  const fall = cut && c > sg.t1 ? c - sg.t1 : -1,
    down = sg.t1 - 0.06 * (sg.t1 - sg.t0); // the feet touch down a moment before the jump's segment ends
  if (c < sg.t0) return { c: sm(sat(1 - (sg.t0 - c) / 0.22)), u: -1, land: -1, fall };
  const w = jumpW(at);
  return { c: w > 0 ? 0 : 1, u: w > 0 ? w : -1, land: !cut && c >= down ? c - down : -1, fall };
}

// ---------------------------------------------------------------- the program, as the Mind page shows it

// the mark at the end of a row on the Mind page for the rule that crashed last test (resultMark's cross), at strength a
// and size k
function progMark(m, ex, cy, rh, a, k) {
  if (!m || a <= 0.01) return;
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * a;
  ctx.save();
  ctx.translate(ex, cy);
  ctx.scale(k, k);
  resultMark(0, 0, rh * 0.26, false);
  ctx.restore();
  ctx.globalAlpha = a0;
}
/* one rule written out as a line of code, in big plain type with nothing round the words: its thing's picture in its
   colour, "if spike", an arrow, and the move it calls ("hop()", or "nothing" in red for a loose wire). Returns the
   line's right end */
function progRow(i, x, cy, rh, fs, ink, rule) {
  const f = fs * 0.92,
    nm = SENS[i],
    gx = x + rh * 0.35 + fs * 0.42,
    ix = gx + fs * 0.8,
    nx = ix + lblW('if ', f),
    ax = nx + Math.max(lblW('spike', f), lblW(nm, f)) + fs * 0.55,
    mx = ax + fs * 1.3;
  thingGlyph(nm, gx, cy, fs * 0.5, mixH(CABC[i], SP.white, 0.25));
  lbl('if', ix, cy + fs * 0.36, rgba(ink, 0.5), { size: f });
  lbl(nm, nx, cy + fs * 0.36, ink, { size: f, wt: 800 });
  arrowR(ax + fs * 0.42, cy, fs * 0.3, rgba(ink, 0.45), fs * 0.1);
  lbl(rule.txt, mx, cy + fs * 0.36, rule.none ? SP.red : ink, { size: f, wt: 800 });
  return mx + lblW(rule.txt, f);
}
// the combo as code, plain: function combo() { duck() hop() }. o: steps (the moves), burnt (which are burnt out: red,
// struck through)
function drawFnRow(x, cy, rh, fs, ink, o) {
  const f = fs * 0.92,
    say = (t, xx, col, bold) => {
      lbl(t, xx, cy + fs * 0.36, col, bold ? { size: f, wt: 800 } : { size: f });
      return lblW(t, f);
    };
  let cx = x + rh * 0.35;
  cx += say('function', cx, rgba(ink, 0.5)) + fs * 0.4;
  cx += say('combo()', cx, ink, true) + fs * 0.45;
  cx += say('{', cx, rgba(ink, 0.5)) + fs * 0.45;
  for (let k = 0; k < 2; k++) {
    const t = MOVES[o.steps[k]] + '()',
      burnt = o.burnt && o.burnt[k],
      w = say(t, cx, burnt ? SP.red : ink, true);
    if (burnt) {
      ctx.strokeStyle = SP.red;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy);
      ctx.lineTo(cx + w + 2, cy);
      ctx.stroke();
    }
    cx += w + fs * 0.5;
  }
  say('}', cx, rgba(ink, 0.5));
}
/* the program on the Mind page: one row per sensor. o: id (which panel this is, for its own
   animation), hot (the row to light up: kind 'check' while you hold its wire, 'match' when you change it), marks (a
   mark per row), flag (a row that crashed last time), dim (rows for sensors not on this course), a (alpha), fn (the
   combo, written out as a sixth row). Nothing switches: the light on the hot row slides from row to row and turns the
   sensor's colour as it matches, and marks pop in and fade away */
const progUI = {};
function drawProgram(x, y, w, rh, wire, L, lv, o) {
  o = o || {};
  const fs = rh * 0.5,
    ink = o.ink || SP.white,
    A = o.a === undefined ? 1 : o.a,
    id = o.id || 'prog',
    hot = o.hot,
    U = progUI[id] || (progUI[id] = { y: hot ? hot.line : 0, a: 0, k: 0 });
  // it appears where it is needed, rather than sliding over from the last row
  if (hot && U.a < 0.05) springs1[id + 'y'] = { x: hot.line, v: 0, t: clock };
  U.y = ease1(id + 'y', hot ? hot.line : U.y, 22);
  U.a = ease1(id + 'a', hot ? 1 : 0, 22);
  U.k = ease1(id + 'k', hot && hot.kind !== 'check' ? 1 : 0, 22);
  ctx.globalAlpha = A;
  // red behind a row that crashed last time
  if (o.flag >= 0) {
    rr(x + w / 2, y + rh * (o.flag + ROW0), w, rh * 0.86, rh * 0.22);
    ctx.fillStyle = rgba(SP.red, 0.28);
    ctx.fill();
  }
  // the light on the row being looked at: a soft bar with a marker while it is checked, the sensor's colour once matched
  if (U.a > 0.01) {
    const cy = y + rh * (U.y + ROW0),
      li = clamp(Math.round(U.y), 0, 3),
      lc = U.y > 3.5 ? ink : CABC[li],
      pulse = hot && hot.kind === 'check' ? 0.08 * Math.sin(Math.PI * (hot.lu || 0)) : 0;
    rr(x + w / 2, cy, w, rh * 0.86, rh * 0.22);
    ctx.fillStyle = rgba(ink, (0.1 + pulse) * U.a * (1 - U.k));
    ctx.fill();
    ctx.fillStyle = rgba(lc, (U.y > 3.5 ? 0.12 : 0.3) * U.a * U.k);
    ctx.fill();
    ctx.fillStyle = rgba(ink, U.a * (1 - U.k));
    ctx.fillRect(x, cy - rh * 0.32, 5, rh * 0.64);
  }
  for (let i = 0; i < 4; i++) {
    const cy = y + rh * (i + ROW0);
    ctx.globalAlpha = A * (o.dim && o.dim[i] ? 0.38 : 1);
    const rule = ruleMove(wire, i, L, lv);
    progRow(i, x, cy, rh, fs, ink, rule);
    // the mark at the end of the row, popping in as it is set and fading as it goes
    const q = swap(id + 'mark' + i, (o.marks && o.marks[i]) || ''),
      e = sat((clock - q.t) / 0.24),
      ex = x + w - rh * 0.55;
    if (e < 1) progMark(q.prev, ex, cy, rh, 1 - e, 1 - 0.3 * e);
    progMark(q.v, ex, cy, rh, q.prev === undefined ? 1 : sat(e * 2), E.backOut(q.prev === undefined ? 1 : e, 2.4));
  }
  if (o.fn) {
    ctx.globalAlpha = A;
    drawFnRow(x, y + rh * (ROW0 + 4), rh, fs, ink, o.fn);
  }
  ctx.globalAlpha = A;
}

// ---------------------------------------------------------------- the brain running, on the Test page

/* On the Test page the brain is one plain line that says what the robot is doing right now, with its program beside
   it (down the right on a wide screen, along the bottom on a tall one, left out on a phone on its side):
     Sees [the thing]  ->  Does [the move]  (check or cross)
     why, in a few words
   For each thing on the course:
   - Sense: the thing it has spotted rolls into the first tile, in its colour, with its name
   - Check: a light goes down the program one rule at a time until it gets to the rule for that thing
   - Act: that rule's move rolls into the second tile, which goes dark while the robot does it, its picture acting the
     move out in step (a combo shows its two moves, the one it is on lit)
   - Result: a check if it got past, a cross if it crashed, and why
   Between things the line keeps the last result. Once the run is over it shows the run's verdict, worked out the same
   way as the dock's (the first crash, or a clean run), so the brain, the result disc and the dock always agree. */

// why slot q went the way it did, in a few plain words, with rm the rule it ran (ruleMove)
function brainWhy(q, rm, R) {
  if (q.ok) {
    const it = q.pair ? 'Got past both' : 'Got past it';
    return rm.blind ? `${it}. Pin ${R.wire[q.si] + 1} is ${q.mv}` : it;
  }
  const z = q.bad,
    first = s => s.charAt(0).toUpperCase() + s.slice(1);
  if (z.by) return z.by.q === q ? `Carried onto the ${z.type}` : 'Still in the air';
  if (q.combo && q.burnt[Math.max(0, z.step)]) return `${first(MOVES[q.comboSteps[Math.max(0, z.step)]])} is burnt out`;
  if (!q.combo && z !== q.parts[0]) return `Hit the ${z.type} behind it`;
  if (q.w < 0) return 'Nothing plugged in';
  if (!z.mv) return 'Its pin is burnt out';
  return first(`${MISSED[z.mv] || 'ran into'} the ${z.type}`);
}

// what the line shows: the slot (q, null before the first thing), the step it is on (ph: sense, check, act, result,
// or done for one it has finished with), and once the run is over its verdict (end), on the first thing it crashed
// on, or on the last thing for a clean run
function brainShow(R, P, st) {
  if (R.verdict) {
    const bad = P.slots.find(z => R.seen[z.k] && !z.ok) || P.slots.find(z => !z.ok);
    return { q: R.verdict === 'pass' || !bad ? P.slots[P.slots.length - 1] : bad, ph: 'done', end: R.verdict };
  }
  if (st.q) return { q: st.q, ph: st.phase };
  // (before the first thing of a run or a lap it shows nothing, not what happened last time)
  return { q: st.n ? st.prev : null, ph: 'done' };
}

// what the line says, in words: the thing it sees, the move it does, its mark ('ok', 'bad' or '') and why (the
// test hooks read it too)
function brainSays(R, S) {
  const q = S.q;
  if (!q) return { type: '', move: '', mark: '', why: '' };
  const rm = ruleMove(R.wire, q.si, R.L, !!R.lv),
    done = S.ph === 'result' || S.ph === 'done';
  return {
    type: q.pair ? `${q.type} + ${q.pair}` : q.type,
    move: S.ph === 'sense' || S.ph === 'check' ? '' : rm.txt,
    mark: done ? (q.ok ? 'ok' : 'bad') : '',
    why: S.end === 'pass' ? 'Clean run' : done ? brainWhy(q, rm, R) : '',
  };
}

// where everything goes in the box: the line (its tile size S, the tile, the arrow, the move's tile, the mark and the
// why), the little labels over it, and the program's rows. Words never get smaller than about 12 CSS pixels
function brainGeo(box) {
  const [x0, y0, x1, y1] = box,
    w = x1 - x0,
    h = y1 - y0,
    px = n => n / K, // n CSS pixels, in page units
    slim = h * K < 90,
    tall = !slim && w < h * 2.2,
    gap = slim ? 12 : 20,
    g = { slim, tall, lf: slim ? 0 : Math.max(24, px(12)), rf: Math.max(28, px(slim ? 13 : 14)), rows: null };
  let nx1 = x1,
    ny1 = y1;
  if (tall) {
    // the program along the bottom, four tiles side by side
    const ch = clamp(h * 0.26, 96, 150),
      cw = (w - gap * 3) / 4;
    g.rows = [0, 1, 2, 3].map(i => ({ x: x0 + cw / 2 + i * (cw + gap), y: y1 - ch / 2, w: cw, h: ch }));
    ny1 = y1 - ch - gap * 1.4;
  } else if (!slim) {
    // the program down the right, a row a rule
    const lw = Math.min(480, w * 0.42),
      g2 = 10,
      ch = (h - g2 * 3) / 4;
    g.rows = [0, 1, 2, 3].map(i => ({ x: x1 - lw / 2, y: y0 + ch / 2 + i * (ch + g2), w: lw, h: ch }));
    nx1 = x1 - lw - gap * 2.5;
  }
  const top = y0 + g.lf * 1.5,
    S = slim ? h - 6 : Math.min(tall ? 190 : 160, ny1 - top - g.rf * 2),
    aw = S * 0.42, // the arrow
    mr = S * 0.28, // the mark
    ax = x0 + S + gap * 0.7 + aw / 2,
    mx0 = ax + aw / 2 + gap * 0.7,
    mw = Math.max(S * 1.1, Math.min(S * 1.8, nx1 - mx0 - gap - mr * 2 - (slim ? (nx1 - x0) * 0.32 : 0))),
    y = top + S / 2,
    kx = mx0 + mw + gap + mr;
  Object.assign(g, { S, y, top, tx: x0 + S / 2, ax, aw, mx: mx0 + mw / 2, mw, mr, kx });
  // the why: under the line, or after it on a phone on its side
  if (slim) Object.assign(g, { wx: kx + mr + gap * 1.5, wy: y, ww: nx1 - (kx + mr + gap * 1.5) });
  else Object.assign(g, { wx: x0, wy: y + S / 2 + g.rf * 1.15, ww: nx1 - x0 });
  return g;
}

// the thing the line is on, in the first tile: its picture in its colour over its name (or both of a pair), rolling
// in like a reel when a new thing comes
function brainTile(G, S) {
  const { S: s, tx, y } = G,
    q = S.q,
    a0 = ctx.globalAlpha;
  rr(tx, y, s, s, s * 0.16);
  ctx.fillStyle = rgba(SP.white, 0.14);
  ctx.fill();
  const on = ease1('brTileOn', q ? 1 : 0, 14);
  if (on > 0.01) {
    ctx.globalAlpha = a0 * sat(on);
    rr(tx, y, s, s, s * 0.16);
    ctx.fillStyle = SP.white;
    ctx.fill();
    ctx.globalAlpha = a0;
  }
  const key = q ? `${q.k}|${q.type}|${q.pair || ''}` : '';
  reelText('brTile', key, tx - s / 2, y, s, s, v => {
    const [, t, t2] = v.split('|');
    ctx.translate(s / 2, 0);
    if (t2) {
      thingGlyph(t, -s * 0.2, -s * 0.13, s * 0.22, CABC[SENS.indexOf(t)]);
      thingGlyph(t2, s * 0.2, -s * 0.13, s * 0.22, CABC[SENS.indexOf(t2)]);
    } else thingGlyph(t, 0, -s * 0.13, s * 0.3, CABC[SENS.indexOf(t)]);
    const nm = t2 ? `${t} + ${t2}` : t,
      f = Math.min(s * 0.19, (s * 0.9 * 100) / measure(nm, 100, 'normal'));
    text(nm, 0, s * 0.33, f, SP.ink, { wt: 800, st: 'normal', al: 'center' });
  });
}

// the move the rule calls, in the second tile: its picture over its name, rolling in once the rule is found, white on
// ink (what it sees is ink on white). It goes red if it crashed. A combo lights the step it is on
function brainMove(B) {
  const { G, S, st, R, P, c } = B,
    q = S.q,
    s = G.S,
    w = G.mw,
    x = G.mx,
    y = G.y,
    found = !!q && S.ph !== 'sense' && S.ph !== 'check',
    rm = q ? ruleMove(R.wire, q.si, B.L, B.lv) : null,
    going = found && S.ph === 'act' && c >= st.T.M + BRAIN.call,
    bad = found && (S.ph === 'result' || S.ph === 'done') && !q.ok,
    on = ease1('brMoveOn', found ? 1 : 0, 14),
    red = ease1('brMoveBad', bad && !rm.combo ? 1 : 0, 12),
    // pressed in a little as the move starts, and knocked as it crashes
    hit = clock - swap('brHit', bad && !S.end ? q.k : '').t,
    dip = going ? pressDip(c - st.T.M - BRAIN.call) * s * 0.04 : 0,
    dx = bad && !S.end && !RM ? -s * 0.05 * E.wobble(hit, 8, 20) * sm(sat(hit / 0.07)) : 0,
    a0 = ctx.globalAlpha;
  ctx.save();
  ctx.translate(dx, dip);
  rr(x, y, w, s, s * 0.16);
  ctx.fillStyle = rgba(SP.white, 0.14);
  ctx.fill();
  if (on > 0.01) {
    ctx.globalAlpha = a0 * sat(on);
    rr(x, y, w, s, s * 0.16);
    ctx.fillStyle = mixH(SP.ink, SP.red, red);
    ctx.fill();
    ctx.globalAlpha = a0;
  }
  const act = going || (S.ph === 'result' && st.u < 0.4) ? brainAct(P, q.parts[0], c) : null,
    key = found ? `${q.k}|${rm.txt}|${ruleGlyph(rm)}|${rm.none ? 1 : ''}|${rm.combo ? 1 : ''}` : '';
  reelText('brMove', key, x - w / 2, y, w, s, v => {
    const [k, t, gj, none, cmb] = v.split('|'),
      now = !!q && k === String(q.k); // (not a line rolling out)
    ctx.translate(w / 2, 0);
    if (cmb) return brainCombo(B, w, s, now);
    if (+gj >= 0) moveAct(+gj, 0, -s * 0.13, s * 0.2, SP.white, now ? act : null);
    const f = Math.min(s * 0.3, (w * 0.86 * 100) / measure(t, 100, 'normal'));
    text(t, 0, +gj >= 0 ? s * 0.33 : f * 0.36, f, none && red < 0.5 ? SP.red : SP.white, {
      wt: 800,
      st: 'normal',
      al: 'center',
    });
  });
  ctx.restore();
}

// a combo in the move's tile: its two moves side by side, the one the robot is on lit (ink on white), one that is
// burnt out red and struck through, and the one that crashed red. now: it is the combo of the thing the line is on
// (not one rolling out)
function brainCombo(B, w, s, now) {
  const { R, S, st, P, c, L, lv } = B,
    q = S.q,
    burnt = lv || LEVELS[L].blind ? [false, false] : R.combo.map(m => moveDead(m, L)),
    going = now && S.ph === 'act' && c >= st.T.M + BRAIN.call,
    bad = now && (S.ph === 'result' || S.ph === 'done') && !q.ok,
    sub = going ? Math.max(0, st.sub) : -1,
    badStep = bad && q.bad && !q.bad.by ? Math.max(0, q.bad.step) : -1,
    hw = w / 2;
  for (let k = 0; k < 2; k++) {
    const m = R.combo[k],
      t = MOVES[m] + '()',
      sx = (k - 0.5) * hw,
      lit = ease1('brCombo' + k, sub === k ? 1 : 0, 16),
      red = ease1('brComboBad' + k, badStep === k ? 1 : 0, 12),
      a0 = ctx.globalAlpha;
    if (Math.max(lit, red) > 0.01) {
      ctx.globalAlpha = a0 * sat(Math.max(lit, red));
      rr(sx, 0, hw * 0.88, s * 0.84, s * 0.12);
      ctx.fillStyle = mixH(SP.white, SP.red, red);
      ctx.fill();
      ctx.globalAlpha = a0;
    }
    const ink = burnt[k] && red < 0.5 ? SP.red : mixH(mixH(SP.white, SP.ink, lit), SP.white, red),
      f = Math.min(s * 0.22, (hw * 0.8 * 100) / measure(t, 100, 'normal'));
    moveAct(m, sx, -s * 0.13, s * 0.17, ink, sub === k && !burnt[k] ? brainAct(P, q.parts[k], c) : null);
    text(t, sx, s * 0.3, f, ink, { wt: 800, st: 'normal', al: 'center' });
    if (burnt[k]) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(3, s * 0.025);
      ctx.beginPath();
      ctx.moveTo(sx - hw * 0.36, s * 0.24);
      ctx.lineTo(sx + hw * 0.36, s * 0.24);
      ctx.stroke();
    }
  }
}

// the mark after the line, once the thing is done: a check or a cross, popping on (and the old one shrinking away)
function brainMark(G, S) {
  const q = S.q,
    done = !!q && (S.ph === 'result' || S.ph === 'done'),
    m = swap('brMark', done ? q.k + (q.ok ? '|ok' : '|bad') : ''),
    e = sat((clock - m.t) / 0.4),
    one = (v, k) => {
      if (!v || k <= 0.01) return;
      ctx.save();
      ctx.translate(G.kx, G.y);
      ctx.scale(k, k);
      resultMark(0, 0, G.mr, v.endsWith('|ok'));
      ctx.restore();
    };
  if (m.prev && e < 0.5) one(m.prev, 1 - sm(e * 2));
  one(m.v, m.prev === undefined ? 1 : E.backOut(sm(e), 1.6));
}

// the little labels over the tiles, and the why under the line, rolling over as it changes
function brainWords(B) {
  const { G, S, R } = B,
    q = S.q;
  if (G.lf) {
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * 0.78;
    text('Sees', G.tx, G.top - G.lf * 0.5, G.lf, SP.white, { wt: 700, st: 'normal', al: 'center' });
    text('Does', G.mx, G.top - G.lf * 0.5, G.lf, SP.white, { wt: 700, st: 'normal', al: 'center' });
    ctx.globalAlpha = a0;
  }
  // the arrow from what it sees to what it does
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * (0.4 + 0.6 * sat(ease1('brArrow', q ? 1 : 0, 20)));
  arrowR(G.ax, G.y, G.aw * 0.36, SP.white, G.S * 0.05);
  ctx.globalAlpha = a0;
  const why = brainSays(R, S).why,
    key = why ? `${S.end || q.k}|${why}` : '';
  reelText('brWhy', key, G.wx, G.wy, G.ww, G.rf * 1.7, v => {
    const t = v.slice(v.indexOf('|') + 1),
      f = Math.min(G.rf, (G.ww * 100) / measure(t, 100, 'normal'));
    text(t, 0, f * 0.36, f, SP.white, { wt: 800, st: 'normal' });
  });
}

const QUIET = mixH(SP.white, SP.blue, 0.45); // a rule's "nothing" while its row is not lit
// the program: one row a rule, "spike -> hop()". While the robot checks, each rule lights white as it is asked; the
// one it found goes ink while it runs, and red if it crashed. Rows for things not on this course are faint
function brainList(B) {
  const { G, S, st, R, P, L, lv } = B,
    q = S.q,
    rows = G.rows;
  if (!rows) return;
  const live = !!q && !S.end && S.ph !== 'sense' && S.ph !== 'done',
    // the rule being asked: it lights as the check gets to it, a moment into its time
    asked = !live ? -1 : S.ph === 'check' ? (st.lu < BRAIN.ask * 0.3 ? st.line - 1 : st.line) : q.si,
    found = live && S.ph !== 'check',
    badRow = (live && S.ph === 'result' && !q.ok) || S.end === 'fail' ? q.si : -1,
    a0 = ctx.globalAlpha,
    rad = Math.min(rows[0].w, rows[0].h) * 0.2;
  for (let i = 0; i < 4; i++) {
    const K0 = rows[i],
      rule = ruleMove(R.wire, i, L, lv),
      lit = ease1('brRow' + i, i === asked || i === badRow ? 1 : 0, 16),
      dark = ease1('brRowRun' + i, found && i === q.si ? 1 : 0, 12),
      red = ease1('brRowBad' + i, i === badRow ? 1 : 0, 12),
      hl = mixH(mixH(SP.white, SP.ink, dark), SP.red, red),
      ink = mixH(SP.white, mixH(SP.ink, SP.white, Math.max(dark, red)), lit);
    ctx.globalAlpha = a0 * (P.slots.some(z => z.si === i) ? 1 : 0.4);
    rr(K0.x, K0.y, K0.w, K0.h, rad);
    ctx.fillStyle = rgba(SP.white, 0.14);
    ctx.fill();
    if (lit > 0.01) {
      const a1 = ctx.globalAlpha;
      ctx.globalAlpha = a1 * sat(lit);
      rr(K0.x, K0.y, K0.w, K0.h, rad);
      ctx.fillStyle = hl;
      ctx.fill();
      ctx.globalAlpha = a1;
    }
    // (a loose wire's "nothing" is red on white, white on ink or red, and faint while its row is not lit)
    brainRow(G, K0, i, rule, ink, rule.none ? mixH(QUIET, mixH(SP.red, SP.white, Math.max(dark, red)), lit) : ink);
  }
  ctx.globalAlpha = a0;
}
// one rule in its row K0: its thing in a white disc, then (wide) its name, an arrow and its move, or (tall) the move
// under the disc. ink: the words, mv: the move's colour
function brainRow(G, K0, i, rule, ink, mv) {
  const nm = SENS[i],
    col = CABC[i];
  if (G.tall) {
    const r = K0.h * 0.2,
      f = Math.min(K0.h * 0.3, Math.max(26, 15 / K), (K0.w * 0.86 * 100) / measure(rule.txt, 100, 'normal'));
    circ(K0.x, K0.y - K0.h * 0.17, r, SP.white);
    thingGlyph(nm, K0.x, K0.y - K0.h * 0.17, r * 0.72, col);
    text(rule.txt, K0.x, K0.y + K0.h * 0.3, f, mv, { wt: 800, st: 'normal', al: 'center' });
    return;
  }
  const r = K0.h * 0.3,
    f0 = Math.min(K0.h * 0.42, 34),
    nw = measure('spike', f0, 'normal'),
    full = r * 2.5 + nw + f0 * 2.2 + measure(rule.txt, f0, 'normal'),
    k = Math.min(1, (K0.w * 0.92) / full),
    f = f0 * k,
    x0 = K0.x - K0.w / 2 + K0.h * 0.2,
    cx = x0 + r,
    nx = cx + r * 1.5 * k,
    ax = nx + nw * k + f * 0.9,
    mx = ax + f * 1.1;
  circ(cx, K0.y, r, SP.white);
  thingGlyph(nm, cx, K0.y, r * 0.72, col);
  text(nm, nx, K0.y + f * 0.36, f, ink, { wt: 700, st: 'normal' });
  arrowR(ax, K0.y, f * 0.32, ink, Math.max(2.5, f * 0.09));
  text(rule.txt, mx, K0.y + f * 0.36, f, mv, { wt: 800, st: 'normal' });
}

// the whole brain, for the test run R at lap time c, inside the box [x0, y0, x1, y1]. show: how far it has come in
function drawBrain(box, R, P, c, show) {
  if (show <= 0) return;
  const st = brainAt(P, c, brainFrom(R, P)),
    B = { G: brainGeo(box), R, P, c, st, S: brainShow(R, P, st), L: R.L, lv: !!R.lv };
  ctx.save();
  ctx.globalAlpha = show;
  ctx.translate(0, (1 - show) * 30);
  brainList(B);
  brainTile(B.G, B.S);
  brainMove(B);
  brainMark(B.G, B.S);
  brainWords(B);
  ctx.restore();
}

// the Mind page's view of the same program: the rules as you have wired them, a row flashing when you change it,
// the wire you have picked up lit, and the rule that crashed last test marked
const progFlash = { wire: null, t: [-9, -9, -9, -9], combo: '', ct: -9 };
function drawMindProgram(box, show) {
  if (show <= 0 || !box) return;
  const [x0, y0, x1, y1] = box,
    w = x1 - x0,
    h = y1 - y0,
    L = game.cur,
    lv = lvl(),
    on = [0, 1, 2, 3].filter(i => sensedOf(lv.course).includes(SENS[i])),
    cmb = game.combo ? game.combo.join() : '';
  if (progFlash.wire) for (let i = 0; i < 4; i++) if (progFlash.wire[i] !== game.wire[i]) progFlash.t[i] = clock;
  if (progFlash.wire && cmb !== progFlash.combo) progFlash.ct = clock;
  progFlash.wire = game.wire.slice();
  progFlash.combo = cmb;
  ctx.save();
  ctx.globalAlpha = show;
  // it sits on the page itself: a patch of the page's own dark under it, where the circuit traces keep clear
  ctx.beginPath();
  rrPath(x0 - 30, y0 - 24, x1 + 30, y1 + 10, 40);
  ctx.fillStyle = SP.ink;
  ctx.fill();
  const rh = Math.min(58, (h - 8) / (game.combo ? ROW0 + 4.2 : ROW0 + 3.1)),
    f = game.flag && game.flag.L === L ? game.flag.si : -1,
    marks = [];
  if (f >= 0) marks[f] = 'bad';
  let hot = game.sel >= 0 ? { line: game.sel, kind: 'check', lu: (clock * 1.6) % 1 } : null;
  for (let i = 0; i < 4; i++) if (clock - progFlash.t[i] < 0.6 && !hot) hot = { line: i, kind: 'match' };
  if (clock - progFlash.ct < 0.6 && !hot) hot = { line: 4, kind: 'match' };
  drawProgram(x0, y0 - rh * (ROW0 - 0.5), w, rh, game.wire, L, false, {
    id: 'mind',
    hot,
    marks,
    flag: f >= 0 && !hot ? f : undefined,
    dim: [0, 1, 2, 3].map(i => !on.includes(i)),
    a: show,
    fn: game.combo
      ? { steps: game.combo, burnt: lv.blind ? [false, false] : game.combo.map(m => moveDead(m, L)) }
      : null,
  });
  ctx.restore();
}
