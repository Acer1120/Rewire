'use strict';

/* ============================================================ what the hint shows
   The drawing half of the hint (21-hint.js is the control itself):
   - the eye (hintEyeDraw, which the Hints band on Settings draws too): white, a black pupil that looks about, ink
     lids (half shut while it waits in the tab), a blink now and then, a smile from below when you got it right. In
     the tab, or flying, when it stretches a little along the way it goes. While it is out, the tab shows its socket
   - its guide (hintGuide): the route it flies when you click the tab, from the tab to the plug's tip, once or twice
     round it, and on to the pin the plug should go in
   - the words: the line by the flying eye while it waits at the pin, and in the tab "Hint?", the hint or the answer,
     which roll over like a reel when they change, and the stars a clean run would get, whose third one rolls to
     empty when the answer costs it
   - #hintFx, a layer over the page: the ring it draws round the plug's tip (or the combo reel, or the tag), the short
     trail it leaves on its way to the pin and a ring round that pin; then the answer's dotted path, or a ghost combo
     reel */

/* ---- the Mind: the wire it means ---- */
// how far the wire it is showing you wiggles right now (page units; 0 for every other wire). Called by cablePts in
// 07-page-mind.js. It comes in bursts, once the eye has got round the plug
function hintWig(i) {
  const a = HINT.act;
  if (!a || a.k !== 'mind' || a.ans >= 0 || !a.f || a.f.si !== i || HINT.wigOff || RM || busy) return 0;
  const t = clock - a.t0 - (a.T || 1.2) - 0.1;
  if (t < 0) return 0;
  const u = t % 2.2;
  return u > 0.75 ? 0 : 30 * Math.sin(u * 29) * Math.sin((Math.PI * u) / 0.75);
}

