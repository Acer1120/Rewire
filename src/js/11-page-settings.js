'use strict';

/* ============================================================ settings
   Six full-width bands under a black header. A band is its own control: drag along Speed or Sound to set a level, tap
   Screen shake, Big text or Hints to switch it. The last band, Start over, wipes your progress: hold it and it fills
   up, and when it is full the game goes back to the title as if you had never played (startOver). Let go early and it
   drains away again. Every band also has a real HTML control laid over it (setUI, at the end of this file), so the page
   works with the keyboard and a screen reader.
   The corner icon on every page is the first four bands in small, each bar as long as its setting. */
const SET_C = [SP.blue, SP.orange, SP.yellow, SP.red, SP.white, SP.red],
  SET_K = ['speed', 'sound', 'shake', 'big', 'hint', 'reset'],
  SET_N = ['Speed', 'Sound', 'Screen shake', 'Big text', 'Hints', 'Start over'],
  SET_NB = SET_K.length,
  SET_HINT = 4, // the Hints band: the hint's eye on or off (21-hint.js)
  SET_GO = 5; // the Start over band
// how long Start over has to be held, and how long a screen reader's first press waits for the second
const SO_HOLD = 1.2,
  SO_ARM = 4;
// Start over's state: when the hold began (t0, -1 when nothing holds it) and what holds it ('ptr' or 'key'), how full
// the band is (k), how full it was when let go and when (it drains from there), a screen reader's first press (armT),
// a press too short to count (tapT: the word Hold gives a hop), the ticks heard so far in this hold, gone: it filled
// up and the page is on its way home, and keyDown: the key that filled it is still down. hintA is the Hints band's
// level, eased so the band slides
const SO = {
  t0: -1,
  by: '',
  k: 0,
  upK: 0,
  upT: -9,
  armT: -9,
  tapT: -9,
  ticks: 0,
  gone: false,
  keyDown: false,
  hintA: -1,
};
// a band's empty part: its colour taken most of the way to black. Start over's is the header's own black, so at rest
// the page ends in the black it starts with. setVal: band i's level as it shows it (shake, big text and the eye show
// an eased value, so the bands slide; Start over shows how far it has been held). setOn: whether switch band i is on
const TRACKS = SET_C.map((c, i) => (i === SET_GO ? SP.ink : mixH(c, SP.ink, 0.72))),
  trackOf = i => TRACKS[i];
const setVal = i =>
  i < 2 ? opts[SET_K[i]] : i < SET_HINT ? opts[SET_K[i] + 'A'] : i === SET_HINT ? Math.max(0, SO.hintA) : SO.k;
