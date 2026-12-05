'use strict';

/* ============================================================ rooms
   Three screens that open over the game:
     Lab       build your own course, wire the robot any way you like, watch it run, share it as a code
     Progress  what you have fixed, how many tests each fix took, and badges
     Learn     the ideas behind the game, how they show up in real robots and code, and the controls
   and two that open by themselves:
     Chapter   when you reach chapter 2, 3 or 4: what is new, shown on a live course
     Ending    when you fix the last level: the robot's victory lap, your totals, and the credits
   They are plain HTML (not drawn on the canvas), so screen readers, tabbing and text selection all work.
   Only the Lab's stage is a canvas, and it is drawn with the same robot and course code as the Test page.
   Each one comes in and goes out with a move of its own, made from the page under it (24-room-moves.js). */
// the room element, and each room's colours (a chapter's come from the chapter)
const roomEl = $('#room');
const CH_BG = [SP.blue, SP.red, SP.yellow, SP.orange],
  CH_FG = [SP.white, SP.white, SP.ink, SP.ink];
const ROOM_BG = {
  lab: SP.yellow,
  progress: SP.ink,
  learn: SP.light,
  chapter: () => CH_BG[chapterOf(game.cur)],
  ending: SP.blue,
};
const ROOM_FG = {
  lab: SP.ink,
  progress: SP.light,
  learn: SP.ink,
  chapter: () => CH_FG[chapterOf(game.cur)],
  ending: SP.white,
};
const roomCol = (T, name) => (typeof T[name] === 'function' ? T[name]() : T[name]);
// roomOn: the room that is open (null for none), roomT: when it opened
let roomOn = null,
  roomT = -9,
  roomFrom = null, // what had the keyboard when the room opened: it gets it back when the room closes
  roomStage = null; // the run shown on a room's own stage (chapter and ending)

// Each room comes in and goes out with a move of its own, made from the page under it (24-room-moves.js).
// A room asked for while another is still on its way out opens once that one has gone
function openRoom(name) {
  if (!loaded || busy || roomOn || !ROOM_BG[name] || how.on) return false;
  if (rmBusy()) {
    if (rmv.dir < 0 && !rmNext) rmNext = () => openRoom(name);
    return false;
  }
  roomOn = name;
  roomT = clock;
  roomFrom = document.activeElement;
  roomEl.style.setProperty('--rbg', roomCol(ROOM_BG, name));
  roomEl.style.setProperty('--rfg', roomCol(ROOM_FG, name));
  // the plinth under a main key: the game's blue, or ink in a blue room
  roomEl.style.setProperty('--kb', roomCol(ROOM_BG, name) === SP.blue ? SP.ink : SP.blue);
  roomStage = ROOM_STAGE[name] ? ROOM_STAGE[name]() : null;
  roomEl.setAttribute('aria-label', cap(name));
  roomEl.innerHTML = `<button class="rx" data-room="close" aria-keyshortcuts="Escape">Close</button>
    <div class="rin">${ROOM_BUILD[name]()}</div>`;
  roomEl.hidden = false;
  roomEl.inert = false;
  roomEl.scrollTop = 0;
  document.body.classList.add('inroom');
  rmPlay(roomEl, name, 1);
  // its numbers roll in on reels once its rows are in
  const land = rmv ? rmv.s.land || 0 : 0;
  roomEl
    .querySelectorAll('[data-count]')
    .forEach((el, i) => reels(el, +el.dataset.count, { at: clock + land + 0.15 + i * 0.1 }));
  if (name === 'lab') labMount();
  setTimeout(() => {
    const b = roomOn === name && roomEl.querySelector('.rx');
    if (b) b.focus({ preventScroll: true });
  }, 80);
  return true;
}

// closes the open room: its own way out plays, then it empties. The keyboard goes back where it was
function closeRoom() {
  if (!roomOn) return;
  const name = roomOn;
  roomOn = null;
  document.body.classList.remove('inroom');
  // nothing on it can be clicked or tabbed to on its way out, and the keyboard goes back where it was
  roomEl.inert = true;
  if (roomFrom && roomFrom.isConnected && roomFrom !== document.body && !roomEl.contains(roomFrom))
    roomFrom.focus({ preventScroll: true });
  else if (roomEl.contains(document.activeElement)) document.activeElement.blur();
  const done = () => {
    roomEl.hidden = true;
    roomEl.classList.remove('on');
    roomEl.innerHTML = '';
    roomEl.inert = false;
    roomStage = null;
  };
  if (!rmBack(done)) rmPlay(roomEl, name, -1, done);
}

// one star row, as in the dock
const starRow = n => starsHTML(n);
// a small circle badge with a picture inside
const badgeSvg = (col, inner) =>
  `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="${col}"/>${inner}</svg>`;

/* ---------------------------------------------------------------- progress */
// the totals Progress and the Ending show: levels fixed, stars, tests, levels fixed in one test
function progressStats() {
  const done = LEVELS.map((_, i) => !!game.done[i]);
  const stars = game.stars.reduce((a, b) => a + (b || 0), 0);
  const oneShot = LEVELS.filter((_, i) => done[i] && (game.tests[i] || 0) <= 1).length;
  return { done, nDone: done.filter(Boolean).length, stars, tests: game.testsAll || 0, oneShot };
}