/* ---- what it aims at ---- */
// what act a is about, on screen: { c, rx, ry } the thing to circle (the plug's tip, a combo reel, a tag), to: where
// it goes next (the pin), inL: it goes in from the left (a pin), look: something to look at with nothing to circle
// (Run). null if there is nothing. An offer ({ offer: true }) gets the same for what it would show
function hintAimNow(a) {
  if (a.k === 'how') return hintTry(() => howHintAim(a));
  const f = a.offer ? hintFixNow() : a.f;
  if (!f) return null;
  return hintTry(() => {
    if (f.ok) {
      const b = hintBox($('#dock [data-act="run"]'));
      return b && { look: hintMid(b) };
    }
    const G = mindGeo();
    if (f.step !== undefined) {
      // round the reel it means, or both when they are the wrong way round
      const F = G.fn,
        ks = f.c && game.combo && f.c[0] !== game.combo[0] && f.c[1] !== game.combo[1] ? [0, 1] : [f.step],
        a0 = hintW2S(F.reels[ks[0]][0] - F.rw / 2, F.reels[ks[0]][1] - F.rh / 2),
        a1 = hintW2S(F.reels[ks[ks.length - 1]][0] + F.rw / 2, F.reels[ks[0]][1] + F.rh / 2);
      return {
        c: [(a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2],
        rx: (a1[0] - a0[0]) / 2 + 16,
        ry: (a1[1] - a0[1]) / 2 + 14,
      };
    }
    const P = hintPlugW(f.si),
      r = 11 * K + 13,
      to = f.j < 0 ? hintW2S(...loosePlug(G, f.si, clock)) : hintW2S(G.pinL[f.j][0] - 14, G.pinL[f.j][1]);
    return { c: hintW2S(P[0], P[1]), rx: r, ry: r, to: a.offer ? null : to, inL: f.j >= 0, col: CABC[f.si] };
  });
}

/* ---- the guide: the route it flies when you click it ----
   From where it was to the rim of the thing it means, round it (one turn and a bit, so it leaves heading for the pin),
   then on to the pin. It moves along it at an even pace that slows down round the plug, eased at both ends */
// a point on the ring round A at angle th
const hintOrb = (A, th) => [A.c[0] + Math.cos(th) * A.rx, A.c[1] + Math.sin(th) * A.ry];
// a cubic from a to d through handles b and c, as n points (without a)
function hintCubic(a, b, c, d, n, out) {
  for (let k = 1; k <= n; k++) {
    const u = k / n,
      v = 1 - u;
    out.push([
      v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * d[0],
      v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * d[1],
    ]);
  }
}
// the route for aim A from p0: { pts, cw (how far along each point is, the ring counting more), i1, i2 (where the
// ring starts and ends), th0, dir, sweep }
function hintRouteOf(A, p0) {
  const pts = [p0],
    c = A.c,
    th0 = Math.atan2((p0[1] - c[1]) / A.ry, (p0[0] - c[0]) / A.rx);
  // which way round, and how far: it leaves along the ring heading for the pin, after at least one turn
  let dir = 1,
    sweep = TAU;
  if (A.to) {
    let best = 1e9;
    for (const d of [1, -1]) {
      const out = Math.atan2(A.to[1] - c[1], A.to[0] - c[0]) - (d * Math.PI) / 2,
        m = (((d * (out - th0) - 0.25 * Math.PI) % TAU) + TAU) % TAU,
        s = TAU + 0.25 * Math.PI + m;
      if (s < best - 0.6) [best, dir, sweep] = [s, d, s];
    }
  }
  const o0 = hintOrb(A, th0),
    tan = th => [-Math.sin(th) * dir * A.rx, Math.cos(th) * dir * A.ry],
    t0 = tan(th0),
    L0 = Math.min(90, Math.hypot(o0[0] - p0[0], o0[1] - p0[1]) * 0.45) / Math.max(A.rx, A.ry);
  // in: a curve that meets the ring along it
  hintCubic(p0, lerpPt(p0, o0, 0.35), [o0[0] - t0[0] * L0, o0[1] - t0[1] * L0], o0, 22, pts);
  const i1 = pts.length - 1,
    n = Math.ceil((sweep / TAU) * 44);
  for (let k = 1; k <= n; k++) pts.push(hintOrb(A, th0 + (dir * sweep * k) / n));
  const i2 = pts.length - 1;
  if (A.to) {
    // on to the pin, leaving the ring along it, into the pin from the left like a plug
    const e = pts[i2],
      te = tan(th0 + dir * sweep),
      d = Math.hypot(A.to[0] - e[0], A.to[1] - e[1]),
      L = clamp(d * 0.45, 40, 170),
      tl = L / Math.max(A.rx, A.ry);
    hintCubic(
      e,
      [e[0] + te[0] * tl, e[1] + te[1] * tl],
      A.inL ? [A.to[0] - L, A.to[1]] : lerpPt(A.to, e, 0.3),
      A.to,
      26,
      pts
    );
  }
  // how far along: the ring counts three times over, so it slows down to go round
  const cw = [0];
  for (let k = 1; k < pts.length; k++) {
    const q = pts[k],
      dr = Math.abs(Math.hypot((q[0] - c[0]) / A.rx, (q[1] - c[1]) / A.ry) - 1) * Math.min(A.rx, A.ry),
      w = 1 + 2 * sat(1 - dr / 40);
    cw.push(cw[k - 1] + Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]) * w);
  }
  return { pts, cw, i1, i2, th0, dir, sweep, A };
}
// the point s along route R (in its own measure), and the index it is past
function hintRouteAt(R, s) {
  const cw = R.cw;
  let lo = 0,
    hi = cw.length - 1;
  if (s >= cw[hi]) return { p: R.pts[hi].slice(), i: hi };
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cw[m] <= s) lo = m;
    else hi = m;
  }
  const k = (s - cw[lo]) / Math.max(1e-6, cw[hi] - cw[lo]);
  return { p: lerpPt(R.pts[lo], R.pts[hi], k), i: lo };
}
// act a's guide this frame: { p: where the eye is on it (null once it has arrived), ahead: where it looks, ring: how
// much of the ring is drawn (0 to 1), trail: the short trail behind it, pin: how far the ring round the pin has
// popped (0 to 1), R: the route, A: the aim }. Worked out once a frame
function hintGuide(a) {
  if (a._gT === clock && a._gN === HINT.tickN) return a._g;
  a._gT = clock;
  a._gN = HINT.tickN;
  const A = hintAimNow(a);
  let g = null;
  if (A && A.c) {
    if (!a.from) {
      // asked for with E while it was away: it flies in from the nearer side
      const fx = A.c[0] > W / 2 ? W + 40 : -40;
      a.from = [fx, A.c[1] - 60];
    }
    const R = hintRouteOf(A, a.from),
      tot = R.cw[R.cw.length - 1];
    if (!a.T) a.T = clamp(0.35 + tot / 1100, 1.1, 2.3);
    const u = RM ? 1 : sat((clock - a.t0) / a.T),
      s = tot * E.io(u),
      at = hintRouteAt(R, s),
      ringK = sat((s - R.cw[R.i1]) / Math.max(1, R.cw[R.i2] - R.cw[R.i1])),
      onRing = at.i >= R.i1 && at.i < R.i2,
      ahead = onRing ? A.c : hintRouteAt(R, s + 70).p;
    // the trail: the last stretch behind it on the way to the pin, which catches up once it is there
    let trail = null;
    if (A.to && !RM && s > R.cw[R.i2]) {
      const tail = Math.max(R.cw[R.i2], s - 170 * (1 - sat((clock - a.t0 - a.T) / 0.45)));
      if (s - tail > 4) {
        trail = [];
        for (let k = 0; k <= 10; k++) trail.push(hintRouteAt(R, lerp(tail, s, k / 10)).p);
      }
    }
    g = {
      p: u < 1 ? at.p : null,
      ahead,
      ring: Math.min(1, (ringK * R.sweep) / TAU),
      trail,
      pin: A.to ? (RM ? 1 : sat((clock - a.t0 - a.T + 0.12) / 0.35)) : 0,
      R,
      A,
    };
  } else if (A) g = { p: null, ahead: A.look, ring: 0, trail: null, pin: 0, R: null, A };
  a._g = g;
  return g;
}