const setOn = i => (i === SET_HINT ? !HINT.off : !!opts[SET_K[i]]);
// the settings icon, top right: in the corner, but never further out than the right edge of the pages' own column (on a
// wide screen it would be off on its own)
const iconGeo = () => ({
  x: Math.min(W / 2 / K - P2(96, 86), P2(700, 370)),
  y: -H / 2 / K + P2(86, 96),
  L: 60,
  bh: 9,
  gap: 9,
});
const barLens = () => [0, 1, 2, 3].map(i => lerp(0.25, 1, setVal(i)));
function barRect(G, i) {
  const len = barLens()[i] * G.L,
    y = G.y + (i - 1.5) * (G.bh + G.gap);
  return [G.x - G.L / 2, y - G.bh / 2, G.x - G.L / 2 + len, y + G.bh / 2];
}
function drawBars(G, col, k) {
  ctx.fillStyle = col;
  for (let i = 0; i < 4; i++) {
    const r = barRect(G, i);
    ctx.save();
    ctx.translate(G.x, G.y);
    ctx.scale(k, k);
    ctx.translate(-G.x, -G.y);
    rr((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, r[2] - r[0], r[3] - r[1], G.bh / 2);
    ctx.fill();
    ctx.restore();
  }
}
// the settings icon in the corner, as a part of the page being built (a) in col, with its hit box
function setIcon(a, col) {
  const G = iconGeo();
  a.prop('cog', 1, { x: G.x, y: G.y }, () => drawBars(G, col, 1 + hov.set * 0.1));
  a.hit('settings', G.x - 55, G.y - 55, 110, 110);
}
// where everything sits on the settings page, in page units: the header, then the six bands
// the header is always at least as tall as the test page's floor, so going down through that floor lands on plain black
function setGeo() {
  const half = W / 2 / K,
    hv = H / 2 / K,
    top = -hv,
    bt = top + Math.max(P2(250, 360), hv - testGeo().gy + 30),
    bh = (hv - bt) / SET_NB;
  const sy = y => (Math.round((H / 2 + y * K) * DPR) / DPR - H / 2) / K; // band edges on whole device pixels, so they meet without seams
  return {
    half,
    hv,
    top,
    bt,
    bh,
    rects: [
      [-half - 4, top - 4, half + 4, sy(bt)],
      ...SET_K.map((_, i) => [-half - 4, sy(bt + i * bh), half + 4, i === SET_NB - 1 ? hv + 4 : sy(bt + (i + 1) * bh)]),
    ],
  };
}
// where the bands' names start and their words on the right end
const setLX = () => P2(-730, -400),
  setRX = G => G.half - P2(70, 44);
// the widest word each band can show on its right (Start over's Press again gives way instead, see drawBand)
const SET_WIDE = ['100%', '100%', 'Off', 'Off', 'Off', 'Hold'];
// the size of the bands' words: as big as the bands allow, but never so big that a name runs into its word on the
// right (Big text on a phone). One size for every band, so they line up
function setSize(G) {
  const s = Math.min(G.bh * 0.42, 92) * (1 + 0.15 * bigA),
    room = setRX(G) - setLX();
  let k = 1;
  SET_N.forEach((n, i) => {
    const w = measure(n, s, BIG) + measure(SET_WIDE[i], s, BIG) + s * (i === SET_HINT ? 2 : 0.6);
    k = Math.min(k, room / w);
  });
  return s * k;
}
// the Speed band's little robot: small enough to stand in its band, antenna and all
const speedS = bh => Math.min(bh * 0.44, 64);
// where the Speed band's little robot runs: at the end of the fill, but never on top of the word "Speed"
function speedX(G, S, fe) {
  const r = G.rects[1],
    end = setLX() + measure(SET_N[0], setSize(G), BIG) + 18 + S * 0.55;
  return Math.max(r[0] + S, end, fe - S * 0.9);
}
// what band i says on its right: a level, On or Off, or what to do to Start over
const setWord = i =>
  i < 2
    ? Math.round(setVal(i) * 100) + '%'
    : i < SET_GO
      ? setOn(i)
        ? 'On'
        : 'Off'
      : clock - SO.armT < SO_ARM
        ? 'Press again'
        : 'Hold';
// how far the word Hold is up in its hop, after a press too short to count (size: the words' size)
function soHop(size) {
  const u = (clock - SO.tapT) / 0.42;
  return u > 0 && u < 1 ? size * 0.24 * Math.sin(Math.PI * u) * (1 - 0.4 * u) : 0;
}
// noBot: leave out the Speed band's little robot (a way in that brings its own robot to that spot); noBg: only what is
// on the band, not the band itself (a page change that draws the band its own way)
function drawBand(G, i, f, tx, noBot, noBg) {
  const [x0, y0, x1, y1] = G.rects[i + 1],
    bh = y1 - y0,
    v = setVal(i),
    fe = x0 + (x1 - x0) * v * f;
  if (!noBg) {
    ctx.fillStyle = trackOf(i);
    ctx.fillRect(x0, y0, x1 - x0, bh);
    ctx.fillStyle = SET_C[i];
    ctx.fillRect(x0, y0, fe - x0, bh);
  }
  if (tx <= 0) return;
  const size = setSize(G),
    base = y0 + G.bh / 2 + size * 0.36 + (1 - tx) * G.bh * 0.8,
    lx = setLX(),
    rx = setRX(G),
    nw = measure(SET_N[i], size, BIG),
    val = setWord(i),
    // the word on the right gets smaller rather than run into the name (Press again, on a phone)
    vs = clamp((rx - lx - nw - size * 0.6) / measure(val, 1, BIG), size * 0.45, size),
    hop = i === SET_GO ? soHop(size) : 0;
  for (const [cx0, cx1, col] of [
    [x0, fe, SP.ink],
    [fe, x1, SP.white],
  ]) {
    if (cx1 <= cx0) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx0, y0, cx1 - cx0, bh);
    ctx.clip();
    text(SET_N[i], lx, base, size, col, { st: BIG, wt: 800 });
    text(val, rx, base - hop, vs, col, { st: BIG, wt: 800, al: 'right' });
    ctx.restore();
  }
  // some bands show their setting at work: a little robot running at the speed you set, the sound's level bouncing,
  // and the hint eye, open or shut
  if (tx < 0.6 || i === 2 || i === 3 || i === SET_GO || (noBot && i === 0)) return;
  const k = E.o4(sat((tx - 0.6) / 0.4)),
    S = (i === 0 ? speedS(bh) : Math.min(bh * 0.5, 64)) * k,
    yb = y1 - bh * 0.16,
    xe = i === 0 ? speedX(G, S, fe) : Math.max(x0 + S, lx + nw + S, fe - S * 0.9);
  if (i === 0) {
    const g = gait(clock * lerp(60, 420, v), S * 0.9, 0.3, S * 0.18);
    drawBot(xe, yb, S, {
      feet: g.feet,
      lift: S * 0.08 * g.air,
      rot: 0.06 + 0.18 * v,
      look: [1, 0.2],
      blink: blinkAt(clock, 2.1),
      shadow: false,
    });
  } else if (i === 1) {
    // (black on the fill, white past it, like the words)
    for (const [cx0, cx1, col] of [
      [x0, fe, SP.ink],
      [fe, x1, SP.white],
    ]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx0, y0, Math.max(0, cx1 - cx0), bh);
      ctx.clip();
      ctx.fillStyle = col;
      for (let b = 0; b < 5; b++) {
        const h = S * (0.25 + 0.75 * v * (0.5 + 0.5 * Math.sin(clock * (7 + b * 2.3) + b * 1.7)));
        rr(xe - S * 0.7 + b * S * 0.32, yb - h / 2, S * 0.18, h, S * 0.09);
        ctx.fill();
      }
      ctx.restore();
    }
  } else setHintGlyph(lx + nw + size * 0.75, base - size * 0.37, size * 0.95 * k, v);
}
// the Hints band's own little eye, beside its name, centred on (x, y) at size S: the hint's eye (hintEyeDraw in
// 21-hint-show.js) in a little ink square. On, it is open and looks about; off, its lids shut and leave a seam (on: 0 to
// 1, as the band slides)
function setHintGlyph(x, y, S, on) {
  if (S < 1) return;
  const R = S * 0.48,
    r = R * 0.68;
  rr(x, y, R * 2, R * 2, R * 0.62);
  ctx.fillStyle = SP.ink;
  ctx.fill();
  const m = ctx.getTransform();
  HINT.band = [(m.a * x + m.c * y + m.e) / DPR, (m.b * x + m.d * y + m.f) / DPR, (r * m.a) / DPR, on]; // (for the tests)
  // it glances from side to side, holding each look a while
  hintEyeDraw(x, y, r, {
    shut: 1 - on,
    look: [0.8 * Math.tanh(3 * Math.sin(clock * 0.7)), 0.2],
    blink: on * hintBlink(),
  });
  if (on < 0.98) {
    ctx.save();
    ctx.globalAlpha *= 1 - on;
    ctx.strokeStyle = mixH(SP.ink, SP.white, 0.55);
    ctx.lineWidth = R * 0.11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y - r * 1.2, r * 1.4, Math.PI * 0.36, Math.PI * 0.64);
    ctx.stroke();
    ctx.restore();
  }
}
// the close mark on Settings: an X at (x, y), at size k (0 to 1, a little over as it pops in)
function drawClose(x, y, k, col) {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.strokeStyle = col;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-24, -24);
  ctx.lineTo(24, 24);
  ctx.moveTo(24, -24);
  ctx.lineTo(-24, 24);
  ctx.stroke();
  ctx.restore();
}
// the Settings page: what it draws, as parts for the renderer (see 12-renderer.js)
const settings = {
  name: 'settings',
  bg: SP.ink,
  chrome: SP.white,
  title: ['Settings'],
  build(a) {
    const G = setGeo(),
      IG = iconGeo();
    for (let i = 0; i < SET_NB; i++) {
      const r = G.rects[i + 1];
      a.prop('band' + i, 1, { x: 0, y: (r[1] + r[3]) / 2 }, () =>
        drawBand(G, i, a.intro('fill' + i), a.intro('text' + i), a.q('noBot', false))
      );
      a.hit(SET_K[i], r[0] + 4, r[1], r[2] - r[0] - 8, r[3] - r[1]);
    }
    a.prop('close', 1, { x: IG.x, y: IG.y }, () =>
      drawClose(IG.x, IG.y, a.intro('close') * (1 + hov.set * 0.1), SP.white)
    );
    a.hit('close', IG.x - 55, IG.y - 55, 110, 110);
    {
      // (in Big text too, it never runs off the side of a phone)
      const size = Math.min(
        Math.min(fit('Settings', P2(620, 700), 220, BIG), (G.bt - G.top) * 0.5) * a.big,
        fit('Settings', setRX(G) - setLX(), 999, BIG)
      );
      title(a, 'Settings', setLX(), G.bt - P2(56, 70), size, SP.white, 0, BIG, 0.92);
    }
  },
};