function buildProgress() {
  const S = progressStats();
  const stat = (n, label) => `<div class="stat"><b data-count="${n}">0</b><span>${label}</span></div>`;
  const chapters = CHAPTERS.map((ch, c) => {
    const to = c + 1 < CHAPTERS.length ? CHAPTERS[c + 1].from : NLV,
      tiles = [];
    for (let i = ch.from; i < to; i++) {
      const cls = S.done[i] ? 'done' : i === game.cur ? 'cur' : unlocked(i) ? '' : 'lock';
      // a fixed level shows its stars and how many tests it took; the rest just their number
      const info = S.done[i]
        ? `${starRow(game.stars[i] || 1)}<small>${game.tests[i] || 1} ${(game.tests[i] || 1) === 1 ? 'test' : 'tests'}</small>`
        : '';
      tiles.push(`<div class="tile ${cls}" style="--i:${i}"><b>${i + 1}</b>${info}</div>`);
    }
    return `<div class="chap"><div><h4>${ch.name}</h4><p>${ch.lesson}</p></div><div class="tiles">${tiles.join('')}</div></div>`;
  }).join('');
  const B = [
    [
      'First fix',
      'Fix level 1.',
      S.done[0],
      // a check, like a clean run's mark
      badgeSvg(
        SP.blue,
        `<path d="${markD(true, 24, 24, 13)}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
      ),
    ],
    [
      'One shot',
      'Fix a level with one test.',
      S.oneShot > 0,
      badgeSvg(
        SP.yellow,
        '<circle cx="24" cy="24" r="10" fill="none" stroke="#151515" stroke-width="4"/><circle cx="24" cy="24" r="3.5" fill="#151515"/>'
      ),
    ],
    [
      'Debugger',
      'Fix a level after a crash.',
      LEVELS.some((_, i) => S.done[i] && (game.tests[i] || 0) >= 2),
      badgeSvg(
        SP.red,
        '<circle cx="21" cy="21" r="8" fill="none" stroke="#fff" stroke-width="4"/><path d="M27 27l8 8" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'
      ),
    ],
    [
      'Trainer',
      'Let the robot learn a level.',
      !!game.trained,
      badgeSvg(
        SP.orange,
        '<path d="M14 30c4-10 16-10 20 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="19" r="4" fill="#fff"/>'
      ),
    ],
    [
      'Combo',
      'Fix a level with a combo you wrote.',
      LEVELS.some((Lv, i) => Lv.combo && S.done[i]),
      badgeSvg(
        SP.blue,
        '<path d="M14 15l8 9-8 9M26 15l8 9-8 9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'
      ),
    ],
    [
      'Tinkerer',
      'Build a course in the Lab.',
      (game.labRuns || 0) > 0,
      badgeSvg(
        '#2FBF71',
        '<path d="M12 33h24M17 33l7-16 7 16" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>'
      ),
    ],
    [
      'All stars',
      'Get three stars on every level.',
      S.stars >= NLV * 3,
      badgeSvg(
        '#ECECE8',
        '<path d="M24 11l3.8 8 8.7 1.1-6.4 6 1.6 8.6L24 30.5l-7.7 4.2 1.6-8.6-6.4-6 8.7-1.1z" fill="#151515"/>'
      ),
    ],
  ]
    .map(
      ([t, d, ok, svg], i) =>
        `<div class="badge ${ok ? '' : 'no'}" style="--i:${i}">${svg}<div><b>${t}</b><small>${d}</small></div></div>`
    )
    .join('');
  return `<header><h2>Progress</h2></header>
    <div class="stats">${stat(S.nDone, `of ${NLV} levels fixed`)}${stat(S.stars, `of ${NLV * 3} stars`)}${stat(S.tests, 'tests run')}${stat(S.oneShot, 'fixed in one test')}</div>
    <section>${chapters}</section>
    <section><h3>Badges</h3><div class="badges">${B}</div></section>
    ${S.nDone === NLV ? '<p><button class="pill pri" data-goto="ending">See the ending again</button></p>' : ''}`;
}

/* ---------------------------------------------------------------- learn */
// little pictures in the game's own style: flat shapes on white
const pic = inner =>
  `<svg viewBox="0 0 320 150" aria-hidden="true"><rect width="320" height="150" fill="#fff"/>${inner}</svg>`;
// the robot as SVG, s big, standing with its feet on (x, yb): the same rounded square, eye, antenna and legs as
// drawBot. pupil: extra attributes for the pupil (a class that moves it)
function botSvg(x, yb, s, pupil) {
  const cy = yb - s * BOT_LEG - s / 2,
    y0 = cy - s / 2,
    y1 = cy + s / 2,
    lw = f2(s * 0.1),
    tip = [x, y0 - s * 0.3],
    legs = [-0.2, 0.2]
      .map(f => {
        const hx = x + f * s,
          ax = hx - s * 0.02,
          ay = yb - s * 0.05;
        return `<path d="M${f2(hx)} ${f2(y1 - s * 0.06)}Q${f2(hx - s * 0.1)} ${f2((y1 + ay) / 2)} ${f2(ax)} ${f2(ay)}M${f2(ax - s * 0.03)} ${f2(ay)}H${f2(ax + s * 0.15)}" fill="none" stroke="#151515" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round"/>`;
      })
      .join(''),
    ex = x + s * 0.04,
    ey = cy - s * 0.06;
  return `${legs}<path d="M${f2(x)} ${f2(y0 + s * 0.06)}Q${f2(x)} ${f2(y0 - s * 0.135)} ${f2(tip[0])} ${f2(tip[1])}" fill="none" stroke="#151515" stroke-width="${lw}" stroke-linecap="round"/><circle cx="${f2(tip[0])}" cy="${f2(tip[1])}" r="${f2(s * 0.085)}" fill="#151515"/><rect x="${f2(x - s / 2)}" y="${f2(y0)}" width="${f2(s)}" height="${f2(s)}" rx="${f2(s * 0.2)}" fill="#151515"/><circle cx="${f2(ex)}" cy="${f2(ey)}" r="${f2(s * 0.23)}" fill="#fff"/><circle ${pupil || ''} cx="${f2(ex + s * 0.03)}" cy="${f2(ey)}" r="${f2(s * 0.115)}" fill="#151515"/>`;
}
const PICS = {
  // the robot's eye glances at the spike, which is lit in the spike sensor's blue: it has noticed it
  sensor: pic(`${botSvg(86, 132, 64, 'class="a-look"')}
    <path d="M196 132l26-56 26 56z" fill="#3555F5"/>`),
  // the robot hops along the arc it is showing, drawn like the hop's own picture
  move: pic(`<path d="M62 128h196" stroke="#151515" stroke-width="6"/>
    <path d="M140 108c20-62 70-62 92-8" fill="none" stroke="#FF6A2C" stroke-width="7" stroke-linecap="round"/><path d="M226 88l10 16 12-14" fill="none" stroke="#FF6A2C" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="a-hop">${botSvg(86, 125, 50)}</g>`),
  // the plug slides in and clicks into its pin
  wire: pic(`<rect x="26" y="52" width="102" height="44" rx="22" fill="#151515"/><circle cx="50" cy="74" r="8" fill="#3555F5"/><text x="66" y="80" font-size="17" font-weight="800" fill="#fff" font-family="Archivo, sans-serif">Spike</text>
    <rect x="206" y="52" width="84" height="44" rx="14" fill="#fff" stroke="#151515" stroke-width="4"/><text x="226" y="80" font-size="17" font-weight="800" fill="#151515" font-family="Archivo, sans-serif">Hop</text>
    <g class="a-plug"><path d="M136 74h52" stroke="#3555F5" stroke-width="10" stroke-linecap="round"/><rect x="184" y="66" width="18" height="16" rx="5" fill="#3555F5"/></g>`),
  // the robot runs up to the spike and over it, then the clean run's mark comes up
  test: pic(`<path d="M30 120h150" stroke="#151515" stroke-width="6"/><path d="M128 120l14-28 14 28z" fill="#151515"/>
    <g class="a-run">${botSvg(58, 117, 34)}</g>
    <g class="a-pop">${markShapes(true, 236, 70, 44)}</g>`),
  // the robot runs into the spike and tips over, then the crash's mark comes up
  bug: pic(`<path d="M30 120h150" stroke="#151515" stroke-width="6"/><path d="M128 120l14-28 14 28z" fill="#151515"/>
    <g class="a-trip">${botSvg(58, 117, 34)}</g>
    <g class="a-pop">${markShapes(false, 236, 70, 44)}</g>`),
  // the magnifier sweeps along the wires until it finds the red one
  debug:
    pic(`<path d="M40 50c60 0 60 50 120 50s60-50 120-50" fill="none" stroke="#FFD23C" stroke-width="10" stroke-linecap="round"/><path d="M40 100c60 0 60-50 120-50" fill="none" stroke="#FF3B2F" stroke-width="10" stroke-linecap="round"/>
    <g class="a-scan"><circle cx="164" cy="76" r="30" fill="none" stroke="#151515" stroke-width="8"/><path d="M186 98l24 24" stroke="#151515" stroke-width="10" stroke-linecap="round"/></g>`),
  // one name over two steps, and the steps run one after the other
  fn: pic(`<text x="40" y="44" font-size="17" font-weight="800" fill="#151515" font-family="Archivo, sans-serif">function combo()</text>
    <rect x="40" y="62" width="104" height="48" rx="14" fill="#151515"/><text x="66" y="93" font-size="18" font-weight="800" fill="#fff" font-family="Archivo, sans-serif">duck</text>
    <path d="M154 86h20M168 79l7 7-7 7" fill="none" stroke="#FF6A2C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="186" y="62" width="104" height="48" rx="14" fill="#151515"/><text x="218" y="93" font-size="18" font-weight="800" fill="#fff" font-family="Archivo, sans-serif">hop</text>`),
};

function buildLearn() {
  let n = 0;
  const card = (k, t, p) => `<article class="card" style="--i:${n++}">${PICS[k]}<h4>${t}</h4><p>${p}</p></article>`;
  const key = (k, d) => `<div><span>${d}</span><kbd>${k}</kbd></div>`;
  return `<header><h2>Learn</h2><p class="sub">Real robots and programs work like this one. Wrong rule, wrong move, every time.</p></header>
    <div class="cards">
      ${card('sensor', 'Inputs', 'An input is something the robot notices, like a spike coming up. Its four sensors are its inputs.')}
      ${card('move', 'Outputs', 'An output is something it does, like a hop or a duck. It won’t do one till something tells it to.')}
      ${card('wire', 'Rules', 'A rule joins an input to an output. Spike into Hop is a rule, and so is every other wire.')}
      ${card('test', 'Testing', 'Bad rules don’t look bad. You find them by running the robot and watching, which is all a test is.')}
      ${card('bug', 'Bugs', 'A bug is a rule that’s wrong. The robot isn’t broken, it’s doing what you told it.')}
      ${card('debug', 'Debugging', 'Find the rule that failed and fix just that one. Then test again, since one fix can break something else.')}
      ${card('fn', 'Functions', 'A function is a few steps saved under one name. Call it and they run in order, so order matters. Combo is one.')}
    </div>
    <section><h3>Controls</h3><div class="keys">
      ${key('Drag', 'Move a plug to a pin')}${key('Tap, tap', 'Pick a plug, then a pin')}
      ${key('1 – 4, then 1 – 5', 'Pick a wire, then its pin (5 is Combo)')}${key('0', 'Unplug the picked wire')}
      ${key('Q, W', 'Roll the combo’s first or second move')}
      ${key('Enter, Space', 'Start, run the test, next level')}${key('← or Backspace', 'Go back')}
      ${key('H', 'Home')}${key('S or Esc', 'Settings')}
      ${key('L', 'Lab')}${key('P', 'Progress')}
      ${key('G', 'Learn')}
    </div></section>
    <section><h3>Where this shows up</h3><p class="sub">Traffic lights, spam filters and game characters all run on rules like these. People fix them the way you fixed this robot, one rule at a time.</p></section>`;
}

/* ---------------------------------------------------------------- lab */
// The Lab keeps its own course and wiring. Its runs use a stand-in test run (labRun) so the real Test page is untouched.
// A slot can hold a pair (a thing with another right behind it), and any sensor can call the combo.
const LAB_LETTER = { spike: 'S', bar: 'B', gap: 'G', bug: 'U' },
  MOVE_LETTER = ['H', 'D', 'L', 'Z', 'C'];
// what can sit behind each thing in a pair
const behindOf = t => PAIRS.filter(p => partsOf(p)[0] === t).map(p => partsOf(p)[1]);
const labEntryOk = e => SENS.includes(e) || PAIRS.includes(e);
// the Lab's setup: its course, wiring and combo, the run's start (t0), and the note under the stage
// the Lab's setup the first time you open it, and again after Start over (labReset)
const LAB_NEW = () => ({ course: ['spike', 'bar', 'gap'], wire: [0, 1, 2, 3], combo: [1, 0] });
const lab = {
  ...LAB_NEW(),
  t0: 0,
  note: '',
  noteT: -9,
  verdict: '',
};
{
  const sv = game.labSaved;
  if (
    sv &&
    Array.isArray(sv.course) &&
    sv.course.length === 3 &&
    sv.course.every(e => typeof e === 'string' && labEntryOk(e)) &&
    Array.isArray(sv.wire) &&
    sv.wire.length === 4 &&
    sv.wire.every(v => Number.isInteger(v) && v >= -1 && v <= COMBO)
  ) {
    lab.course = sv.course.slice();
    lab.wire = sv.wire.slice();
    if (validCombo(sv.combo)) lab.combo = sv.combo.slice();
  }
}
let labRun = null;
// Start over (11-page-settings.js): the Lab goes back to how it first was
function labReset() {
  Object.assign(lab, LAB_NEW(), { note: '', noteT: -9, verdict: '' });
  labRun = null;
}

// the share code: the course, a dash, the four wires, and (when a wire calls it) a dash and the combo's two moves.
// A pair is two letters joined by +. Old codes, like SBG-HDLZ, read the same as ever
const labUsesCombo = () => lab.wire.includes(COMBO);
const labCode = () =>
  lab.course
    .map(e =>
      partsOf(e)
        .map(t => LAB_LETTER[t])
        .join('+')
    )
    .join('') +
  '-' +
  lab.wire.map(w => (w < 0 ? 'X' : MOVE_LETTER[w])).join('') +
  (labUsesCombo() ? '-' + lab.combo.map(m => MOVE_LETTER[m]).join('') : '');
function labParse(code) {
  const m = /^((?:[SBGU](?:\+[SBGU])?){3})-?([HDLZXC]{4})(?:-?([HDLZ]{2}))?$/.exec(
    code.trim().toUpperCase().replace(/\s/g, '')
  );
  if (!m) return null;
  const byLetter = Object.fromEntries(Object.entries(LAB_LETTER).map(([k, v]) => [v, k])),
    course = m[1].match(/[SBGU](?:\+[SBGU])?/g).map(e =>
      e
        .split('+')
        .map(c => byLetter[c])
        .join('+')
    );
  if (!course.every(labEntryOk)) return null;
  return {
    course,
    wire: [...m[2]].map(c => (c === 'X' ? -1 : MOVE_LETTER.indexOf(c))),
    combo: m[3] ? [...m[3]].map(c => MOVE_LETTER.indexOf(c)) : null,
  };
}

function buildLab() {
  return `<header><h2>Lab</h2><p class="sub">Build a course and wire the robot to get through it.</p></header>
    <div class="lab">
      <div class="stagebox"><canvas class="stage" aria-label="The robot running your course"></canvas><div class="res" aria-live="polite"><i></i><span>Running</span></div></div>
      <div class="ctl">
        <h3 class="first">Course</h3><div class="slots">${[0, 1, 2]
          .map(
            k =>
              `<div class="slotc"><button class="slot" data-slot="${k}"></button><button class="behind" data-behind="${k}"></button></div>`
          )
          .join('')}</div>
        <h3>Wiring</h3><div class="wires">${SENS.map(
          (s, i) => `<div class="wrow" data-row="${i}"><span><i style="background:${CABC[i]}"></i>${SENS_N[i]}</span>
          ${['None', ...MOVE_N, 'Combo'].map((m, j) => `<button data-w="${i},${j - 1}">${m}</button>`).join('')}</div>`
        ).join('')}</div>
        <div class="combo"><span>Combo</span>${[0, 1]
          .map(k => `<button class="reel" data-step="${k}" aria-label="Combo move ${k + 1}"><b></b></button>`)
          .join('<i aria-hidden="true">then</i>')}</div>
        <div class="labrow"><button class="pill" data-lab="rand">Random course</button><button class="pill" data-lab="fix">Show a fix</button><button class="pill" data-lab="break">Break it</button></div>
        <h3>As code</h3><pre class="codev" aria-label="The wiring, written as code"></pre>
        <div class="share"><code class="code"></code><button class="pill pri" data-lab="copy">Copy</button><input class="load" maxlength="18" placeholder="Code" aria-label="Paste a code"><button class="pill" data-lab="load">Load</button></div>
        <div class="note" aria-live="polite"></div>
      </div>
    </div>`;
}

// show the course, the wiring and the code as they are now
function labPaint() {
  const sensed = sensedOf(lab.course);
  roomEl.querySelectorAll('.slot').forEach((b, k) => {
    const [t, u] = partsOf(lab.course[k]);
    b.innerHTML = `<span class="ics">${ICON[t]}${u ? ICON[u] : ''}</span><span>${cap(t)}${u ? ', ' + u : ''}</span>`;
    b.setAttribute('aria-label', `Obstacle ${k + 1}: ${u ? `${t} with a ${u} right behind it` : t}. Tap to change.`);
  });
  roomEl.querySelectorAll('.behind').forEach((b, k) => {
    const [t, u] = partsOf(lab.course[k]);
    b.textContent = u ? `${cap(u)} behind it` : 'Add one behind';
    b.classList.toggle('on', !!u);
    b.setAttribute(
      'aria-label',
      u ? `A ${u} right behind the ${t}. Tap to change.` : `Put something right behind the ${t}`
    );
  });
  roomEl.querySelectorAll('.wrow').forEach(row => {
    const i = +row.dataset.row;
    row.classList.toggle('off', !sensed.includes(SENS[i]));
    row.querySelectorAll('button').forEach(b => {
      const j = +b.dataset.w.split(',')[1];
      b.classList.toggle('on', lab.wire[i] === j);
      b.setAttribute('aria-pressed', lab.wire[i] === j);
    });
  });
  roomEl.querySelectorAll('.combo .reel').forEach((b, k) => {
    const name = MOVE_N[lab.combo[k]],
      el = b.querySelector('b');
    b.setAttribute('aria-label', `Combo move ${k + 1}: ${name}. Tap to change.`);
    if (el.textContent !== name) {
      // it rolls like a reel: the old move drops away and the new one comes down into the window
      const was = el.textContent;
      el.textContent = name;
      if (was && el.animate && !RM)
        el.animate(
          [
            { transform: 'translateY(-120%)', offset: 0 },
            { transform: 'translateY(14%)', offset: 0.7 },
            { transform: 'translateY(0)', offset: 1 },
          ],
          { duration: 300, easing: 'cubic-bezier(.2,.7,.3,1)' }
        );
    }
  });
  roomEl.querySelector('.combo') && roomEl.querySelector('.combo').classList.toggle('off', !labUsesCombo());
  const c = roomEl.querySelector('.code');
  if (c) c.textContent = labCode();
  // the same wiring as a program: one rule per sensor, and the combo as a function. A rule that just changed flashes
  const cv = roomEl.querySelector('.codev');
  if (cv) {
    const cs = lab.combo.join(),
      cfl = lab.lastCombo !== undefined && lab.lastCombo !== cs ? ' flash' : '';
    cv.innerHTML =
      `<span class="k">function</span> <span class="f">onSense</span>(thing) {\n` +
      SENS.map((sn, i) => {
        const w = lab.wire[i],
          fl = lab.lastWire && lab.lastWire[i] !== w ? ' flash' : '',
          off = sensed.includes(sn) ? '' : ' off';
        const body =
          w < 0
            ? `<span class="c">// nothing plugged in</span>`
            : `<span class="k">return</span> <span class="f">${w === COMBO ? 'combo' : MOVES[w]}</span>();`;
        return `<span class="ln${fl}${off}">  <span class="k">if</span> (thing === <span class="s">'${sn}'</span>) ${body}</span>`;
      }).join('\n') +
      `\n}\n<span class="ln${cfl}${labUsesCombo() ? '' : ' off'}"><span class="k">function</span> <span class="f">combo</span>() { ${lab.combo
        .map(m => `<span class="f">${MOVES[m]}</span>();`)
        .join(' ')} }</span>`;
    lab.lastWire = lab.wire.slice();
    lab.lastCombo = cs;
  }
  const n = roomEl.querySelector('.note');
  if (n) n.textContent = clock - lab.noteT < 4 ? lab.note : '';
}

function labChanged(note) {
  lab.t0 = clock;
  lab.verdict = '';
  labRun = null;
  if (note) {
    lab.note = note;
    lab.noteT = clock;
  }
  game.labRuns = (game.labRuns || 0) + 1;
  game.labSave = { course: lab.course.slice(), wire: lab.wire.slice(), combo: lab.combo.slice() };
  save();
  labPaint();
}

function labMount() {
  lab.t0 = clock;
  lab.verdict = '';
  labRun = null;
  labPaint();
}

function labAct(act) {
  if (act === 'rand') {
    // now and then a pair
    lab.course = [0, 1, 2].map(() =>
      Math.random() < 0.3 ? PAIRS[Math.floor(Math.random() * PAIRS.length)] : SENS[Math.floor(Math.random() * 4)]
    );
    labChanged('New course. Does your wiring still work?');
    sfx('blip');
  }
  if (act === 'fix') {
    // a pair's sensor calls the combo, written for that pair (and a lone thing of the same kind can share it). There
    // is only one combo, so two different pairs can't both have their own
    const pairs = [...new Set(lab.course.filter(e => e.includes('+')))],
      first = pairs.length ? partsOf(pairs[0]) : null;
    if (first) lab.combo = [MOVES.indexOf(MAIN[first[0]]), MOVES.indexOf(MAIN[first[1]])];
    lab.course.forEach(e => {
      const [t, u] = partsOf(e);
      lab.wire[SENS.indexOf(t)] = u || (first && t === first[0]) ? COMBO : MOVES.indexOf(BEATS[t][0]);
    });
    labChanged(
      pairs.length > 1
        ? 'These pairs each need their own combo, and there’s only one. Change a pair.'
        : 'Every sensor on the course has a move that works now.'
    );
    sfx('clunk', { p: 1.2, v: 0.5 });
  }
  if (act === 'break') {
    const i = SENS.indexOf(partsOf(lab.course[Math.floor(Math.random() * 3)])[0]);
    lab.wire[i] = (Math.max(0, lab.wire[i]) + 1 + Math.floor(Math.random() * 3)) % 4;
    labChanged('Moved one wire. Watch where it crashes.');
    sfx('twang');
  }
  if (act === 'copy') {
    const code = labCode();
    try {
      navigator.clipboard.writeText(code);
    } catch (e) {}
    lab.note = `Copied ${code}.`;
    lab.noteT = clock;
    labPaint();
    sfx('tick', { p: 1.3, v: 0.5 });
  }
  if (act === 'load') {
    const inp = roomEl.querySelector('.load'),
      got = inp && labParse(inp.value);
    if (got) {
      lab.course = got.course;
      lab.wire = got.wire;
      if (got.combo) lab.combo = got.combo;
      labChanged(`Loaded ${labCode()}.`);
      sfx('unlock');
    } else {
      lab.note = 'That code doesn’t look right. Codes look like SBG-HDLZ, or SB+SG-HCLZ-DH with a combo.';
      lab.noteT = clock;
      labPaint();
      sfx('bonk');
    }
  }
}

/* ---------------------------------------------------------------- chapter and ending */
// what is new in each chapter, and a course that shows it
const CH_SHOW = [
  null,
  {
    lines: [
      'Now there are bugs. They jump at the robot, and only Zap stops them.',
      'Some pins lose their labels. Run a test to see what they do, and the labels come back.',
    ],
    course: ['bug', 'spike', 'bug'],
    wire: [0, 1, 2, 3],
  },
  {
    lines: [
      'Pins can burn out. Nothing plugs into a burnt one.',
      'Two wires can share a pin now. Leap clears spikes and gaps.',
    ],
    course: ['spike', 'gap', 'spike'],
    wire: [2, 1, 2, 3],
  },
  {
    lines: [
      'Some things come in pairs, too close to land between. The sensor only sees the first.',
      'Combo is a fifth pin. It does two moves back to back, and you pick them.',
    ],
    course: ['bar', 'bar+spike', 'spike'],
    wire: [0, COMBO, 2, 3],
    combo: [1, 0],
  },
];
function buildChapter() {
  const c = chapterOf(game.cur),
    ch = CHAPTERS[c],
    S = CH_SHOW[c];
  return `<header class="big"><p class="kick">Chapter ${c + 1}</p><h2>${ch.name}</h2><p class="sub">${ch.lesson}</p></header>
    <div class="showcase"><div class="stagebox"><canvas class="stage" aria-label="A robot running a course that shows what is new"></canvas></div>
    <ul class="new">${((S && S.lines) || []).map((l, i) => `<li style="--i:${i}">${l}</li>`).join('')}</ul></div>
    <p><button class="pill pri" data-room="close">Start level ${game.cur + 1}</button></p>`;
}
function buildEnding() {
  const S = progressStats(),
    bits = Array.from({ length: 36 }, (_, i) => {
      const cols = [SP.yellow, SP.orange, SP.red, SP.white, SP.ink];
      return `<i style="--x:${(i * 37) % 100};--d:${((i * 53) % 100) / 60};--r:${(i * 71) % 360}deg;--c:${cols[i % 5]}"></i>`;
    }).join('');
  return `<div class="confetti" aria-hidden="true">${bits}</div>
    <header class="big"><h2>Fixed.</h2><p class="sub">All ${NLV} levels. It runs clean now.</p></header>
    <div class="stagebox"><canvas class="stage" aria-label="The robot running a clean lap"></canvas></div>
    <div class="stats">
      <div class="stat"><b data-count="${S.stars}">0</b><span>of ${NLV * 3} stars</span></div>
      <div class="stat"><b data-count="${S.tests}">0</b><span>tests run</span></div>
      <div class="stat"><b data-count="${S.oneShot}">0</b><span>fixed in one test</span></div>
    </div>
    <p class="credits">Made for TSA Software Development, 2026-27. All the art and sound is made in code. The font is Archivo (SIL Open Font License).</p>
    <p class="acts"><button class="pill pri" data-goto="lab">Open the Lab</button> <button class="pill" data-room="close">Back to levels</button></p>`;
}
const ROOM_STAGE = {
  chapter: () => {
    const S = CH_SHOW[chapterOf(game.cur)];
    return S ? stageRun('ch' + chapterOf(game.cur), S.course, S.wire, S.combo) : null;
  },
  ending: () => stageRun('end', ['bug', 'bar+spike', 'gap'], [0, COMBO, 2, 3], [1, 0]),
};
// rooms that open by themselves: a new chapter's first level, and the end of the game, each once
function autoRooms() {
  const j = pageOf(curN),
    c = chapterOf(game.cur);
  game.seen = game.seen || {};
  let name = null,
    key = '';
  if (j === 1 && c > 0 && game.cur === CHAPTERS[c].from && !game.done[game.cur] && !game.seen['ch' + c]) {
    name = 'chapter';
    key = 'ch' + c;
  } else if (j === 3 && game.done[NLV - 1] && !game.seen['end' + NLV]) {
    // keyed by how many levels there are, so a save that saw the ending when the game was shorter sees the new one
    name = 'ending';
    key = 'end' + NLV;
  }
  if (!name) return;
  // a moment later, if you are still where it was due (not off on another page, or on another level). It counts as
  // seen once it has opened, so if you moved on first it opens the next time instead
  const L = game.cur;
  tw({ delay: 0.2, d: 0 }).then(() => {
    if (busy || roomOn || pageOf(curN) !== j || game.cur !== L || game.seen[key]) return;
    game.seen[key] = true;
    save();
    openRoom(name);
  });
}

roomEl.addEventListener('click', e => {
  const g = e.target.closest('[data-goto]');
  if (g) {
    closeRoom();
    openRoom(g.dataset.goto); // it waits for this one to go
    return;
  }
  const b = e.target.closest('button');
  if (!b || roomOn !== 'lab') return;
  if (b.dataset.slot !== undefined) {
    const k = +b.dataset.slot,
      [t, u] = partsOf(lab.course[k]),
      t2 = SENS[(SENS.indexOf(t) + 1) % 4];
    lab.course[k] = u && behindOf(t2).includes(u) ? t2 + '+' + u : t2;
    labChanged();
    sfx('pop', { p: 0.9 + 0.1 * k, v: 0.5 });
  } else if (b.dataset.behind !== undefined) {
    // what sits right behind it: each thing that makes a pair with it, then nothing
    const k = +b.dataset.behind,
      [t, u] = partsOf(lab.course[k]),
      opts = [...behindOf(t), null],
      next = opts[(opts.indexOf(u || null) + 1) % opts.length];
    lab.course[k] = next ? t + '+' + next : t;
    labChanged(next ? `A ${next} right behind the ${t}. The sensor only sees the ${t}.` : '');
    sfx('pop', { p: 1.2, v: 0.45 });
  } else if (b.dataset.step !== undefined) {
    const k = +b.dataset.step;
    lab.combo = lab.combo.slice();
    lab.combo[k] = (lab.combo[k] + 1) % 4;
    labChanged();
    sfx('ratchet', { p: 0.9, v: 0.45 });
    sfx('clunk', { p: 1.5, v: 0.35, dt: 0.2 });
  } else if (b.dataset.w) {
    const [i, j] = b.dataset.w.split(',').map(Number);
    lab.wire[i] = j;
    labChanged();
    sfx('clunk', { p: 1 + 0.1 * Math.max(0, j), v: 0.5 });
  } else if (b.dataset.lab) labAct(b.dataset.lab);
});
roomEl.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.classList.contains('load')) labAct('load');
});

