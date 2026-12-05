'use strict';

/* ============================================================ transitions: the shared parts
   Every page change is an object the director plays (see 20-director.js). The fields it can have:
     name             what the tests, the judge and the bench call it
     dur              how long it lasts, in seconds (setup may give a different one as s.dur)
     slow             plays it this many times slower than its own time
     holds            [from, to] stretches when page time stops, so nothing on either page moves on its own
     needA, needB     whether page A or B is drawn again each frame (a value, or a function of t); live pages always are
     drawsB           it draws page B itself every frame, so the director leaves B's picture alone (the opening)
     hideA, hideB     parts of page A or B it draws itself, so the pages leave them out (a list, or a function of t, s)
     paramsA, paramsB what it asks of each page each frame (the pages read it with a.q)
     introB           how far each of page B's own parts has come in, per frame
     cues             [time, sound, options] to play (setup can add its own as s.cues); events, [time, fn] to run
     kickAt           when the page it lands on gets its little kick (null for none); postIn, parts of the new page
                      that fade in once it is over; keepCam, the Test's camera stays where it is
     skip(s, end)     it can be cut short by a click or a key (skipTr): the rest plays out quickly, ending at time end
     s.handAt         from this time on the new page's HTML (the links) comes in while it lands
     setup(A, B, run) works out everything that does not change frame to frame, and gives it back as s
     draw(t, A, B, s) draws one frame. It depends on t alone: the first frame is page A at rest and the last is page B
                      at rest, so a transition can be scrubbed, slowed down or stepped by the tests.
   A and B are { n: the page id, buf: its picture, bg: its colour }. The rest of this file is small tools they share.
   The transitions themselves are in 15 to 19. */
// prop names for each letter of a page title (L0, L1, ...), so a transition can hide or move single letters
const Ldefs = n =>
  world(n)
    .title.join('')
    .split('')
    .map((_, i) => 'L' + i);
// how far t is from a to b, as 0 to 1
const seg = (t, a, b) => sat((t - a) / (b - a));
// a field that is either a value or a function of (t, setup)
const resolve = (v, t, s) => (typeof v === 'function' ? v(t, s) : v);

