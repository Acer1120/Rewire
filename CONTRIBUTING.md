# Working on Rewire

Rewire is plain HTML, CSS and JavaScript with no libraries and no build step to play it. This page is how to run it, test it, add to it, and keep it the way it is written.

## Set up

You need [Node.js](https://nodejs.org) 20 or newer. The build itself needs nothing else; the checks need a few packages and a browser for the tests:

```sh
npm install
npx playwright install chromium   # once; or set CHROME_PATH to any Chrome or Chromium you have
```

## Run it

- **While you work:** open `src/index.html` in a browser. It loads the source files one by one in order, so a change shows up when you reload.
- **The real thing:** `npm run build` writes `dist/rewire.html`, the single file that is played and submitted. Commit it with your change, so it always matches the source.
- **For the tests:** `npm run build:test` writes `dist/rewire.test.html` (ignored by git): the game plus `window.demo`, which lets a test step time by hand.
- **For page changes:** `npm run build:bench` writes `dist/rewire.bench.html`: the game plus a tab on the edge of the screen for playing, holding, scrubbing and timing any page change (press B). Commit it too.

## Test it

```sh
npm test          # builds all three, then runs every test in headless Chrome (about five minutes)
npm run lint      # ESLint over all the game's code, each problem reported at its source file and line
npm run format    # Prettier on everything
npm run check     # all three, the way CI does on every push
node tools/check-levels.mjs   # every level ships broken and can be fixed (no browser needed)
```

One test file: `node --test tests/combo.test.mjs` (build what it opens first; see [tests/README.md](tests/README.md)). Every test fails if the page logs an error.

### The judge and the soak

Motion is checked by numbers as well as by eye.

- `npm run judge` plays every page change frame by frame at six screen sizes and scores each out of 100, worst first. It takes points off for a jump at either end, a single-frame pop, a flash, a hard start or stop, a slow start, a dead tail, a lull, a hitch, and a robot that teleports or pops in (the full list is at the top of `tools/judge.mjs`). `SIZES=1440x900,390x844 node tools/judge.mjs` picks sizes, `node tools/judge.mjs leap dive:3:1` picks page changes, and `JSON=out.json` writes every number to a file. Build the test file first, or use `npm run judge`.
- `npm run soak` plays page changes one after another the way a player hits them, at random screen shapes, levels and wirings, with random waits, and writes any run that scores under 92 to `soak-report.json` with the walk that led to it. `RUNS`, `WORKERS`, `SEED`, `OUT` and `BAR` change how it runs. `node tools/replay.mjs WxH "step" "step" ...` replays one walk from the report.

A change to anything that moves should keep the judge where it was. Run it before and after.

## How the code is written

The scripts in `src/js` share one scope and load in the order `src/index.html` lists them. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the pieces fit, what loads when, and the shapes of the main objects.

- **Files** are named `NN-name.js`: the number is roughly when it loads, and files that belong together share it (`06-page-home.js`, `06-home-runner.js`, `06-home-wiring.js`). Each starts with `'use strict';` and a header comment saying what it is for. Keep a file to one job; split it along a real seam when it grows past a thousand lines or so, keeping its parts in order and listing them in `src/index.html` where it was.
- **Comments** are short and plain, the way you would say it to someone at the desk next to you: no em dashes, no jargon you don't need. Every function another file calls gets a line or two above it saying what it does, what it takes and what it gives back. Don't comment the obvious. Say why where the why is not plain.
- **Names** are short and mean the same thing everywhere: `L` a level, `i` a sensor (0 spike, 1 bar, 2 gap, 3 bug), `j` a pin, `m` a move (0 hop, 1 duck, 2 leap, 3 zap, `COMBO` 4), `P` a lap plan, `G` a page's geometry, `S` a robot's size, `t` the time in a page change and `s` what its setup worked out, `a` the page builder.
- **Time:** everything drawn on the canvas, and every room's move and reel, is worked out from the game's clock (`clock`, or `pt` for the pages' own time). Never `Date.now()`, `performance.now()` or `setTimeout` for those: the tests step the clock by hand, and the bench scrubs it. A page change's `draw(t)` depends on `t` alone; anything with memory is worked out once in `setup`. Small HTML touches (a button lifting under the pointer, the dock's words sliding over) can be CSS transitions.
- **Drawing** is in world units (a 1600 by 900 frame, or 900 by 1500 in portrait), with `P2(landscape, portrait)` where a number differs. Pages hand the renderer named parts rather than drawing straight onto the screen, so page changes can borrow them.
- **The look** is flat colour from `SP`, one typeface, round line ends, no glow and no gradients for decoration. The robot acts with its body and its eye, never with signs (no "!", "?", stars or z's).
- **Words** the player sees are short and plain, like the comments.
- **Reuse** what is there before writing a new one: `drawReel` and `reels` for anything that rolls, `ease1`, `follow` and `sprung` for anything that should ease, `drawFaded` for parts that fade together, `riseLetters` for a title coming in, `landing` and `gait` for anything the robot does.
- **Style** is checked, not argued: Prettier formats (settings in `.prettierrc.json`) and ESLint lints the joined code (rules in `tools/lint.mjs`). `npm run check` before you commit.

## Add a level

1. Add an entry to `LEVELS` in `src/js/04-game.js`: `name`, `course` (three entries; a pair is written `'bar+spike'`), the broken `wire` it ships with (the pin each sensor is in: -1 loose, 4 Combo), a `hint` and the `learn` line shown when it is passed. Add `pins`, `blind`, `dead`, `share` or `combo` if it needs them (the comment above `LEVELS` says what each does).
2. If it starts a chapter, add the chapter to `CHAPTERS`, and what is new to `CH_SHOW` in `23-rooms.js`.
3. Add its answer to `SOLUTIONS` in `tests/solutions.mjs`.
4. Run `node tools/check-levels.mjs`: it ships broken, its answer runs clean, and (on a combo level) Let it learn gets through.
5. Add it to [docs/LEVELS.md](docs/LEVELS.md) and the levels table in [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

The Levels path, Progress, stars, the hint's answers and the tests all read from `LEVELS`, so nothing else needs to change.

## Add a pair or a sound

- **A pair:** add it to `PAIRS` in `04-game.js` and run `node tools/check-levels.mjs` to see which combos clear it. Every pair must need the combo, and be cleared by its own two moves in order.
- **A sound:** add a function of `(t, o)` to `SFX` in `13-sound.js`, built from `osc` and `nz`, and play it with `sfx('name', options)` or as a cue in a page change. No sound files.

## Add a page change

1. Write it as an object, with the fields described at the top of `src/js/14-transitions.js`, in the `15` to `19` file it fits. Start from the old page exactly at rest and end on the new page exactly at rest. Let the robot do the moving.
2. Add it to `pick()` in `20-director.js`.
3. Add it to `ALL` in `26-test-hooks.js`, to `BN_CASES` in `26-bench.js` (so you can scrub it on the bench), to `ROUTES` in `tools/judge.mjs` and the moves in `tools/soak.mjs`, and a line to `tests/transitions.test.mjs`.
4. If its way back is the same move backwards, `reverse(yourChange, 'name', { tail })` gives it to you.
5. Run `npm run judge`, and look at it on the bench at a few sizes, slowed down.
6. Add a row to the page changes table in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Add a room

1. Write a `buildX()` in `23-rooms.js` that gives back its HTML, and add it to `ROOM_BUILD`, `ROOM_BG` and `ROOM_FG`. Style it in `rooms.css`. A number with `data-count` rolls in on reels by itself; rows come in by themselves once the move has made room.
2. Give it a way in and out in `RMOVES` (`24-room-moves.js`), made from what is on the page under it; without one it fades. A move's shape is in the data shapes part of [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
3. Give it a way to open: a link in `#nav` in `src/index.html` (`data-room="name"`), and a key in `22-input.js` if it needs one.
4. Add it to `tests/rooms.test.mjs` and `tests/rooms-moves.test.mjs`, and to the rooms tables in the docs.

## Commits

Small steps, each one working: build, lint and the tests that touch it pass at every commit. Say what changed and why in plain words. Rebuild `dist/rewire.html` and `dist/rewire.bench.html` when the source changes, and note anything a player would notice in [CHANGELOG.md](CHANGELOG.md).
