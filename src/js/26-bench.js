'use strict';

/* ============================================================ the transition bench
   Only in the bench build (node tools/build.mjs --bench); the game itself never has it.

   A little tab sits on the edge of the screen with a robot's eye in it, out of the way of the game's own buttons. It
   slides out to show what is playing (the eye watches the run go by, shuts halfway when it is held, and smiles when a
   run is done) and tucks back in when nothing is. Drag it up or down either side; let go and it snaps to the nearer
   edge. Click it (or press B) and the bench unfolds from it:
     - the picker: the transition and the pages it runs between. Click it for the patch bay, every transition laid out
       by the page it starts on (down the side) and the page it goes to (along the top); click one to play it.
     - play or hold, and a track to scrub, with the run's sound cues marked on it and the frame you are on.
     - speed, loop, play them all, and how smoothly the last run went (frames a second, and drops: frames over 25 ms).
   Picking a run dips the screen to ink for a moment, sets its first page at rest, and plays it. While a run plays the
   bench folds down to just its track, and opens again when you point at it. When a run ends, the page is live; step
   back (comma) and it picks the run up from its last frame. Runs start, wait and loop on real time, so a slow speed
   only slows the runs themselves.

   Keys (none of them the game's own): B opens and closes the bench, Esc closes it, [ and ] pick, space or K holds and
   plays, comma and full stop step a frame (with Shift, ten), R replays, O loops, A plays them all, V changes speed.
   It hooks into the director through TRH (20-director.js) and changes nothing else. */