/* ---- the answer on the Mind ---- */
// the answer's path for sensor si's wire into pin j (-1: out to hang loose): the plug comes out to the left, swings
// round and goes into its pin from the left, the way you would move it. path(k) is the point k of the way along, on
// screen, worked out afresh each time so it stays on the plug and the pin as the page moves
function hintPathOf(si, j) {
  const G = mindGeo();
  return k => {
    const A = hintPlugW(si) || [0, 0],
      B = j < 0 ? loosePlug(G, si, clock) : [G.pinL[j][0] - 14, G.pinL[j][1]],
      L = clamp(Math.hypot(B[0] - A[0], B[1] - A[1]) * 0.7, 200, 280),
      // out of a pin to the left; a loose plug lifts first
      C1 = wireOn(si) ? [A[0] - L, A[1]] : [A[0] + (B[0] - A[0]) * 0.2, A[1] - L * 0.6],
      C2 = j < 0 ? [B[0], B[1] - L * 0.6] : [B[0] - L, B[1]],
      v = 1 - k,
      a = v * v * v,
      b = 3 * v * v * k,
      c = 3 * v * k * k,
      d = k * k * k;
    return hintW2S(a * A[0] + b * C1[0] + c * C2[0] + d * B[0], a * A[1] + b * C1[1] + c * C2[1] + d * B[1]);
  };
}
// how far the answer's path is drawn (0 to 1)
const hintTrace = a => (!a || a.ans < 0 ? 0 : RM ? 1 : E.io(sat((clock - a.ans - 0.1) / 0.8)));

