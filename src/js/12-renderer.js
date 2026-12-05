'use strict';

/* ============================================================ renderer
   A page is drawn from its build: items at depths (1 = the wall) and one hero, the thing you click to go on.
   Each page's hero is its own: the robot, the chip, the check, the robot on its stop. */
// the pages, in order. A page id is its number plus 4 (Home is 4, Settings is 8). Ids under 4 are the plain dark page
// shown while the game loads. pageOf turns any id back into 0 to 4, and world gives the page object for an id.
const PAGES = [home, mind, test, levels, settings];
const loaderW = { name: 'loader', bg: C.ink, build() {} };
const pageOf = n => (((n - 4) % 5) + 5) % 5;
const world = n => (n < 4 ? loaderW : PAGES[pageOf(n)]);

let hits = []; // the hit boxes the current page registered as it drew: [id, x, y, w, h] in world units
const cur = { p: null, cx: 0, cy: 0 }; // the page's hero and where its camera is centred
/* builds page n: runs its build(a) with the page builder a, and gives back its parts (items, sorted later by depth),
   its named parts (props) and its hero (p). The builder a:
     a.at(depth, draw), a.prop(name, depth, geometry, draw), a.hero({ x, y, r, draw ... }), a.hit(id, x, y, w, h)
     a.t (page time), a.big (the Big text scale), a.intro(name), a.q(key, default): what a page change asks of it
   o as for drawWorld */
function buildWorld(n, o) {
  const w = world(n),
    items = [],
    props = {};
  let p = null;
  o = o || {};
  const kt = kickT[w.name] === undefined ? -99 : kickT[w.name];
  const api = {
    t: pt,
    n,
    big: 1 + 0.25 * bigA,
    at: (L, fn) => items.push({ L, fn, i: items.length }),
    prop: (name, L, g, fn) => {
      const it = { L, fn, name, g, i: items.length };
      items.push(it);
      props[name] = it;
    },
    hero: q => {
      p = q;
      const it = {
        L: 1,
        name: 'hero',
        g: { x: q.x, y: q.y, r: q.r },
        i: items.length,
        fn: () => {
          const k = q.k || 1;
          if (k !== 1) {
            ctx.translate(q.x, q.y);
            ctx.scale(k, k);
            ctx.translate(-q.x, -q.y);
          }
          q.draw();
        },
      };
      items.push(it);
      props.hero = it;
    },
    pop: i => {
      const tau = hc - kt - i * 0.045;
      return tau > 0 ? 0.5 * Math.exp(-7 * tau) * Math.sin(10 * tau) : 0;
    },
    intro: k => (o.intro ? o.intro(k) : o.main ? postIntro(n, k) : 1),
    q: (k, d) => (o.params && o.params[k] !== undefined ? o.params[k] : d),
    hit: (id, x, y, ww, hh) => {
      if (o.main) hits.push([id, x, y, ww, hh]);
    },
  };
  w.build(api);
  return { w, items, props, p, api };
}
// a transition that draws the new page its own way, without some of its parts (Test to Mind draws the wires and chip
// but not the words), names those parts in postIn; once it is over they fade in rather than appear in one frame
let postIn = null;
const postIntro = (n, k) =>
  postIn && postIn.n === n && postIn.keys.includes(k) ? E.io(sat((clock - postIn.t) / 0.4)) : 1;
// draws page n through matrix B, its parts in depth order, each moved a little by the pointer's parallax (on the live
// page). o: main (it is the page on screen: it takes clicks and lets the pointer move it), hide (a set of part names to
// leave out), intro(name) (how far each part has come in; 0 leaves it out), params (what a page change asks of it)
function drawWorld(n, B, o) {
  o = o || {};
  const Wd = buildWorld(n, o),
    items = Wd.items,
    p = Wd.p;
  if (p && n === curN) p.k = 1 + hov.portal * 0.04 + (o.main ? knockAmt() : 0);
  let cx = 0,
    cy = 0;
  if (o.main) {
    cx += smx * 16 * parW;
    cy += smy * 11 * parW;
    cur.p = p;
    cur.cx = cx;
    cur.cy = cy;
  }
  items.sort((A, Bq) => Bq.L - A.L || A.i - Bq.i);
  for (const it of items) {
    if (it.name && ((o.hide && o.hide.has(it.name)) || (o.intro && o.intro(it.name) <= 0))) continue;
    setM(mul(B, [1, 0, 0, 1, -cx / it.L, -cy / it.L]));
    ctx.globalAlpha = 1;
    it.fn();
  }
  ctx.globalAlpha = 1;
}
// page n's parts, built once a frame (or afresh, with options o), so page changes can draw single parts of it
let propCache = { key: -1, map: {} };
function propsOf(n, o) {
  if (o) return buildWorld(n, o);
  if (propCache.key !== clock) propCache = { key: clock, map: {} };
  return propCache.map[n] || (propCache.map[n] = buildWorld(n, {}));
}
// draw one element of a page anywhere: ov = { x, y | dx, dy, s, sx, sy, rot, M }
function drawProp(n, name, ov, o) {
  ov = ov || {};
  const Wd = propsOf(n, o),
    it = Wd.props[name];
  if (!it) return;
  const g = it.g;
  setM(ov.M || DF());
  ctx.globalAlpha = 1;
  ctx.translate(ov.x !== undefined ? ov.x : g.x + (ov.dx || 0), ov.y !== undefined ? ov.y : g.y + (ov.dy || 0));
  if (ov.rot) ctx.rotate(ov.rot);
  const s = ov.s === undefined ? 1 : ov.s;
  if (s <= 0) return;
  ctx.scale(s * (ov.sx === undefined ? 1 : ov.sx), s * (ov.sy === undefined ? 1 : ov.sy));
  ctx.translate(-g.x, -g.y);
  it.fn();
}
// the two off-screen pictures a page change draws its old page (A) and new page (B) into. renderTo draws page n into
// buf (w x h pixels, the screen's size by default) through matrix base (the page at rest by default); o as for drawWorld
const bufA = document.createElement('canvas'),
  bufB = document.createElement('canvas');
function renderTo(buf, n, o, base, w, h) {
  w = w || cv.width;
  h = h || cv.height;
  if (buf.width !== w || buf.height !== h) {
    buf.width = w;
    buf.height = h;
  }
  const saved = ctx;
  ctx = buf.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = world(n).bg;
  ctx.fillRect(0, 0, w, h);
  drawWorld(n, base || DR(), o || {});
  ctx = saved;
}