const BN_PG = ['Home', 'Mind', 'Test', 'Levels', 'Settings'];
// [transition, from page (-1: loading), to page, name, short name for the patch bay]
const BN_CASES = [
  [START, -1, 0, 'Wake up', 'Wake'],
  [DIVE, 0, 1, 'Dive', 'Dive'],
  [DIVE, 3, 1, 'Dive', 'Dive'],
  // each chapter's own way into the Mind (the two above play the way of the level that is on)
  [diveAs(0), 3, 1, 'Dive: blue iris', 'Iris'],
  [diveAs(1), 3, 1, 'Dive: head hatch', 'Hatch'],
  [diveAs(2), 3, 1, 'Dive: ride a wire', 'Wire'],
  [diveAs(3), 3, 1, 'Dive: eye reel', 'Reel'],
  [DIVE_OUT, 1, 0, 'Dive out', 'Out'],
  [DIVE_OUT, 1, 3, 'Dive out', 'Out'],
  [BOOT, 1, 2, 'Boot', 'Boot'],
  [RISE, 2, 1, 'Rise', 'Rise'],
  [LEAP, 2, 3, 'Long jump', 'Jump'],
  [HOMEWARD, 2, 0, 'Clock out', 'Clock'],
  [ANAGRAM, 0, 3, 'Anagram', 'Letters'],
  [ANAGRAM, 3, 0, 'Anagram', 'Letters'],
  [DASH, 0, 2, 'Dash', 'Dash'],
  [DASH, 3, 2, 'Dash', 'Dash'],
  [SET_INS[0], 0, 4, 'Roller blind', 'Blind'],
  [SET_INS[1], 1, 4, 'Wires to bands', 'Wires'],
  [SET_INS[2], 2, 4, 'Down the gap', 'Gap'],
  [SET_INS[3], 3, 4, 'Flip board', 'Flip'],
  [SET_OUTS[0], 4, 0, 'Blind up', 'Blind'],
  [SET_OUTS[1], 4, 1, 'Bands to wires', 'Wires'],
  [SET_OUTS[2], 4, 2, 'Back up the gap', 'Gap'],
  [SET_OUTS[3], 4, 3, 'Flip back', 'Flip'],
  [WIPE, 0, 2, 'Fade (reduced motion)', 'Fade'],
].map(c => [...c, `${c[3]}: ${c[1] < 0 ? 'Loading' : BN_PG[c[1]]} → ${BN_PG[c[2]]}`]);
const bnRoute = c => `${c[1] < 0 ? 'Loading' : BN_PG[c[1]]} → ${BN_PG[c[2]]}`;
const BN_SPEEDS = [
  [1, '1×'],
  [0.5, '½×'],
  [0.25, '¼×'],
];
const BN = {
  i: 0, // the case picked
  si: 0, // the speed picked
  all: false, // playing every case in turn
  loop: false, // playing this case again and again
  settleAt: -1, // real time (ms) to set the picked case's first page, at the darkest moment of the dip
  at: -1, // real time (ms) to start the picked case, after its first page has shown for a moment
  atHold: false, // start it held on its first frame
  next: -1, // real time (ms) the next run of a loop or of play all starts
  fr: [], // frame times (ms) of this run
  wk: [], // work times (ms) of this run
  done: false, // the last run played to its end
  doneT: -1e9, // when (real ms)
  stats: '',
  pastN: -1,
  drag: false, // scrubbing
  open: false,
  bay: false, // the patch bay is showing
  side: 'r', // the edge the tab is on
  py: 0.5, // how far down its edge, as a share of the room there
  hover: false,
  ptrX: 0, // where the pointer is, for the eye
  touchT: -1e9, // the last time the bench was touched (on a touch screen it stays open a moment after)
  dipOff: 0, // when the ink dip fades back out
};
addEventListener('pointermove', e => (BN.ptrX = e.clientX), { passive: true });
const bnNow = () => performance.now();
const BN_COARSE = matchMedia('(pointer: coarse)');
const bnIcon = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const BN_PLAY = bnIcon('M4.2 2.4v11.2L13.4 8z'),
  BN_HOLD = bnIcon('M3.8 2.6h3v10.8h-3zm5.4 0h3v10.8h-3z'),
  BN_PREV = bnIcon('M10.2 2.6 4.8 8l5.4 5.4-1.5 1.5L1.8 8l6.9-6.9z'),
  BN_NEXT = bnIcon('M5.8 2.6 11.2 8l-5.8 5.4 1.5 1.5L14.2 8 7.3 1.1z'),
  BN_CARET = bnIcon('M3.5 6 8 10.5 12.5 6l-1.2-1.2L8 8.1 4.7 4.8z'),
  BN_RE = bnIcon('M8 2.4a5.6 5.6 0 1 1-5.4 7.1l2-.6A3.5 3.5 0 1 0 5.5 5l1.7 1.7H2.2V1.7l1.8 1.8A5.6 5.6 0 0 1 8 2.4z');