/* ---- every frame: the words, the eye and the layer over the page ---- */
function hintPaint() {
  HINT.tickN = (HINT.tickN || 0) + 1;
  hintPaintTag();
  hintPaintEye();
  hintPaintFx();
}
// the words the tab wants to show, as HTML: "Hint?" while you point at it (or tapped it once, or How to play shows
// it to you), the hint or the answer once the eye is home, nothing otherwise
function hintLineWant() {
  const a = HINT.act;
  if (a) return a.dockT >= 0 ? a.line || '' : '';
  if (HINT.offer === 'intro' || HINT.hover || HINT.focus || clock < HINT.peek) return 'Hint?';
  return '';
}
// how wide the words are (measured once per line)
const hintWs = {};
function hintLineW(html) {
  if (!html) return 0;
  if (!(html in hintWs)) {
    hintMEl.innerHTML = html;
    hintWs[html] = Math.ceil(hintMEl.getBoundingClientRect().width);
  }
  return hintWs[html];
}
// whether the stars show: only for a level's hint (not How to play's), once the eye is home with it
const hintStarsOn = () => {
  const a = HINT.act;
  return !!a && a.k === 'mind' && !!a.line && a.dockT >= 0;
};
// the widest the tab will be for what it is about (its hint and its answer), so the spot it takes still fits when
// the answer comes, and it never has to move
const hintRes = { key: '', w: 0 };
function hintReserve() {
  const a = HINT.act,
    j = hintPage(),
    key = j + ':' + HINT.offer + ':' + (a ? a.k + a.key + a.ans : '') + ':' + HINT.wk + ':' + how.k;
  if (key === hintRes.key) return hintRes.w;
  hintRes.key = key;
  hintRes.w = 0;
  const lines = [{ line: 'Hint?' }];
  hintTry(() => {
    // on the Mind, room for the hint it would give now and its answer, so the tab never has to move to show them
    const f = j === 1 ? (a && a.k === 'mind' ? a.f : hintFixNow()) : null;
    if (f && !f.ok)
      lines.push(hintWords(game.cur, game.wire, game.combo, f), hintAnswer(game.cur, f, game.wire, game.combo));
    else if (a && a.line) lines.push({ line: a.line });
    if (j === 5 && how.on) lines.push(howHintFor(false), howHintFor(true));
  });
  for (const l of lines) hintRes.w = Math.max(hintRes.w, hintTabW(hintLineW(l.line), j === 1));
  return hintRes.w;
}
// how far the words have rolled over to the new ones (0 to 1)
const hintRoll = () => {
  const L = HINT.line;
  return !L || RM ? 1 : E.o4(sat((clock - L.t) / 0.32));
};
let hintStarsK = 0;
function hintPaintTag() {
  const want = hintLineWant(),
    L = HINT.line || (HINT.line = { now: '', old: '', t: -9 });
  // new words roll in from below as the old ones go up out of the window (tucked in, they just change)
  if (want && want !== L.now) {
    L.old = HINT.tv.x < HINT_EYE + 8 ? '' : L.now;
    L.now = want;
    L.t = clock;
    hintLineEl.children[0].innerHTML = want;
    hintLineEl.children[1].innerHTML = L.old;
  }
  const e = hintRoll(),
    n = hintLineEl.children[0].style,
    o = hintLineEl.children[1].style;
  n.transform = `translateY(${((1 - e) * 100).toFixed(1)}%)`;
  o.transform = `translateY(${(-e * 100).toFixed(1)}%)`;
  o.opacity = (1 - e).toFixed(2);
  hintLineEl.style.width = lerp(hintLineW(L.old), hintLineW(L.now), e).toFixed(1) + 'px';
  // the stars a clean run would get; once the answer costs the third, it rolls over to empty like a reel
  const a = HINT.act,
    on = hintStarsOn();
  hintStarsK = RM ? +on : hintStarsK + (+on - hintStarsK) * (1 - Math.exp(-HINT.dt * 16));
  if (Math.abs(hintStarsK - +on) < 0.005) hintStarsK = +on;
  hintStarsEl.style.width = (50 * hintStarsK).toFixed(1) + 'px';
  hintStarsEl.style.opacity = sat(hintStarsK * 1.4 - 0.4).toFixed(2);
  if (on) {
    const costAt = a.ans + 0.55,
      nOn = a.cost && clock < costAt ? 3 : hintOnOffer(a.L),
      roll = a.cost ? (RM ? 1 : reelLand(sat((clock - costAt) / 0.4))) : nOn < 3 ? 1 : 0,
      stars = hintStarsEl.children;
    stars[0].classList.toggle('off', nOn < 1);
    stars[1].classList.toggle('off', nOn < 2);
    const st = `translateY(${(-roll * 100).toFixed(1)}%)`;
    for (const i of stars[2].children) if (i.style.transform !== st) i.style.transform = st;
  }
  // the flying eye's label: its one line, popping out of the eye's side while it waits by the pin
  const k = HINT.ftag.x,
    fs = hintFlyTag.style;
  if (a && a.line && hintFlyTag.dataset.h !== a.line) {
    hintFlyTag.dataset.h = a.line;
    hintFlyTag.innerHTML = `<span>${a.line}</span>`;
  }
  const tr = `translateY(-50%) scale(${(0.6 + 0.4 * sat(k)).toFixed(3)})`;
  if (fs.transform !== tr) fs.transform = tr;
  fs.opacity = sat(k * 1.6 - 0.25).toFixed(2);
}