// the stage: the Test page's course and robot, drawn small on a canvas of its own, with the same robot, the same plan
// and the same motion. stageRun makes the test run a stage plays: key names it (plans are cached by it), with its own
// course, wiring and combo
const stageRun = (key, course, wire, combo) => ({
  L: key,
  lv: { course: course.slice() },
  wire: wire.slice(),
  combo: combo ? combo.slice() : null,
  seen: [false, false, false],
  verdict: null,
  vT: -9,
  lastC: null,
  n: 0,
  base: 0,
});
// draws stage run on canvas cnv, looping from time t0. It marks each thing once the robot has met it, and gives back
// the first thing it crashed at (or null) and whether it has met all three. id: which room it is in
function drawStage(cnv, run, t0, id) {
  const r = cnv.getBoundingClientRect(),
    dpr = Math.min(2, window.devicePixelRatio || 1),
    cw = Math.round(r.width * dpr),
    ch = Math.round(r.height * dpr);
  if (cw < 2 || ch < 2) return null;
  if (cnv.width !== cw || cnv.height !== ch) {
    cnv.width = cw;
    cnv.height = ch;
  }
  const G = testGeo(),
    x0 = G.x0,
    x1 = -x0,
    keepRun = testRun,
    keepCtx = ctx;
  testRun = run;
  ctx = cnv.getContext('2d');
  try {
    const P = plan(),
      t = (clock - t0) * tempo(),
      c = lapC(t, P),
      s = cw / (x1 - x0 + 160);
    lblScale = (s * (cnv.clientWidth || cw)) / cw; // its labels keep to the same smallest size, at its own scale
    ctx.setTransform(s, 0, 0, s, cw / 2, ch * 0.72);
    ctx.globalAlpha = 1;
    ctx.fillStyle = SP.blue;
    ctx.fillRect(-cw / s, -ch / s, (2 * cw) / s, (2 * ch) / s);
    ctx.fillStyle = SP.ink;
    ctx.fillRect(-cw / s, 0, (2 * cw) / s, ch / s);
    for (let k = 0; k <= HOPS * 4; k++) {
      const x = lerp(x0, x1, k / (HOPS * 4));
      ctx.fillStyle = rgba(SP.white, k % 4 ? 0.1 : 0.22);
      ctx.fillRect(x - 1, 10, 2, k % 4 ? 8 : 14);
    }
    P.things.forEach(q => drawThing(q, lerp(x0, x1, q.x / HOPS), 0, 1, c, x0, x1));
    const p = runnerPose(t, x0, x1);
    drawBot(
      p.x,
      0,
      RB,
      Object.assign({}, p, {
        x: 0,
        lift: p.hy,
        legs: 1,
        look: follow(id + 'look', p.look, 26),
        blink: blinkAt(clock, 0.7),
        ant: sprung(id, -0.3 - 1.25 * p.duck, p.hy),
      })
    );
    // a mark under each thing once the robot has met it
    let first = null,
      all = true;
    for (const q of P.slots) {
      const met = c >= q.tr - 0.02,
        x = lerp(x0, x1, q.xm / HOPS);
      if (!met) {
        all = false;
        continue;
      }
      if (!q.ok && !first) first = q;
      resultMark(x, 46, 13, q.ok);
    }
    return { first, all };
  } finally {
    testRun = keepRun;
    ctx = keepCtx;
    lblScale = 0;
  }
}