// the patch bay: every case in a grid, from (rows) and to (columns)
const bnBay = () => {
  const rows = [-1, 0, 1, 2, 3, 4],
    short = p => ({ Settings: 'Set', Levels: 'Lvls' })[p] || p,
    head = `<i></i>${BN_PG.map(p => `<b title="${p}">${short(p)}</b>`).join('')}`,
    body = rows
      .map(
        a =>
          `<b title="${a < 0 ? 'Loading' : BN_PG[a]}">${a < 0 ? 'Load' : short(BN_PG[a])}</b>` +
          BN_PG.map((_, b) => {
            const i = BN_CASES.findIndex(c => c[1] === a && c[2] === b);
            return i < 0
              ? '<i class="no"></i>'
              : `<button data-i="${i}" class="${BN_CASES[i][0] === WIPE ? 'rm' : ''}" title="${BN_CASES[i][5]}">${BN_CASES[i][4]}</button>`;
          }).join('')
      )
      .join('');
  return `<div class="bay" id="bnBay" role="listbox" aria-label="Every transition, by where it starts and ends"><div class="grid">${head}${body}</div></div>`;
};
document.body.insertAdjacentHTML(
  'beforeend',
  `<div id="bnDip"></div>
<div id="bnTab" role="button" tabindex="0" aria-label="Transition bench" aria-expanded="false" data-state="idle">
  <span class="eye"><i></i></span><span class="nm"><b>Bench</b><small>B to open</small></span><span class="sp"></span><span class="tm"></span><i class="pf"></i>
</div>
<div id="bench" role="dialog" aria-label="Transition bench">
  <div class="row r2"><button id="bnPlay" class="sq main" aria-label="Play"></button><div id="bnTrack" role="slider" aria-label="Scrub" tabindex="-1"><i class="fill"></i><i class="head"></i></div><span id="bnT" class="t"></span></div>
  <div class="more"><div class="in">
    <div class="row r1"><button id="bnPrev" class="sq" aria-label="Previous">${BN_PREV}</button><button id="bnPick" class="pick" aria-haspopup="listbox" aria-expanded="false"><b></b><small></small>${BN_CARET}</button><button id="bnNext" class="sq" aria-label="Next">${BN_NEXT}</button></div>
    ${bnBay()}
    <div class="row r3"><div class="seg" role="group" aria-label="Speed">${BN_SPEEDS.map((s, k) => `<button data-s="${k}">${s[1]}</button>`).join('')}</div><button id="bnRe" class="sq" aria-label="Replay">${BN_RE}</button><button id="bnLoop" class="tg" aria-pressed="false">Loop</button><button id="bnAll" class="tg">All</button></div>
    <p id="bnPerf" class="perf"></p>
  </div></div>
</div>`
);
const bnEl = $('#bench'),
  bnTab = $('#bnTab'),
  bnDipEl = $('#bnDip'),
  bnTrack = $('#bnTrack'),
  bnFill = $('#bnTrack .fill'),
  bnHead = $('#bnTrack .head'),
  bnPlayB = $('#bnPlay'),
  bnPerf = $('#bnPerf');