/* ---- the eye ---- */
// the robot's eye centred on (x, y), radius r, on ctx in its current units, drawn the way the robot's own is: white,
// with a black pupil looking along look ([x, y], each -1 to 1). o.shut brings lids in o.lid (the colour round it) down
// over it (0 open, 1 shut), o.blink squashes it shut for a moment, o.happy smiles it from below, o.pupil sizes the
// pupil (1 is the robot's), o.rim draws an ink ring round it that wide, o.shine puts a small light on the pupil.
// Called by the hint and by the Hints band on Settings (11-page-settings.js)
function hintEyeDraw(x, y, r, o) {
  if (r <= 0.3) return;
  const shut = sat(o.shut || 0),
    hp = sat(o.happy || 0),
    lk = o.look || [0, 0],
    lid = o.lid || SP.ink;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 1 - 0.94 * sat(o.blink || 0));
  if (o.rim) circ(0, 0, r + o.rim, SP.ink);
  circ(0, 0, r, SP.white);
  // everything from here stays inside the eye (a hair wider, so a lid covers its edge cleanly)
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.04, 0, TAU);
  ctx.clip();
  const px = lk[0] * r * 0.36,
    py = lk[1] * r * 0.3 + hp * r * 0.7,
    pr = r * 0.5 * (o.pupil || 1);
  circ(px, py, pr, SP.ink);
  if (o.shine) circ(px - pr * 0.36, py - pr * 0.38, pr * 0.24, SP.white);
  ctx.fillStyle = lid;
  if (shut > 0.002) {
    // the top lid comes further than the bottom one, and they meet a little below the middle
    const m = r * 0.14,
      yt = lerp(-r * 1.1, m, shut),
      yb = lerp(r * 1.1, m, shut);
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, yt + r * 1.2);
    ctx.fillRect(-r * 1.2, yb, r * 2.4, r * 1.2 - yb);
  }
  if (hp > 0.002) circ(0, r * (2.25 - 1.6 * hp), r * 1.2, lid);
  ctx.restore();
}
// the eye on a little canvas cv (b CSS px square): in the tab, or flying. Flying, it stretches a touch along the way it
// goes and squashes back as it stops. Drawn again only when it changes
const hintEyeKeys = new WeakMap();
function hintEyeOn(cv, b, r, o, st, an, key) {
  const dpr = Math.min(3, Math.max(1, devicePixelRatio || 1)),
    px = Math.round(b * dpr),
    k = key + ':' + px;
  if (hintEyeKeys.get(cv) === k) return;
  hintEyeKeys.set(cv, k);
  if (cv.width !== px) cv.width = cv.height = px;
  const keep = ctx;
  ctx = cv.getContext('2d');
  try {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, b, b);
    ctx.translate(b / 2, b / 2);
    ctx.rotate(an);
    ctx.scale(1 + st, 1 - st * 0.7);
    ctx.rotate(-an);
    if (o) hintEyeDraw(0, 0, r, o);
    else {
      // the empty socket while the eye is out: a hole in the tab, a shade darker, with a faint rim
      circ(0, 0, r, '#0b0b0d');
      ring(0, 0, r, 1.5, 'rgba(255,255,255,0.16)');
    }
  } finally {
    ctx = keep;
  }
}
function hintPaintEye() {
  const e = HINT.eye,
    bl = hintBlink(),
    o = {
      shut: 1 - e.open.x,
      look: [clamp(e.lx.x, -1, 1), clamp(e.ly.x, -1, 1)],
      pupil: e.pupil.x,
      happy: e.happy.x,
      blink: bl,
      lid: '#151515',
      shine: true,
    },
    key = [e.open.x, e.lx.x, e.ly.x, e.pupil.x, e.happy.x, bl].map(n => n.toFixed(3)).join();
  // in the tab: the eye (it pops a little as it docks), or its empty socket while it is out
  if (!hintEl.classList.contains('gone')) {
    const pop = RM ? 1 : 1 + 0.14 * Math.sin(Math.PI * sat((clock - HINT.bump) / 0.3));
    hintEyeOn(hintEyeCv, HINT_EYE, 13 * pop, HINT.fly ? null : o, 0, 0, HINT.fly ? 'out' : key + pop.toFixed(3));
  }
  if (!HINT.fly) return;
  const v = HINT.vel,
    sp = Math.hypot(v[0], v[1]),
    st = RM ? 0 : Math.min(0.14, sp / 5000),
    an = sp > 1 ? Math.atan2(v[1], v[0]) : 0,
    // it pops out of the socket a little bigger than it sat there
    a = HINT.act,
    r = hintR() * (a && !RM ? lerp(13 / hintR(), 1, E.backOut(sat((clock - a.t0) / 0.3), 2)) : 1);
  hintEyeOn(
    hintFlyCv,
    hintBoxS(),
    r,
    Object.assign({}, o, { lid: SP.ink, rim: 2.5 }),
    st,
    an,
    key + [st, an, r].map(n => n.toFixed(3)).join()
  );
}