/* ============================================================ switching and starting over */
// switches band i (Screen shake, Big text or Hints) the other way
function setToggle(i) {
  if (i === SET_HINT) {
    HINT.off = !HINT.off;
    if (HINT.off) hintClose();
    hintSave();
  } else {
    opts[SET_K[i]] = opts[SET_K[i]] ? 0 : 1;
    if (i === 2 && opts.shake) shakeT0 = clock;
  }
  sfx('tick', { p: setOn(i) ? 1.25 : 0.9 });
}
// Start over pressed down (by: 'ptr' or 'key'): it starts to fill, from wherever it had drained to
function soDown(by) {
  if (busy || !loaded || pageOf(curN) !== 4 || SO.gone || SO.t0 >= 0) return;
  SO.t0 = clock - SO.k * SO_HOLD;
  SO.by = by;
  SO.armT = -9;
  SO.ticks = Math.min(2, Math.floor(SO.k * 3));
  sfx('creak', { p: 1.2, v: 0.3 });
}
// Start over let go (by what holds it, or anything when by is left out) before it was full: it drains away
function soUp(by) {
  if (SO.t0 < 0 || (by && by !== SO.by)) return;
  if (clock - SO.t0 < 0.3) SO.tapT = clock;
  soLetGo();
}
function soLetGo() {
  SO.upK = SO.k;
  SO.upT = clock;
  SO.t0 = -1;
  SO.by = '';
  SO.armT = -9;
}
// a press that is not a hold, from a screen reader: the first arms it (the band fills and counts down), a second
// before it runs out starts over
function soPress() {
  if (busy || !loaded || pageOf(curN) !== 4 || SO.gone) return;
  if (clock - SO.armT < SO_ARM) return startOver();
  SO.armT = clock;
  setSay('Press again to erase all your progress.');
  sfx('creak', { p: 1.2, v: 0.3 });
}
// the band is full: everything you have done is wiped, and the page goes home, where the title is new and How to play
// plays by itself, the same as the very first time (firstVisit, 27-start.js). Your settings stay as they are
function startOver() {
  Object.assign(SO, { keyDown: SO.by === 'key', t0: -1, by: '', k: 1, armT: -9, gone: true });
  sfx('clunk', { p: 0.8, v: 0.6 });
  resetGame();
  hintReset();
  labReset();
  // the title as new: every wire in and the robot standing, setting off just after the page lands
  homeOpen(clock + 9);
  HM.seenHint = false;
  retP = 0;
  if (go(0) && TR) homeOpen(clock + ((TR.st && TR.st.dur) || TR.tr.dur));
  firstVisit();
  setSay('Progress erased. Starting over.');
}
// once a frame (25-loop.js): Start over fills while it is held and drains when it is not, the Hints band slides, and
// the HTML controls follow the bands
function setTick(dt) {
  const hT = HINT.off ? 0 : 1;
  SO.hintA = SO.hintA < 0 ? hT : SO.hintA + (hT - SO.hintA) * (1 - Math.exp(-dt / 0.09));
  const here = loaded && !busy && pageOf(curN) === 4;
  // the band stays full while the page goes home, and is empty again once it is there
  if (SO.gone) {
    if (!busy) Object.assign(SO, { k: 0, upK: 0, gone: false });
  } else if (!here && (SO.t0 >= 0 || clock - SO.armT < SO_ARM)) soLetGo();
  else if (SO.t0 >= 0) {
    SO.k = sat((clock - SO.t0) / SO_HOLD);
    // a tick a third of the way and two thirds, each higher, then the clunk as it starts over
    while (SO.ticks < Math.min(2, Math.floor(SO.k * 3))) {
      SO.ticks++;
      sfx('tick', { p: 1 + 0.3 * SO.ticks, v: 0.5 });
    }
    if (SO.k >= 1) startOver();
  } else if (clock - SO.armT < SO_ARM) SO.k = 1 - E.io(sat((clock - SO.armT) / SO_ARM));
  else SO.k = SO.upK * (1 - E.o4(sat((clock - SO.upT) / 0.4)));
  setUITick(here);
}