const bnDur = run => (run.st && run.st.dur) || run.tr.dur; // in the run's own time
const bnT = run => Math.min(bnDur(run), (clock - run.t0) / (run.tr.slow || 1));
const bnMine = () => !!TR && !!TR.extra.bench;
const bnPlaying = () => bnMine() && !TRH.paused;
function bnUI() {
  const c = BN_CASES[BN.i];
  $('#bnPick b').textContent = c[3];
  $('#bnPick small').textContent = bnRoute(c);
  $('#bnPick').setAttribute('aria-expanded', BN.bay);
  bnEl.classList.toggle('baying', BN.bay);
  bnEl.querySelectorAll('#bnBay button').forEach(b => b.classList.toggle('on', +b.dataset.i === BN.i));
  const all = $('#bnAll');
  all.classList.toggle('on', BN.all);
  all.setAttribute('aria-pressed', BN.all);
  const lp = $('#bnLoop');
  lp.classList.toggle('on', BN.loop);
  lp.setAttribute('aria-pressed', BN.loop);
  bnEl.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', +b.dataset.s === BN.si));
  const playing = bnPlaying() || (BN.at >= 0 && !BN.atHold);
  bnPlayB.innerHTML = playing ? BN_HOLD : BN_PLAY;
  bnPlayB.setAttribute('aria-label', playing ? 'Hold' : 'Play');
  bnTab.querySelector('.sp').textContent = BN.si ? BN_SPEEDS[BN.si][1] : '';
}
// the run's sound cues as marks on the track
function bnCues() {
  bnTrack.querySelectorAll('.cue').forEach(x => x.remove());
  BN.pastN = -1;
  if (!TR) return;
  const D = bnDur(TR),
    seen = new Set();
  for (const c of TR.cues) {
    const px = Math.round((c[0] / D) * 200);
    if (c[0] > D || seen.has(px)) continue;
    seen.add(px);
    const m = document.createElement('i');
    m.className = 'cue';
    m.style.left = (c[0] / D) * 100 + '%';
    m.dataset.t = c[0];
    bnTrack.insertBefore(m, bnHead);
  }
}
// a page at rest, as if you had just arrived on it
function bnSettle(page) {
  // a room or How to play open over the page would hide the run
  if (roomOn) closeRoom();
  if (how.on) {
    how.start = false;
    closeHow();
  }
  TR = null;
  TRH.paused = false;
  queued = null;
  busy = false;
  loaded = true;
  curN = 4 + page;
  if (page === 0 && HM.it < 0) homeIntroStart();
  if (pageOf(curN) === 2 && !testRun) newTestRun(false);
  chromeC = world(curN).chrome || '#FFFFFF';
  document.body.style.setProperty('--cc', chromeC);
  document.body.style.setProperty('--bg', dockBg(curN));
  document.body.classList.remove('bare');
  setNav(page);
  dockHTMLNow = '';
}
function bnSettleCase() {
  const c = BN_CASES[BN.i];
  if (c[1] >= 0) bnSettle(c[1]);
  else {
    TR = null;
    TRH.paused = false;
    curN = 3;
    loaded = false;
    busy = false;
  }
}
function bnGo() {
  const c = BN_CASES[BN.i];
  BN.at = -1;
  FIRST.on = false; // the bench plays page changes for their own sake: How to play does not come by itself
  if (c[1] < 0) {
    // the start again: from the dark page the game opens on
    TR = null;
    queued = null;
    curN = 3;
    loaded = false;
    busy = true;
    HM.it = -1;
    startTr(c[0], 3, 4, { bench: true });
  } else startTr(c[0], 4 + c[1], 4 + c[2], { org: [W / 2, H / 2], bench: true });
  if (BN.atHold) {
    BN.atHold = false;
    TRH.paused = true;
    TRH.tp = 0;
  }
  bnCues();
  bnUI();
}
// the screen dips to ink while the next case's first page is set, so a pick is never a hard cut
function bnDip() {
  bnDipEl.classList.add('on');
}
// play case i: dip, its first page at rest for a moment, then the run. now: straight away, no dip (scrubbing a case
// that isn't playing, and the tests). Picks in quick succession only play the last.
function bnPlay(i, now) {
  BN.i = (i + BN_CASES.length) % BN_CASES.length;
  BN.next = -1;
  BN.atHold = false;
  TRH.paused = false;
  BN.fr = [];
  BN.wk = [];
  BN.done = false;
  BN.stats = '';
  bnPerf.textContent = '';
  lastInput = clock;
  bnTab.classList.remove('swap');
  void bnTab.offsetWidth;
  bnTab.classList.add('swap');
  if (now) {
    BN.settleAt = -1;
    bnSettleCase();
    bnGo();
  } else {
    if (TR && bnMine()) TRH.paused = true; // what was playing waits under the dip
    bnDip();
    BN.settleAt = bnNow() + 110;
    BN.at = BN.settleAt + 450;
  }
  bnUI();
}
function bnSeek(t) {
  if (!TR) return;
  t = clamp(t, 0, bnDur(TR));
  // going back: the cues ahead of the new spot play again
  if (t < TRH.tp - 1e-6 || !TRH.paused) {
    const i = TR.cues.findIndex(c => c[0] > t + 0.02);
    TR.ci = i < 0 ? TR.cues.length : i;
  }
  TRH.paused = true;
  TRH.tp = t;
  bnUI();
}
function bnPause(on) {
  if (!TR || !bnMine()) {
    // nothing playing: waiting to start, it starts held (or not); otherwise play the picked case
    if (BN.at >= 0) BN.atHold = on === undefined ? !BN.atHold : on;
    else if (on !== true) bnPlay(BN.i);
    bnUI();
    return;
  }
  if (on === undefined) on = !TRH.paused;
  if (on) TRH.tp = bnT(TR);
  TRH.paused = on;
  BN.next = -1;
  bnUI();
}
function bnStep(n) {
  if (!TR || !bnMine()) {
    // after a run: pick it up again from its last frame (stepping back) or its first (stepping on)
    if (BN.at >= 0 || BN.settleAt >= 0) return;
    bnPlay(BN.i, true);
    bnSeek(n < 0 ? bnDur(TR) : 0);
  }
  if (!TRH.paused) bnPause(true);
  bnSeek(TRH.tp + n / 60 / (TR.tr.slow || 1));
}
function bnScrubAt(e) {
  const r = bnTrack.getBoundingClientRect(),
    u = clamp((e.clientX - r.left) / r.width, 0, 1);
  if (!TR || !bnMine()) bnPlay(BN.i, true);
  if (TR) bnSeek(u * bnDur(TR));
}
TRH.end = run => {
  TRH.paused = false;
  if (!run.extra.bench) return;
  const f = BN.fr.slice(2),
    wk = BN.wk.slice(2);
  BN.done = true;
  BN.doneT = bnNow();
  if (f.length > 3) {
    const av = a => a.reduce((x, y) => x + y, 0) / a.length,
      drops = f.filter(x => x > 25).length;
    BN.stats = `${Math.min(60, Math.round(1000 / av(f)))} fps · ${drops ? `<b>${drops} drop${drops > 1 ? 's' : ''}</b>` : '0 drops'}`;
    bnPerf.innerHTML = BN.stats;
    bnPerf.title = `frames ${av(f).toFixed(1)} ms on average, worst ${Math.max(...f).toFixed(0)} ms; making each one took ${av(wk).toFixed(1)} ms, worst ${Math.max(...wk).toFixed(0)} ms`;
  }
  if (BN.all) BN.next = bnNow() + 1100;
  else if (BN.loop) BN.next = bnNow() + 600;
  bnUI();
};
TRH.frame = (raw, work) => {
  if (bnMine() && !TRH.paused && raw > 0 && raw < 1000) {
    BN.fr.push(raw);
    BN.wk.push(work);
  }
};
// every frame, after it is drawn: start what is due, then the track, the time and the tab
TRH.tick = () => {
  const now = bnNow();
  if (BN.settleAt >= 0 && now >= BN.settleAt) {
    BN.settleAt = -1;
    bnSettleCase();
    bnCues();
    BN.dipOff = now + 60;
  }
  if (BN.dipOff && now >= BN.dipOff && BN.settleAt < 0) {
    BN.dipOff = 0;
    bnDipEl.classList.remove('on');
  }
  if (BN.at >= 0 && now >= BN.at && BN.settleAt < 0 && !busy) bnGo();
  if (BN.next >= 0 && now >= BN.next && !busy) {
    BN.next = -1;
    bnPlay(BN.all ? BN.i + 1 : BN.i);
  }
  const mine = bnMine(),
    D = mine ? bnDur(TR) : 0,
    t = mine ? (TRH.paused ? TRH.tp : bnT(TR)) : 0,
    u = mine ? (D ? t / D : 0) : BN.done ? 1 : 0,
    pc = (u * 100).toFixed(3) + '%';
  bnFill.style.width = pc;
  bnHead.style.left = pc;
  bnTab.style.setProperty('--u', u.toFixed(4));
  const F = Math.round(D * 60);
  $('#bnT').textContent = mine
    ? `${String(Math.round(t * 60)).padStart(String(F).length, ' ')} / ${F}`
    : BN.done
      ? 'done'
      : BN.at >= 0 || BN.settleAt >= 0
        ? 'ready'
        : '';
  // the tab: what is playing, and how the eye looks at it
  const state =
      BN.settleAt >= 0 || BN.at >= 0
        ? 'ready'
        : mine
          ? TRH.paused
            ? 'held'
            : 'play'
          : BN.done && now - BN.doneT < 1400
            ? 'done'
            : 'idle',
    narrow = innerWidth < 560,
    wide = (narrow ? state === 'done' : state !== 'idle') || BN.hover || BN.open || bnTab.classList.contains('drag');
  if (bnTab.dataset.state !== state) bnTab.dataset.state = state;
  bnTab.classList.toggle('wide', wide);
  const nm = state === 'idle' ? 'Bench' : BN.si ? BN_CASES[BN.i][4] : BN_CASES[BN.i][3],
    sub =
      state === 'idle'
        ? BN_COARSE.matches
          ? BN.open
            ? 'Tap to close'
            : 'Tap to open'
          : BN.open
            ? 'B or Esc to close'
            : 'B to open'
        : bnRoute(BN_CASES[BN.i]);
  if (bnTab.dataset.nm !== nm + sub) {
    bnTab.dataset.nm = nm + sub;
    bnTab.querySelector('.nm b').textContent = nm;
    bnTab.querySelector('.nm small').textContent = sub;
  }
  bnTab.querySelector('.tm').textContent = mine && !BN.open ? String(Math.round(t * 60)) : '';
  // with nothing to watch, the eye follows the pointer
  if (state === 'idle') {
    const r = bnTab.getBoundingClientRect();
    bnTab.style.setProperty('--lk', (clamp((BN.ptrX - r.left - 22) / 240, -1, 1) * 5).toFixed(2));
  }
  const marks = bnTrack.querySelectorAll('.cue');
  let n = 0;
  marks.forEach(m => {
    if (+m.dataset.t <= t + 1e-6 || !mine) n++;
  });
  if (n !== BN.pastN) {
    BN.pastN = n;
    marks.forEach((m, i) => m.classList.toggle('past', i < n));
  }
  const playing = bnPlaying() || (BN.at >= 0 && !BN.atHold);
  if ((bnPlayB.dataset.p === '1') !== playing) {
    bnPlayB.dataset.p = playing ? '1' : '0';
    bnUI();
  }
  // while a run plays the bench folds down to its track, unless you are using it
  const using = BN_COARSE.matches ? now - BN.touchT < 1500 : bnEl.matches(':hover, :focus-within');
  bnEl.classList.toggle('fold', bnPlaying() && !BN.bay && !using && !BN.drag);
};