// a page change played backwards: going back the way you came. The forward change is set up as if it were going
// the other way, then drawn from its last frame to its first. Its own cues are replaced by rcues if it has them.
// A way in usually ends on a slow settle (fills, a title rising, a robot steadying), which played backwards would be a
// slow start. So the way back runs at its own speed through each part of the forward run, blended smoothly so it never
// lurches: o.tail seconds of settle at o.fast times the speed (default 2), o.slow parts ([from, to, speed], in forward
// time) at their own speed, and the last o.ease seconds easing to a stop (default 0.3), so it lands on the old page
// gently. The forward run's state is s.f; its own times (and its own idea of its length) stay as they were.
const reverse = (tr, name, o = {}) => {
  const at = (t, s) => {
    const T = s.tab,
      n = T.length - 1;
    if (t <= 0) return s.f.dur;
    if (t >= T[n]) return 0;
    let lo = 0,
      hi = n;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (T[m] <= t) lo = m;
      else hi = m;
    }
    const k = (t - T[lo]) / Math.max(1e-9, T[hi] - T[lo]);
    return s.f.dur * (1 - (lo + k) / n);
  };
  return {
    name,
    // a page the way in keeps redrawing (because it poses it as it goes) is redrawn the whole way back too
    needA: !!tr.needB,
    needB: !!tr.needA,
    hideA: (t, s) => (s ? resolve(tr.hideB, at(t, s), s.f) : []),
    hideB: (t, s) => (s ? resolve(tr.hideA, at(t, s), s.f) : []),
    paramsA: tr.paramsB && ((t, s) => (s ? tr.paramsB(at(t, s), s.f) : null)),
    paramsB: tr.paramsA && ((t, s) => (s ? tr.paramsA(at(t, s), s.f) : null)),
    holds: tr.holds, // only holds over the whole run make sense both ways
    keepCam: tr.keepCam,
    setup(A, B, run) {
      const f = tr.setup(B, A, run, true),
        D = f.dur,
        Lt = Math.min(o.tail || 0, D * 0.6),
        fast = o.fast || 2,
        ease = Math.min(o.ease === undefined ? 0.3 : o.ease, D * 0.4);
      // speed at forward time x: fast through the settle, the slow parts slower, easing in to the end
      const sp = x => {
        let v = Lt ? lerp(1, fast, sm(seg(x, D - Lt - 0.12, D - Lt + 0.06))) : 1;
        for (const [a, b, k] of o.slow || []) v = lerp(v, k, sm(seg(x, a - 0.08, a)) * (1 - sm(seg(x, b, b + 0.08))));
        return v * (ease ? lerp(0.32, 1, sm(sat(x / ease))) : 1);
      };
      // how long the way back has taken by each forward moment, from the end of the forward run back to its start
      const N = 600,
        tab = [0];
      for (let i = 0; i < N; i++) {
        const x = D * (1 - (i + 0.5) / N);
        tab.push(tab[i] + D / N / sp(x));
      }
      const R = tab[N],
        toBack = c => {
          // a cue at time c of a plain backwards run lands at the matching moment of this one
          const i = clamp(Math.round((c / D) * N), 0, N);
          return tab[i];
        };
      const cues = (f.rcues || []).map(c => [toBack(c[0]), c[1], c[2]]);
      return { f, tab, dur: R, cues, kickAt: R - 0.05 };
    },
    draw: (t, A, B, s, run) => tr.draw(at(t, s), B, A, s.f, run),
  };
};
// one letter of page n's title (its part k, as Ldefs names it), drawn through matrix M, f of its own height below its
// place and clipped to its own line, so it rises out of the line as f goes to 0 (or sinks into it as f goes to 1)
function clipLetter(n, k, M, f) {
  const g = propsOf(n).props[k].g;
  setM(M);
  ctx.save();
  ctx.beginPath();
  ctx.rect(g.left - g.size * 0.1, g.base - g.size * 0.82, g.w + g.size * 0.2, g.size * 0.9);
  ctx.clip();
  drawProp(n, k, { M, dy: f * g.size * 0.9 });
  ctx.restore();
}
// the letters keys of page n's title rising into place one after another, each clipped to its own line: the first
// starts at t0, each next one stagger later, each taking dur, with a little overshoot. M: the page's matrix (default
// its own fit to the screen)
function riseLetters(n, keys, t, t0, stagger, dur, M = DF()) {
  keys.forEach((k, j) => {
    if (!propsOf(n).props[k]) return;
    const u = sat((t - t0 - j * stagger) / dur);
    if (u > 0) clipLetter(n, k, M, 1 - E.backOut(u, 1.3));
  });
}

// draws fn as one picture at strength a (0 to 1): into a clear layer first and then onto the screen, so parts that
// overlap fade together and nothing shows through anything else. layer: the canvas to use (default fadeLayer)
const fadeLayer = document.createElement('canvas');
function drawFaded(a, fn, layer = fadeLayer) {
  if (a <= 0.002) return;
  if (a >= 0.998) return fn();
  if (layer.width !== cv.width || layer.height !== cv.height) {
    layer.width = cv.width;
    layer.height = cv.height;
  }
  const saved = ctx;
  ctx = layer.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, layer.width, layer.height);
  try {
    fn();
  } finally {
    ctx = saved;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = a;
  ctx.drawImage(layer, 0, 0);
  ctx.globalAlpha = 1;
}
// parts of page n fading out together, through matrix M: groups are [names, alpha, lift], each group fading as one
// picture (drawFaded)
function fadeParts(n, groups, M) {
  for (const [names, a, dy] of groups) drawFaded(a, () => names.forEach(k => drawProp(n, k, { M, dy })));
  setM(M);
}

/* ---- page matrices ---- */
// a page's own fit to the screen, with a screen-space matrix S on top
const pageM = S => mul([DPR, 0, 0, DPR, FX * DPR, FY * DPR], mul(S, [K, 0, 0, K, W / 2, H / 2]));
// a matrix that zooms by z (and turns by rot) about the point (x, y), optionally moving that point to (tx, ty)
const zoomAt = (x, y, z, rot, tx, ty) =>
  mul(
    [1, 0, 0, 1, tx === undefined ? x : tx, ty === undefined ? y : ty],
    mul(TRS(0, 0, rot || 0, z), [1, 0, 0, 1, -x, -y])
  );
// a whole page drawn fresh through a screen-space matrix
function drawPage(n, S, o) {
  fillAll(world(n).bg);
  drawWorld(n, pageM(S), o || {});
}