/* ============================================================ the HTML over the bands
   One real control per band, laid exactly over it and otherwise invisible: two sliders, three switches and the Start
   over button. The canvas still takes the pointer (the controls let it through); these are for the keyboard and
   screen readers. Tab to a band: the arrows move a slider, Enter or Space flips a switch, and Start over is held down
   with Space or Enter (or, from a screen reader, pressed twice). */
document.body.insertAdjacentHTML(
  'beforeend',
  `<div id="setUI" role="group" aria-label="Settings">${SET_N.map((n, i) =>
    i < 2
      ? `<div data-set="${i}" role="slider" tabindex="0" aria-label="${n}" aria-valuemin="0" aria-valuemax="100"></div>`
      : i < SET_GO
        ? `<button data-set="${i}" type="button" role="switch" aria-label="${n}"></button>`
        : `<button data-set="${i}" type="button" aria-label="${n}" aria-describedby="setGoTip"></button>`
  ).join('')}<span id="setGoTip" hidden>Erases all your progress. Hold it down, or press it twice.</span>
<div id="setSay" class="setSr" role="status" aria-live="polite"></div></div>`
);
const setUI = $('#setUI'),
  setCtl = [...setUI.querySelectorAll('[data-set]')],
  setSayEl = $('#setSay');
// says s to screen readers
function setSay(s) {
  setSayEl.textContent = '';
  setSayEl.textContent = s;
}
// once a frame: on the Settings page at rest, each control is put over its band and says what its band shows
function setUITick(here) {
  if (!here) return;
  const G = setGeo(),
    css4 = r => {
      const a = [Math.max(0, W / 2 + (r[0] - cur.cx) * K), Math.max(0, H / 2 + (r[1] - cur.cy) * K)],
        b = [Math.min(W, W / 2 + (r[2] - cur.cx) * K), Math.min(H, H / 2 + (r[3] - cur.cy) * K)];
      return `left:${a[0].toFixed(1)}px;top:${a[1].toFixed(1)}px;width:${(b[0] - a[0]).toFixed(1)}px;height:${(b[1] - a[1]).toFixed(1)}px`;
    };
  setCtl.forEach((el, i) => {
    const pos = css4(G.rects[i + 1]);
    if (el.getAttribute('style') !== pos) el.setAttribute('style', pos);
    if (i < 2) {
      const v = String(Math.round(opts[SET_K[i]] * 100));
      if (el.getAttribute('aria-valuenow') !== v) {
        el.setAttribute('aria-valuenow', v);
        el.setAttribute('aria-valuetext', v + '%');
      }
    } else if (i < SET_GO) {
      const on = String(setOn(i));
      if (el.getAttribute('aria-checked') !== on) el.setAttribute('aria-checked', on);
    }
  });
}
setUI.addEventListener('click', e => {
  const el = e.target.closest('[data-set]');
  if (!el || busy) return;
  const i = +el.dataset.set;
  if (i >= 2 && i < SET_GO) setToggle(i);
  // a click on Start over that no key held down is a screen reader's press
  else if (i === SET_GO && !el.dataset.key) soPress();
});
setUI.addEventListener('keydown', e => {
  const el = e.target.closest('[data-set]');
  if (!el) return;
  const i = +el.dataset.set,
    hold = e.key === ' ' || e.key === 'Enter';
  if (i < 2) {
    const d = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.2, PageDown: -0.2 }[
        e.key
      ],
      k = SET_K[i];
    if (d === undefined && e.key !== 'Home' && e.key !== 'End') return;
    opts[k] = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : sat(Math.round((opts[k] + d) * 20) / 20);
    sfx('tick', { p: 0.8 + 0.6 * opts[k], v: 0.4 });
  } else if (i === SET_GO && hold) {
    el.dataset.key = '1';
    if (!e.repeat) soDown('key');
  } else return;
  // the page's own keys (the arrows leave Settings, Enter goes back) are not for these
  e.preventDefault();
  e.stopPropagation();
});
setUI.addEventListener('keyup', e => {
  const el = e.target.closest('[data-set]');
  if (!el || +el.dataset.set !== SET_GO || (e.key !== ' ' && e.key !== 'Enter')) return;
  e.preventDefault();
  soUp('key');
  // the click a key makes as it comes up is part of the hold, not a press of its own
  setTimeout(() => delete el.dataset.key, 0);
});
setCtl[SET_GO].addEventListener('blur', () => {
  soUp('key');
  delete setCtl[SET_GO].dataset.key;
});
addEventListener('pointercancel', () => soUp('ptr'));
// a key that held Start over all the way is still down as the page goes home: its repeats are not Start on the title
addEventListener(
  'keydown',
  e => {
    if (!SO.keyDown || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  true
);
addEventListener('keyup', e => {
  if (e.key === ' ' || e.key === 'Enter') SO.keyDown = false;
});