/* ---- where the tab sits: up or down either edge, never in the corners where the game keeps its buttons ---- */
const BN_TAB = 44;
function bnBand() {
  const top = Math.max(96, innerHeight * 0.16),
    bot = innerHeight - Math.max(118, innerHeight * 0.22);
  return bot - top > BN_TAB ? [top, bot - BN_TAB] : [(innerHeight - BN_TAB) / 2, (innerHeight - BN_TAB) / 2];
}
function bnPlace() {
  const [a, b] = bnBand(),
    y = Math.round(lerp(a, b, BN.py));
  bnTab.classList.toggle('l', BN.side === 'l');
  bnTab.style.top = y + 'px';
  // the bench opens beside the tab's edge, toward the side of it with more room, never down over the dock, and never
  // taller than that room (what doesn't fit scrolls inside it). On a narrow screen it is a sheet along the bottom
  const narrow = innerWidth < 560;
  bnEl.classList.toggle('sheet', narrow);
  bnEl.classList.toggle('l', BN.side === 'l');
  if (narrow) {
    bnEl.style.top = bnEl.style.bottom = '';
    bnEl.style.maxHeight = innerHeight - 16 + 'px';
    bnEl.classList.remove('up');
    return;
  }
  const dock = parseFloat(getComputedStyle(document.body).getPropertyValue('--dock')) || 0,
    below = innerHeight - dock - 8 - (y + BN_TAB + 10),
    above = y - 18,
    want = BN.bay ? 420 : 190, // about how tall it is, with the patch bay open or not
    down = below >= want || below >= above;
  bnEl.classList.toggle('up', !down);
  if (down) {
    bnEl.style.top = y + BN_TAB + 10 + 'px';
    bnEl.style.bottom = '';
  } else {
    bnEl.style.bottom = innerHeight - y + 10 + 'px';
    bnEl.style.top = '';
  }
  bnEl.style.maxHeight = Math.max(120, down ? below : above) + 'px';
}
function bnOpen(on) {
  BN.open = on === undefined ? !BN.open : on;
  if (!BN.open) BN.bay = false;
  bnEl.classList.toggle('open', BN.open);
  bnTab.classList.toggle('open', BN.open);
  bnTab.setAttribute('aria-expanded', BN.open);
  bnPlace();
  bnUI();
  bnSave();
}
function bnSave() {
  try {
    localStorage.setItem('rewire-bench', JSON.stringify({ open: BN.open, side: BN.side, y: BN.py }));
  } catch (e) {}
}
// drag the tab up and down either side; let go and it snaps to the nearer edge. A press that doesn't move opens it
{
  let d = null;
  bnTab.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    bnTab.setPointerCapture(e.pointerId);
    d = { x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: bnNow(), tilt: 0, moved: false };
  });
  bnTab.addEventListener('pointermove', e => {
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return;
    if (!d.moved && BN.open) bnEl.classList.add('hide'); // the bench steps aside while you move the tab
    d.moved = true;
    bnTab.classList.add('drag');
    // it leans with how fast it is going
    const now = bnNow(),
      vx = (e.clientX - d.lx) / Math.max(8, now - d.lt);
    d.tilt = lerp(d.tilt, clamp(vx * 6, -6, 6), 0.35);
    d.lx = e.clientX;
    d.lt = now;
    bnTab.style.transition = 'none';
    bnTab.style.transform = `translate(${e.clientX - d.x0}px, ${e.clientY - d.y0}px) rotate(${d.tilt}deg)`;
  });
  const up = e => {
    if (!d) return;
    const dd = d;
    d = null;
    if (!dd.moved) {
      bnOpen();
      return;
    }
    // FLIP: from where it was let go to its place on the edge, with a springy settle
    const r0 = bnTab.getBoundingClientRect(),
      [a, b] = bnBand(),
      cy = (e ? e.clientY : r0.top + r0.height / 2) - BN_TAB / 2;
    BN.side = (e ? e.clientX : r0.left) < innerWidth / 2 ? 'l' : 'r';
    BN.py = b > a ? clamp((cy - a) / (b - a), 0, 1) : 0.5;
    bnTab.classList.remove('drag');
    bnTab.style.transform = '';
    bnPlace();
    const r1 = bnTab.getBoundingClientRect();
    bnTab.style.transform = `translate(${r0.left - r1.left}px, ${r0.top - r1.top}px) rotate(${dd.tilt}deg)`;
    void bnTab.offsetWidth;
    bnTab.style.transition = '';
    bnTab.classList.add('snap');
    bnTab.style.transform = '';
    setTimeout(() => bnTab.classList.remove('snap'), 420);
    // and opens again beside it, where it is now
    if (bnEl.classList.contains('hide')) {
      bnEl.classList.remove('hide', 'open');
      void bnEl.offsetWidth;
      bnEl.classList.add('open');
    }
    bnSave();
  };
  bnTab.addEventListener('pointerup', up);
  bnTab.addEventListener('pointercancel', () => up(null));
  bnTab.addEventListener('pointerenter', () => (BN.hover = true));
  bnTab.addEventListener('pointerleave', () => (BN.hover = false));
  bnTab.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      bnOpen();
    }
  });
  addEventListener('resize', bnPlace);
  // a press anywhere else closes it (and still reaches the game)
  addEventListener(
    'pointerdown',
    e => {
      if (BN.open && !e.target.closest('#bench, #bnTab')) bnOpen(false);
    },
    true
  );
}
const bnBtn = (sel, fn) =>
  bnEl.querySelectorAll(sel).forEach(el =>
    el.addEventListener('click', e => {
      fn(e.currentTarget);
      if (e.detail) e.currentTarget.blur();
    })
  );