// the Lab's stage, and the line under it saying how the run went
function drawLab() {
  const cnv = roomEl.querySelector('.stage');
  if (!cnv) return;
  if (!labRun) labRun = stageRun('lab:' + lab.course.join(','), lab.course, lab.wire, lab.combo);
  const R = drawStage(cnv, labRun, lab.t0, 'lab');
  if (!R) return;
  const { first, all } = R;
  // the course and wiring are fixed until you change them, so once a lap has shown how it ends,
  // that result stays up while the robot keeps going round
  if (first || all) lab.verdict = first ? crashWhy(first) : 'Clean run';
  const res = roomEl.querySelector('.res'),
    msg = lab.verdict || 'Running';
  if (res && res.dataset.msg !== msg) {
    // how it went, with the same mark the courses put under each thing
    res.dataset.msg = msg;
    res.querySelector('span').textContent = msg;
    res.querySelector('i').innerHTML = lab.verdict ? markSvg(!first) : '';
    res.className = 'res ' + (!lab.verdict ? '' : first ? 'bad' : 'good');
  }
  const n = roomEl.querySelector('.note');
  if (n && lab.note && clock - lab.noteT >= 4 && n.textContent) n.textContent = '';
}

// each frame a room is showing: the Lab's stage, or the robot on a Chapter or Ending stage
function tickRooms() {
  const name = roomOn || (rmv && rmv.el === roomEl ? rmv.name : null);
  if (!name || roomEl.hidden) return;
  if (name === 'lab') drawLab();
  else if (roomStage) {
    const cnv = roomEl.querySelector('.stage');
    if (cnv) drawStage(cnv, roomStage, roomT + 0.3, name);
  }
}

// each room's HTML
const ROOM_BUILD = {
  lab: buildLab,
  progress: buildProgress,
  learn: buildLearn,
  chapter: buildChapter,
  ending: buildEnding,
};
document.addEventListener('click', e => {
  const pg = e.target.closest('[data-page]');
  if (pg && !roomOn) {
    go(+pg.dataset.page);
    return;
  }
  const b = e.target.closest('[data-room]');
  if (!b) return;
  if (b.dataset.room === 'close') closeRoom();
  else openRoom(b.dataset.room);
});
