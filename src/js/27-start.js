'use strict';

/* ============================================================ start
   Waits for the font (so text is measured right), draws every page once to warm up, then starts the loop
   and plays the opening transition onto the title screen. On a first visit How to play then opens by itself. */

/* ---- a first visit: How to play plays by itself ----
   Armed by the opening, and by Start over (11-page-settings.js). It waits for the page change onto the title to end,
   lets the title be seen for a moment with the robot off and running, then opens How to play over it, the same way the
   title's own How to play key does. It never comes over the opening or a page change, and it gives way if you get
   there first: Start, a plug, a room or another page (Start still opens it). Once it has been played to the end, or
   level 1 is fixed, it is seen (game.seenTut, saved), so it never comes back by itself. */
const FIRST = { on: false, t: -1 }, // armed, and when the title landed
  FIRST_WAIT = 0.9; // how long the title shows before How to play comes
// arms it, unless How to play has been seen already
function firstVisit() {
  FIRST.on = !game.seenTut;
  FIRST.t = -1;
}
// Start pressed while the game was still opening: pressed for real once the title has landed
let startSoon = false;
// where Start sits on the title, in CSS pixels (the opening may not have put its button up yet)
function onStartSpot() {
  const h = hits.find(q => q[0] === 'start');
  if (!h) return false;
  const w = wpt();
  return w.x >= h[1] && w.x <= h[1] + h[3] && w.y >= h[2] && w.y <= h[2] + h[4];
}
// once a frame (25-loop.js)
function firstTick() {
  if (startSoon && loaded && !TR && !busy) {
    startSoon = false;
    FIRST.on = false;
    homeStart();
    return;
  }
  if (!FIRST.on || !loaded || TR) return;
  if (game.seenTut || how.on || roomOn || rmBusy() || pageOf(curN) !== 0 || HM.stop >= 0 || HM.drag || HM.sel >= 0) {
    FIRST.on = false;
    return;
  }
  if (FIRST.t < 0) FIRST.t = clock;
  if (clock - FIRST.t < FIRST_WAIT) return;
  FIRST.on = false;
  showHow(false);
}

Promise.all([document.fonts.load('900 100px "Archivo"'), document.fonts.load('700 20px "Archivo"')])
  .catch(() => {})
  .then(() => {
    resize();
    for (let n = 4; n < 9; n++) renderTo(bufA, n, {}); // draw every page once so the first real frames don't pay for fonts and paths
    last = performance.now();
    requestAnimationFrame(loop);
    document.body.classList.remove('bare');
    startTr(START, 3, 4);
    firstVisit();
  });