const bnPick = i => {
  BN.all = false;
  bnPlay(i);
};
bnBtn('#bnPrev', () => bnPick(BN.i - 1));
bnBtn('#bnNext', () => bnPick(BN.i + 1));
bnBtn('#bnRe', () => bnPlay(BN.i));
bnBtn('#bnPlay', () => bnPause());
bnBtn('#bnPick', () => {
  BN.bay = !BN.bay;
  bnUI();
  bnPlace(); // the patch bay may need it to open the other way
});
bnBtn('#bnBay button', b => {
  BN.bay = false;
  bnPick(+b.dataset.i);
});
bnBtn('.seg button', b => {
  BN.si = +b.dataset.s;
  TRH.speed = BN_SPEEDS[BN.si][0];
  bnUI();
});
bnBtn('#bnLoop', () => {
  BN.loop = !BN.loop;
  if (BN.loop) BN.all = false;
  bnUI();
});
bnBtn('#bnAll', () => {
  BN.all = !BN.all;
  if (BN.all) {
    BN.loop = false;
    bnPlay(BN.i);
  } else {
    BN.next = -1;
    bnUI();
  }
});
bnEl.addEventListener('pointerdown', () => (BN.touchT = bnNow()), true);
bnTrack.addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  bnTrack.setPointerCapture(e.pointerId);
  BN.drag = true;
  bnTrack.classList.add('drag');
  bnScrubAt(e);
});
bnTrack.addEventListener('pointermove', e => {
  if (BN.drag) bnScrubAt(e);
});
for (const ev of ['pointerup', 'pointercancel'])
  bnTrack.addEventListener(ev, () => {
    BN.drag = false;
    bnTrack.classList.remove('drag');
  });