/* ---- the layer over the page: the ring, the trail, the pin's ring, the answer's path or ghost reel ---- */
let hintFxOn = false;
const hintFxA = { x: 0, v: 0 }; // how much of the layer shows: it fades as a hint goes
function hintPaintFx() {
  const a = HINT.act;
  if (a) HINT.fxAct = a;
  hintSpr(hintFxA, a ? 1 : 0, a ? 30 : 16, 1, HINT.dt);
  const f = HINT.fxAct,
    show = !!f && hintFxA.x > 0.01 && !HINT.off && (hintPage() === 1 || hintPage() === 5);
  if (!show) {
    if (hintFxOn) {
      hintFx.getContext('2d').clearRect(0, 0, hintFx.width, hintFx.height);
      hintFx.classList.remove('on');
      hintFxOn = false;
    }
    if (!a) HINT.fxAct = null;
    return;
  }
  if (!hintFxOn) {
    hintFx.classList.add('on');
    hintFxOn = true;
  }
  const pw = Math.round(W * DPR),
    ph = Math.round(H * DPR);
  if (hintFx.width !== pw || hintFx.height !== ph) {
    hintFx.width = pw;
    hintFx.height = ph;
  }
  const g = hintFx.getContext('2d'),
    keep = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, pw, ph);
  ctx = g;
  try {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = sat(hintFxA.x);
    hintGuideDraw(f);
    ctx.globalAlpha = 1;
    if (a && a.k === 'mind' && a.ans >= 0 && hintLive()) {
      if (a.f.step !== undefined) hintGhostReel(a);
      else hintPathDraw(a);
    }
  } finally {
    ctx.globalAlpha = 1;
    ctx = keep;
  }
}
// strokes the path just made as a clean line: an ink edge under a white line lw wide
function hintStroke(lw) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = SP.ink;
  ctx.lineWidth = lw + 3;
  ctx.stroke();
  ctx.strokeStyle = SP.white;
  ctx.lineWidth = lw;
  ctx.stroke();
}
// what the guide leaves: the ring round the thing it circled, drawn as it goes round; the short trail behind it on
// the way to the pin; and a ring round the pin once it gets there (both rings go once the answer is up)
function hintGuideDraw(a) {
  const g = hintGuide(a);
  if (!g || !g.R) return;
  const R = g.R,
    A = g.A,
    base = ctx.globalAlpha,
    // the answer draws its own path and ghost, so the guide's rings step back for it
    k = a.ans >= 0 ? 1 - sat((clock - a.ans) / 0.3) : 1;
  ctx.globalAlpha = base * k;
  if (g.ring > 0.002 && k > 0) {
    const t0 = R.th0,
      t1 = R.th0 + R.dir * TAU * g.ring;
    ctx.beginPath();
    ctx.ellipse(A.c[0], A.c[1], A.rx, A.ry, 0, Math.min(t0, t1), Math.max(t0, t1));
    hintStroke(3);
  }
  if (g.trail) {
    const T = g.trail;
    for (let n = 1; n < T.length; n++) {
      const u = n / (T.length - 1);
      circ(T[n][0], T[n][1], 1.2 + 2.6 * u, SP.white);
    }
  }
  if (g.pin > 0 && A.to && k > 0) {
    const pop = RM ? 1 : E.backOut(g.pin, 2.2),
      r = (11 * K + 9) * pop;
    if (r > 0.5) {
      ctx.beginPath();
      ctx.arc(A.to[0], A.to[1], r, 0, TAU);
      hintStroke(3);
    }
  }
  ctx.globalAlpha = base;
}
// the right path, drawn as dots from the plug to the pin; then a ghost of the plug waits in the pin, and a ring runs
// down the path now and then
function hintPathDraw(a) {
  const P = hintPathOf(a.f.si, a.f.j),
    k = hintTrace(a),
    N = 48,
    pts = [];
  for (let n = 0; n <= N; n++) pts.push(P((n / N) * k));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.strokeStyle = SP.white;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.setLineDash([0.5, 13]);
  ctx.beginPath();
  pts.forEach((p, n) => ctx[n ? 'lineTo' : 'moveTo'](p[0], p[1]));
  ctx.stroke();
  ctx.setLineDash([]);
  if (k < 1) return;
  const col = CABC[a.f.si],
    B = P(1),
    q = P(0.93),
    an = Math.atan2(B[1] - q[1], B[0] - q[0]),
    since = clock - a.ans - 0.9,
    pop = RM ? 1 : E.backOut(sat(since / 0.3), 2.2),
    r = Math.max(9, 11 * K) * pop;
  // where the plug goes: a ghost of it, in its wire's colour
  if (r > 0.5) {
    ring(B[0], B[1], r + (RM ? 0 : 1.5 * Math.sin(clock * 5)), 3, col, [4, 4]);
    circ(B[0], B[1], r * 0.45, rgba(col, 0.5));
  }
  // an arrowhead just short of it
  const tip = [B[0] - Math.cos(an) * (r + 6), B[1] - Math.sin(an) * (r + 6)];
  ctx.fillStyle = SP.white;
  ctx.beginPath();
  ctx.moveTo(tip[0] + Math.cos(an) * 8, tip[1] + Math.sin(an) * 8);
  ctx.lineTo(tip[0] + Math.cos(an + 2.5) * 9, tip[1] + Math.sin(an + 2.5) * 9);
  ctx.lineTo(tip[0] + Math.cos(an - 2.5) * 9, tip[1] + Math.sin(an - 2.5) * 9);
  ctx.fill();
  if (!RM) {
    const u = ((since % 1.8) + 1.8) % 1.8,
      e = E.io(sat(u / 1.1));
    if (u < 1.2) {
      const p = P(e * 0.95);
      ctx.globalAlpha = 1 - sat((e - 0.8) / 0.2);
      ring(p[0], p[1], 8, 2.5, col);
      ctx.globalAlpha = 1;
    }
  }
}
// a combo step: a ghost of its reel over the real one rolls on to the right move, holds it, and fades, again and
// again. When the answer said both moves, both reels that are still wrong get one
function hintGhostReel(a) {
  const G = mindGeo(),
    F = G.fn;
  if (!F || !game.combo) return;
  const f = a.f,
    ks = f.c ? [0, 1].filter(k => f.c[k] !== game.combo[k]) : [f.step];
  for (const k of ks) hintGhostOne(F, k, game.combo[k], f.c ? f.c[k] : f.m, clock - a.ans - 0.12 * k);
}
// one ghost reel: reel k of the combo cartridge F, rolling from move `from` to move `to`; u: seconds since it began
function hintGhostOne(F, k, from, to, u0) {
  const n = (to - from + 4) % 4,
    u = RM ? 2 : ((u0 % 2.8) + 2.8) % 2.8,
    pos = from + n * reelLand(sat((u - 0.35) / (0.3 + 0.08 * n))),
    al = RM ? 1 : sat(u / 0.2) * (1 - sat((u - 2.4) / 0.35)),
    [rx, ry] = F.reels[k],
    fs = F.rh * 0.4;
  if (al <= 0) return;
  ctx.save();
  ctx.setTransform(DPR * K, 0, 0, DPR * K, DPR * (W / 2 - cur.cx * K), DPR * (H / 2 - cur.cy * K));
  ctx.globalAlpha = al;
  ctx.translate(rx, ry);
  rr(0, 0, F.rw + 16, F.rh + 16, F.rh * 0.3 + 8);
  ctx.strokeStyle = SP.ink;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  rr(0, 0, F.rw, F.rh, F.rh * 0.26);
  ctx.fillStyle = SP.ink;
  ctx.fill();
  ctx.clip();
  drawReel(
    0,
    0,
    F.rw,
    F.rh,
    pos,
    4,
    m => {
      moveGlyph(m, -F.rw * 0.24, 0, F.rh * 0.22, SP.white, -1);
      lbl(MOVE_N[m], -F.rw * 0.06, fs * 0.36, SP.white, { size: fs, wt: 800 });
    },
    { step: F.rh * 0.66, down: true, drum: 0, fade: 0.7, clip: false }
  );
  ctx.restore();
}

