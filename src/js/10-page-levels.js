'use strict';

/* ============================================================ levels
   A line of stops, one per level. Fixed ones are filled, the one you are on is the big white stop, the rest are outlines.
   The robot waits on top of the white stop, alive and watching your pointer. Tap it (or the stop) to play, or tap any
   stop you have opened to play that one again. */
// where the path goes for this screen: its left end (x0, the right end mirrors it), middle height (yc) and wave (amp),
// the stops' size (R), the floor it rises from (gyFrom) and the level card's box
const levelGeo = () => {
  if (PORT) return { x0: -380, yc: 200, amp: 150, R: 26, gyFrom: 600, card: [-400, -390, 400, -150] };
  // the path keeps between the card over it and the dock's words under it. bot: the lowest a stop (with the stars
  // under it) may reach. The last stop sits under the card with the robot on it when you get there, so that needs the
  // robot's height (166) and a little air under the card (230 tall). When it gets short (a phone on its side, a short laptop
  // window) the card lifts a little first, then the path comes up and flattens out
  const bot = H / 2 / K - DOCKW + 12,
    cy0 = clamp(bot - 676, -380, -335),
    amp = clamp((bot - cy0 - 460) / 1.96, 50, 110);
  return {
    x0: -640,
    yc: Math.min(175, bot - 0.96 * amp - 60),
    amp,
    R: 32,
    gyFrom: 335,
    card: [10, cy0, 640, cy0 + 230],
  };
};
// the stops sit evenly along the path itself, not just evenly across the screen, so where it climbs steeply they keep
// their distance. f (0 to 1) is how far along the path; lvAcross turns it into how far across, from a table of the
// path's length made once per shape
const lvLen = {};
function lvAcross(G, f) {
  const key = G.x0 + ',' + G.amp,
    N = 240;
  let T = lvLen[key];
  if (!T) {
    T = lvLen[key] = [0];
    for (let i = 1; i <= N; i++) {
      const a = (i - 1) / N,
        b = i / N,
        dx = (-2 * G.x0) / N,
        dy = G.amp * (Math.sin(b * Math.PI * 2.5) - Math.sin(a * Math.PI * 2.5));
      T.push(T[i - 1] + Math.hypot(dx, dy));
    }
  }
  const d = sat(f) * T[N];
  let i = 1;
  while (i < N && T[i] < d) i++;
  return (i - 1 + (d - T[i - 1]) / (T[i] - T[i - 1] || 1)) / N;
}
// a point f (0 to 1) of the way along the level path, in page units. b: how far it has risen from the floor into
// place, w: how much it waves (both 1 at rest; a page change can grow the path out of a flat line)
const lvPt = (G, f, b, w) => {
  const g = lvAcross(G, f);
  return [
    lerp(G.x0, -G.x0, g),
    lerp(G.gyFrom, G.yc, b === undefined ? 1 : b) - G.amp * (w === undefined ? 1 : w) * Math.sin(g * Math.PI * 2.5),
  ];
};
// the path between the stops: dotted all along, and solid up to upF (0 to 1; by default the stop you are on). tail: an
// x where the solid line starts on the floor instead (a page change drawing it in)
function levelPath(G, b, w, tail, upF) {
  const N = 120,
    upto = Math.round(N * (upF === undefined ? game.cur / (NLV - 1) : upF));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const p = lvPt(G, i / N, b, w);
    ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]);
  }
  ctx.strokeStyle = rgba(SP.ink, 0.35);
  ctx.lineWidth = 4;
  ctx.setLineDash([2, 12]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  const hasTail = tail !== null && tail !== undefined;
  if (hasTail) ctx.moveTo(tail, lerp(G.gyFrom, G.yc, b));
  for (let i = 0; i <= upto; i++) {
    const p = lvPt(G, i / N, b, w);
    ctx[i || hasTail ? 'lineTo' : 'moveTo'](p[0], p[1]);
  }
  ctx.strokeStyle = SP.ink;
  ctx.lineWidth = 6;
  ctx.stroke();
}
// the robot waits on top of the stop you are on: where it stands and how big it is
const levelBot = G => {
  const [x, y] = lvPt(G, game.cur / (NLV - 1));
  return { x, yb: y - G.R * 1.4 + 3, S: P2(66, 58) };
};
// its pose while it waits: alive, and watching your pointer
function levelBotPose(B) {
  let look = null;
  if (ptr.x >= 0) {
    const w = wpt(),
      dx = w.x - B.x,
      dy = w.y - (B.yb - B.S * 0.9),
      d = Math.hypot(dx, dy) || 1;
    look = [(dx / d) * Math.min(1, d / 260), (dy / d) * Math.min(1, d / 260)];
  }
  // on its stop it takes its time: a slower, calmer idle, and its eye follows you without darting
  const p = idlePose(clock * 0.72, 0.7, B.S, look ? follow('lvlook', look, 6) : null);
  p.open = 1 + 0.12 * hov.portal;
  p.ant = sprung('lvbot', -0.25, p.lift);
  return p;
}
// a stop: fixed (filled), open (solid ring), or not yet open (faint)
function lvNode(i, x, y, R, sq, sx) {
  ctx.save();
  ctx.translate(x + (sx || 0), y);
  ctx.scale(1 + (sq || 0), 1 - (sq || 0));
  if (game.done[i]) {
    circ(0, 0, R, SP.ink);
    text(String(i + 1), 0, R * 0.34, R * 0.95, SP.orange, { al: 'center', st: BIG, wt: 800 });
  } else if (unlocked(i)) {
    circ(0, 0, R, SP.orange);
    ring(0, 0, R - 3, 6, SP.ink);
    text(String(i + 1), 0, R * 0.34, R * 0.95, SP.ink, { al: 'center', st: BIG, wt: 800 });
  } else {
    circ(0, 0, R, SP.orange);
    ring(0, 0, R - 2, 4, rgba(SP.ink, 0.45));
    text(String(i + 1), 0, R * 0.34, R * 0.95, rgba(SP.ink, 0.45), { al: 'center', st: BIG, wt: 800 });
  }
  ctx.restore();
}
function nodeStars(i, x, y, R) {
  if (!game.done[i]) return;
  const n = game.stars[i] || 1,
    r = R * 0.2;
  for (let k = 0; k < 3; k++)
    star(x + (k - 1) * r * 2.5, y + R + r * 2.2, r, k < n, k < n ? SP.ink : rgba(SP.ink, 0.4));
}
// what a level is about and how you did on it: its name, its hint, and its stars once it is fixed, set straight
// on the page
function drawLevelCard(box, i, show) {
  if (show <= 0) return;
  const [x0, y0, x1] = box,
    w = x1 - x0,
    Lv = LEVELS[i],
    open = unlocked(i),
    say = open ? Lv.hint : `Fix level ${i} first.`,
    words = say.split(' '),
    lines = [''],
    fs = 20,
    room = w;
  for (const wd of words) {
    const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + wd : wd;
    if (lblW(t, fs) > room && lines[lines.length - 1]) lines.push(wd);
    else lines[lines.length - 1] = t;
  }
  const lh = Math.max(28, lblPx(fs) * 1.3), // the hint's line pitch (more where its words are held at their smallest)
    name = open ? Lv.name : 'Locked',
    ns = Math.min(58, (w / Math.max(1, measure(name, 100, 'normal'))) * 100),
    ny = y0 + 62;
  ctx.globalAlpha = show;
  text(name, x0, ny, ns, SP.ink, { st: 'normal', wt: 900 });
  lines.slice(0, 2).forEach((l, k) => lbl(l, x0, ny + 46 + k * lh, SP.ink, { size: fs, wt: 500 }));
  if (game.done[i]) {
    const n = game.stars[i] || 1,
      fy = ny + 46 + Math.min(2, lines.length) * lh + 18,
      tn = game.tests[i] || 1;
    for (let k = 0; k < 3; k++) star(x0 + 13 + k * 31, fy - 7, 13, k < n, k < n ? SP.ink : rgba(SP.ink, 0.35));
    lbl(`Fixed in ${tn} ${tn === 1 ? 'test' : 'tests'}`, x0 + 106, fy, SP.ink, { size: 17, wt: 700 });
  }
  ctx.globalAlpha = 1;
}
function goldNode(x, y, r, i) {
  circ(x, y, r, SP.white);
  text(String((i === undefined ? game.cur : i) + 1), x, y + r * 0.34, r * 0.95, SP.ink, {
    al: 'center',
    st: BIG,
    wt: 800,
  });
}
// the Levels page: what it draws, as parts for the renderer (see 12-renderer.js)
const levels = {
  name: 'levels',
  bg: SP.orange,
  chrome: SP.ink,
  title: ['Levels'],
  build(a) {
    const G = levelGeo(),
      R = G.R,
      nsq = a.q('nodeSq', null),
      cu = game.cur,
      [cx, cy] = lvPt(G, cu / (NLV - 1));
    a.geo = G;
    a.prop('path', 1, { x: 0, y: G.yc }, () => {
      const f = a.intro('path');
      if (f >= 1) return levelPath(G, 1, 1, null, a.q('upF', undefined));
      const hw = W / 2 / K + 20;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-hw, -H / K, 2 * hw * f, (2 * H) / K);
      ctx.clip();
      levelPath(G, 1, 1, null);
      ctx.restore();
    });
    for (let i = 0; i < NLV; i++) {
      if (i === cu) continue;
      const [x, y] = lvPt(G, i / (NLV - 1)),
        ts = clock - st.nodeShake[i];
      const shake = ts < 0.45 ? 6 * Math.sin((ts / 0.45) * 3 * TAU) * (1 - ts / 0.45) : 0;
      a.prop('node' + i, 1, { x, y }, () => {
        lvNode(i, x, y, R * (1 + a.pop(4 + i) * 0.1), nsq ? nsq[i] || 0 : 0, shake);
        nodeStars(i, x + shake, y, R);
      });
      a.hit('node' + i, x - R, y - R, R * 2, R * 2);
    }
    const gr = R * 1.4 * a.q('portalPop', 1),
      LB = levelBot(G);
    a.hero({
      x: cx,
      y: cy - gr * 0.7,
      r: gr * 1.7,
      draw: () => {
        const u = (clock / 2.2) % 1;
        ring(cx, cy, gr * (1 + 0.55 * E.o4(u)), 3 * (1 - u), rgba(SP.white, 0.8 * (1 - u)));
        const sq = a.q('heroSq', 0);
        ctx.save();
        ctx.translate(cx, cy + gr);
        ctx.scale(1 + sq, 1 - sq);
        ctx.translate(-cx, -cy - gr);
        goldNode(cx, cy, gr, cu);
        ctx.restore();
        nodeStars(cu, cx, cy, gr);
      },
    });
    // the robot, on top of its stop. A page change can pose it (bot) or take it away to draw it itself (botOff)
    a.prop('bot', 0.99, { x: LB.x, y: LB.yb }, () => {
      if (a.q('botOff', false)) return;
      drawBot(LB.x, LB.yb, LB.S, Object.assign(levelBotPose(LB), a.q('bot', null) || {}));
    });
    {
      const x = P2(-730, -400),
        size = fit('Levels', P2(430, 640), P2(200, 300), BIG) * a.big;
      title(a, 'Levels', x, P2(-205, -470), size, SP.ink, 0, BIG, 0.92);
    }
    // about one level: the one under your pointer, or the one you are on. On a tall screen it sits between the title
    // and the map, where there is room for it
    a.prop('card', 1, { x: 0, y: 0 }, () => {
      const i = hov.tip > 0.4 ? hov.tipI : cu;
      drawLevelCard(G.card, i, a.intro('path'));
    });
    setIcon(a, SP.ink);
  },
};