addEventListener(
  'keydown',
  e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(),
      n = e.shiftKey ? 10 : 1;
    const act = {
      '[': () => bnPick(BN.i - 1),
      ']': () => bnPick(BN.i + 1),
      ',': () => bnStep(-n),
      '<': () => bnStep(-n),
      '.': () => bnStep(n),
      '>': () => bnStep(n),
      k: () => bnPause(),
      // with the bench open, space is always the bench's: it never falls through to the game
      ' ': BN.open || bnMine() || BN.at >= 0 ? () => bnPause() : null,
      r: () => bnPlay(BN.i),
      o: () => $('#bnLoop').click(),
      a: () => $('#bnAll').click(),
      v: () => {
        BN.si = (BN.si + 1) % BN_SPEEDS.length;
        TRH.speed = BN_SPEEDS[BN.si][0];
        bnUI();
      },
      b: () => bnOpen(),
      escape: BN.open ? () => (BN.bay ? ((BN.bay = false), bnUI()) : bnOpen(false)) : null,
    }[k];
    if (act) {
      e.preventDefault();
      e.stopImmediatePropagation();
      act();
    }
  },
  true
);
try {
  const v = JSON.parse(localStorage.getItem('rewire-bench') || '{}');
  if (v.side === 'l' || v.side === 'r') BN.side = v.side;
  if (typeof v.y === 'number') BN.py = clamp(v.y, 0, 1);
  if (v.open) bnOpen(true);
} catch (e) {}
bnPlace();
bnUI();
window.bench = {
  play: (i, now) => bnPlay(i, now),
  seek: t => bnSeek(t),
  pause: on => bnPause(on),
  open: on => bnOpen(on),
  step: n => bnStep(n),
  get cases() {
    return BN_CASES.map(c => c[5]);
  },
  get state() {
    return {
      i: BN.i,
      paused: TRH.paused,
      tp: TRH.tp,
      loop: BN.loop,
      all: BN.all,
      perf: bnPerf.textContent,
      open: BN.open,
      bay: BN.bay,
      side: BN.side,
    };
  },
};