// for the tests (window.demo.hint in the test build)
const HINT_T = {
  press: () => hintPress(),
  close: () => hintClose(),
  get state() {
    const a = HINT.act,
      e = HINT.eye,
      g = a && hintGuide(a),
      Ed = hintEdges(),
      tb = hintEl.getBoundingClientRect(),
      fb = hintFlyEl.getBoundingClientRect(),
      ft = hintFlyTag.getBoundingClientRect(),
      // the part of the tab on screen (what runs past its edge is cut off), and the flying eye with its label
      tab = [Math.max(tb.left, Ed.l), tb.top, Math.min(tb.right, Ed.r), tb.bottom],
      flyTag = HINT.fly && HINT.ftag.x > 0.5 && ft.width > 0,
      fly = HINT.fly
        ? flyTag
          ? [
              Math.min(fb.left, ft.left),
              Math.min(fb.top, ft.top),
              Math.max(fb.right, ft.right),
              Math.max(fb.bottom, ft.bottom),
            ]
          : [fb.left, fb.top, fb.right, fb.bottom]
        : null,
      words = HINT.tv.x > HINT_EYE + 20 && HINT.line && HINT.line.now;
    return {
      act: a ? a.k : '',
      offer: HINT.offer,
      fix: a && a.f ? (a.f.step !== undefined ? { step: a.f.step, m: a.f.m } : a.f) : null,
      answer: !!(a && a.ans >= 0),
      trace: hintTrace(a),
      line: a ? hintPlain(a.line) : HINT.offer ? 'Hint?' : '',
      shownLine: hintLineEl.children[0].textContent,
      // the words the tab shows, when it is out far enough to show them; and the flying eye's line
      tag: words ? hintPlain(hintLineEl.children[0].innerHTML) : '',
      flyTag: flyTag ? hintPlain(hintFlyTag.innerHTML) : '',
      heard: hintSayEl.textContent,
      label: hintEl.getAttribute('aria-label'),
      off: HINT.off,
      ans: Object.keys(HINT.ans).map(Number),
      // the tab: gone (page changes, switched off), how much of it shows, which side, and where it is
      hidden: hintEl.classList.contains('gone'),
      out: HINT.tv.x,
      side: HINT.sideNow,
      tab,
      socket: hintSocket(),
      // the eye: out of the tab or not, where it is up to ('go', 'say', 'back', 'dock')
      fly: HINT.fly,
      phase: hintPhase(a),
      flying: !!(HINT.fly && g && g.p),
      docked: !!a && a.dockT >= 0,
      // out with its line by the pin, settled
      shown: !!(HINT.fly ? HINT.settled && !HINT.ret : !hintEl.classList.contains('gone')),
      eye: { open: e.open.x, look: [e.lx.x, e.ly.x], at: hintEyeAt(), happy: e.happy.x },
      // the part of it on screen: the flying eye (and its label) while it is out, else the tab
      rect: fly || tab,
      // the ring it drew round what it means, and where it went on to
      ring: g && g.A && g.A.c && g.ring > 0.5 ? { x: g.A.c[0], y: g.A.c[1], r: g.A.rx, k: g.ring } : null,
      to: g && g.A && g.A.to && g.pin > 0.5 ? g.A.to : null,
      stars:
        hintStarsOn() && hintStarsK > 0.5
          ? [...hintStarsEl.children].slice(0, 2).filter(s => !s.classList.contains('off')).length +
            (parseFloat(hintStarsEl.children[2].children[0].style.transform.slice(11)) > -50 ? 1 : 0)
          : -1,
    };
  },
  // what the game itself would do with a press at a point on screen (its own hit test, the hero, a Mind pin), so the
  // tests can check the hint never sits on any of it without trusting its own idea of where things are
  pressAt(x, y) {
    const p0 = [ptr.x, ptr.y];
    ptr.x = x;
    ptr.y = y;
    const id = hitAt(),
      hero = onPortal(),
      w = wpt(),
      pin = hintPage() === 1 ? pinNear(mindGeo(), w.x, w.y) : -1;
    ptr.x = p0[0];
    ptr.y = p0[1];
    return (id && !/^L\d+$/.test(id) ? id : '') || (hero ? 'hero' : '') || (pin >= 0 ? 'pin' + pin : '');
  },
  keepouts: () => hintKeepouts(),
  solve: (L, w, c) => {
    const S = hintSolve(L, w, c);
    return S && { w: S.w, c: S.c };
  },
  // what the hint would say for level L wired w (combo c), without opening it: the first fix, its line, and its
  // answer (for checking every level's words)
  words(L, w, c) {
    const f = hintFix(L, w, -1, c);
    if (!f) return null;
    return { fix: f, mind: hintWords(L, w, c, f).say, answer: f.ok ? '' : hintAnswer(L, f, w, c).say };
  },
  wig: i => hintWig(i),
  // the wire's curve on screen
  wire: i => {
    const P = cablePts(mindGeo(), clock, 0, 0)[i];
    return [...Array(61).keys()].map(n => {
      const q = bez(P, n / 60);
      return hintW2S(q[0], q[1]);
    });
  },
  // the answer's path on screen, from the plug to where it goes
  path: () => {
    const a = HINT.act;
    if (!a || a.k !== 'mind' || !a.f || a.f.si === undefined) return null;
    const P = hintPathOf(a.f.si, a.f.j);
    return [P(0), P(1)];
  },
  // the band's eye on Settings, as last drawn: [x, y, its radius on screen, how open]
  band: () => HINT.band || null,
};
