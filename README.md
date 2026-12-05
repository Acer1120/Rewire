# Rewire

A little robot has its wires crossed. You fix them.

It has four sensors (spike, bar, gap, bug), each wired to one of four moves (hop, duck, leap, zap). Some of the wires are loose or in the wrong pin, so it keeps crashing. You go into its head, move the wires around, and send it down a test course to see if you got it right. Later on, things come in pairs too close to land between, and you write it a tiny function, Combo, that does two moves back to back.

Every wire is a rule, like a line of code. A bad one looks fine until you run it, and that's the game.

Made for TSA Software Development, 2026-27.

## Play it

Open **`dist/rewire.html`** in any modern browser (Chrome, Edge, Firefox or Safari, desktop or phone).

That one file is the whole game. It works offline, needs no install and no account, and makes no network requests. Mouse, touch and keyboard all work. Progress saves in the browser.

New to it? The game teaches itself: the title screen is already a broken robot you can fix, and **How to play** opens by itself on your first visit: five tiny things to do on a stage (tap a sensor, plug a wire, run it, fix a crash, wire a course), each one done by you. The full guide is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

## What's in it

**Ten screens.** Title, Mind (the wiring), Test, Levels and Settings make up the game. Lab, Progress and Learn open over it from the title screen, and two more open by themselves: Chapter, when you reach a new chapter, and Ending, when you fix the last level.

| Screen   | What you do there                                                                                                                                                                                                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title    | A live test bench: the robot runs an endless course and crashes on every spike until you drag the loose plug onto Hop. Its Wiring panel shows each thing coming, the signal running down the wire, and the rule it used.                            |
| Mind     | Inside the robot. Plug each sensor wire into a move by drag, tap or keys. Above the chip, the program your wires make, written as code, changes as you wire. In chapter 4 the Combo cartridge hangs under the chip, two reels you roll to write it. |
| Test     | The robot runs the course while its brain runs your program beside it, step by step: it senses a thing, checks its rules from the top, runs the move, and shows the result.                                                                         |
| Levels   | Sixteen stops on a path, with your stars. The robot waits on the stop you are on and watches your pointer; a card shows what each level is about.                                                                                                   |
| Settings | Speed, sound, screen shake and big text. The speed band has a little robot running at your speed, the sound band bounces at your volume.                                                                                                            |
| Lab      | Build any course (pairs too), wire the robot any way (Combo too), watch it run, read the wiring as code, and share the setup as a short code like `SBG-HDLZ` or `SB+SG-HCLZ-DH`.                                                                    |
| Progress | Levels fixed, stars, tests run, a tile for every level, and seven badges, all animating in.                                                                                                                                                         |
| Learn    | The seven ideas behind the game, each with a little looping animation, how they show up in real robots and code, and the controls.                                                                                                                  |
| Chapter  | Opens when you reach chapters 2, 3 and 4: what is new, shown on a live course.                                                                                                                                                                      |
| Ending   | Opens when you fix level 16: the robot's victory lap, your totals and the credits.                                                                                                                                                                  |

**Sixteen levels in four chapters.** Inputs and outputs, then Debugging, then One move, many jobs, then Moves in a row. Later levels hide the pin labels (you learn them by testing), burn out pins (find another move that works), and let two wires share a pin.

**Moves in a row (functions).** Chapter 4 brings pairs: a bar with a spike right behind it, a bug sitting at the edge of a hole. The sensor only sees the first thing, and one move can't clear two. So the chip gets a fifth pin, **Combo**, which is a function you write: two moves, set by rolling two slot-machine reels, done one straight after the other. Wire a sensor to it and that rule calls the function. It teaches what a function is (a few steps with one name), that calling it runs them in order, that order matters (duck then hop is not hop then duck), and that fixing one step fixes everything that calls it. The robot's brain shows the call and then each step running, and every pair is judged by real physics: get a step wrong and the robot runs into the thing it was meant to clear.

**Stars for fewer tests.** Fix a level in as few test runs as possible. It rewards thinking before testing, and using what each test showed you.

**A hint, only when you need one.** A small tab on the side of the Mind with the robot's eye in it. Stuck a while, or back from a crash? It slides out; point at it and it asks Hint?. Click it and the eye pops out and flies round the tip of the plug that needs moving, then on to the pin it should go in, and says what is wrong in one short line ("Spike and Bar are swapped"). Click again for the answer, a dotted path to the right pin, which costs the level's third star.

**Let it learn.** Stuck? The robot can rewire itself by trial and error: it keeps the wires that worked and swaps the ones that crashed (and rewrites a combo step that crashed) until it gets through. A lot of machine learning starts from the same trial and error, and here you watch it lap by lap.

**Every move is a scene.** Page changes are short pieces of film with the robot in them, all built on the same physics:

- The game opens face to face with the robot: its giant eye opens and finds you, the camera pulls back, and it stamps. The title builds itself out of that stamp: the Wiring panel springs out of its antenna and the wires snap into the chip, the letters of Rewire roll in like a slot machine and the dot on the i opens into an eye, Start and How to play pop up, and the robot sets off. A click or any key skips to the end.
- Start dives into the robot's eye, with its mind already visible inside the pupil.
- Run test drops it through the floor into the course.
- A clean run ends with it sprinting off along the course to the edge of the test and jumping the gap onto its next stop on Levels.
- A crash rewinds the drop like tape, back up into its head.
- From the title or Levels straight to the Test, the robot gets set and sprints off, crosses a start line into the course and skids to a stop.
- Each page opens into Settings its own way, and each has its own way back: on the title the robot jumps up and hangs off the menu button, and its swing pulls the bars out like drawers into the bands; on the Mind the wires snap tight and swell into the bands; on the Test a gap opens under the robot and it drops onto the Speed band; on Levels the board flips over slat by slat.
- Between the title and Levels, the letters shuffle into the other name and the page opens out of it, and the dot on the i is the robot's eye.
- Pressing H on the Test, the robot clocks out: it springs at you, the test drops away under it like a sheet, and it lands on the title.
- A crash always has something to hit. A jump at a bar flies into the bar, a bug jumps up to meet the robot wherever it is, and a hop at a hole comes down short and drops in. Then it gets back up and carries on.
- How to play, Progress, Learn, the Lab and the chapter and ending screens each come and go their own way, out of what is on the page: the robot pulls the Wiring panel down like a projector screen; the floor shoots up like a scoreboard and its numbers roll in like a slot machine; the eye on the i of Rewire opens wide; the page splits into two doors and the robot drops through; the chip flips over into the chapter card; the robot's victory lap leaves a wake that fills the screen. Each goes back out a different way.

Every jump in the game falls under one gravity, so a hop and a leap feel like the same robot.

**Made from scratch.** Every picture is drawn in code on one canvas, and every sound is synthesized live from oscillators and noise. No images, no audio files, no libraries.

**Accessible.** The whole game plays from the keyboard. Results are announced to screen readers. There is a Big text setting, screen shake can be turned off, reduced-motion settings are respected, and the layout adapts from small phones to ultrawide monitors.

## Controls

|                                     | Mouse or touch                                                          | Keyboard                                     |
| ----------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------- |
| Go on (Start, Run test, Next level) | The main button in the dock, or the big shape in the middle of the page | Enter, Space, → or ↓                         |
| Go back                             | The back button, top left                                               | ←, ↑ or Backspace                            |
| Plug in a wire                      | Drag the plug onto a pin, or tap the plug then the pin                  | 1 to 4 picks a wire, then 1 to 5 picks a pin |
| Change a combo move                 | Tap its window                                                          | Q (first), W (second); Shift rolls back      |
| Pull a wire out                     | Drag it away from the pins                                              | 0 or Delete after picking it                 |
| Settings                            | The icon, top right                                                     | S or Esc                                     |
| Home                                |                                                                         | H                                            |
| Lab, Progress, Learn                | The links on the title screen                                           | L, P, G (Esc closes)                         |
| A hint                              | Click the eye tab on the Mind's side (again for the answer)             | E (Esc closes)                               |

## For developers

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
npm install          # only needed for lint, format and tests; the build has no dependencies
npm run build        # src/ -> dist/rewire.html
npm run build:bench  # dist/rewire.bench.html: the game plus a bench for playing, holding and scrubbing every transition
npm test             # builds, then plays the game in headless Chrome (about five minutes)
npm run judge        # scores every page change frame by frame at six screen sizes
npm run soak         # plays page changes at random shapes and states until stopped, writing what scores badly
npm run lint         # ESLint on all the game's JavaScript
npm run format       # Prettier on everything
npm run check        # format, lint and test, the way CI does
node tools/check-levels.mjs  # every level ships broken and can be fixed; every pair needs its combo (no browser needed)
```

Every push is checked the same way on GitHub (`.github/workflows/ci.yml`): formatting, lint, the three builds and the full test suite.

To work on the game, open `src/index.html` straight in a browser. It loads the source files in order, so a change shows up on reload with no build step. [CONTRIBUTING.md](CONTRIBUTING.md) has the code style and how to add a level, a page change or a room; [CHANGELOG.md](CHANGELOG.md) says what changed in this version.

### Project layout

```
rewire/
├── dist/
│   ├── rewire.html          the game, as one file (built; this is what gets played and submitted)
│   └── rewire.bench.html    the game plus the transition bench (built; for working on page changes)
├── src/
│   ├── index.html           the page: canvas, HTML overlays, and the list of scripts in load order
│   ├── js/                  the game, in 40 files that load in order (see docs/ARCHITECTURE.md)
│   │   ├── 01-core.js           maths, easing, clock, canvas and drawing helpers
│   │   ├── 02-state.js          settings and shared effect state
│   │   ├── 03-robot.js          the robot: drawing and its animation helpers
│   │   ├── 04-game.js           rules, the 16 levels, pairs and the combo, the save
│   │   ├── 05-test-run.js       planning and judging a test run (pairs and combos too), the runner's motion, training
│   │   ├── 06-page-home.js      the title screen: its state, layout and plugging
│   │   ├── 06-home-runner.js    the title robot's endless course
│   │   ├── 06-home-wiring.js    the title's Wiring panel
│   │   ├── 07-page-mind.js      the wiring, your program, and the combo's cartridge and reels
│   │   ├── 08-page-test.js      the test course
│   │   ├── 09-brain.js          the wiring as a program, shown running step by step
│   │   ├── 09-parts.js          the parts every wiring widget is made of (tags, sockets, plugs)
│   │   ├── 10-page-levels.js    the level path, its robot and the level's name
│   │   ├── 11-page-settings.js  the four settings bands
│   │   ├── 12-renderer.js       draws a page from its parts
│   │   ├── 13-sound.js          all sound, synthesized
│   │   ├── 14-transitions.js    what a page change is, and helpers they share
│   │   ├── 15-transition-leap.js     Test to Levels after a clean run
│   │   ├── 16-transition-dive.js     into the robot's eye, and back out
│   │   ├── 17-transition-boot.js     the drop into the test, and its rewind
│   │   ├── 18-transition-settings.js each page's way into Settings, and back out
│   │   ├── 19-transition-others.js   the dash into the Test, the reduced-motion fade
│   │   ├── 19-transition-start.js    the opening: the title builds itself around the robot
│   │   ├── 19-transition-anagram.js  Home and Levels trade letters, and the robot is the i's dot
│   │   ├── 19-transition-home.js     Test to Home: the robot clocks out
│   │   ├── 20-director.js       picks and plays page changes
│   │   ├── 21-dock.js           the HTML dock and back button
│   │   ├── 21-hint.js           the hint: the side tab and its eye, when it offers, and what it says
│   │   ├── 21-hint-show.js      what the hint shows: the eye, its guide to the plug and pin, its label, the path
│   │   ├── 22-input.js          mouse, touch and keyboard
│   │   ├── 23-reels.js          every slot-machine reel, on the canvas and in HTML
│   │   ├── 23-rooms.js          Lab, Progress, Learn, Chapter and Ending
│   │   ├── 24-how-to-play.js    How to play: its lines, opening, moving on and closing
│   │   ├── 24-how-steps.js      what How to play's stage shows, step by step
│   │   ├── 24-how-play-along.js your hands on How to play: taps, plugs, keys, runs
│   │   ├── 24-how-draw.js       How to play's layouts and drawing
│   │   ├── 24-room-moves.js     how each room comes in and goes out
│   │   ├── 25-loop.js           the frame loop and resizing
│   │   ├── 26-test-hooks.js     window.demo, for the tests only (left out of dist/rewire.html)
│   │   ├── 26-bench.js          the transition bench, only in dist/rewire.bench.html
│   │   └── 27-start.js          loads the font and starts
│   ├── styles/              app.css (dock, How to play), rooms.css (the rooms, reels), hint.css, bench.css, font.css
│   └── assets/              the Archivo font and its license
├── tests/                   browser tests (Node's test runner + Playwright); see tests/README.md
├── tools/
│   ├── build.mjs            builds dist/rewire.html (and the test and bench builds)
│   ├── bundle.mjs           joins src/ into one page; shared by build and lint
│   ├── lint.mjs             runs ESLint over the joined code, reporting source file lines
│   ├── check-levels.mjs     proves every level solvable: runs plan() on every wiring of every level, and every combo on every pair
│   ├── judge.mjs            scores how every page change moves (judge-lib.mjs does the scoring)
│   ├── soak.mjs             plays page changes at random, scoring each, until stopped
│   └── replay.mjs           replays one walk from a soak report
├── docs/
│   ├── USER_GUIDE.md        how to play: every screen, setting, key and level, and what to do when stuck
│   ├── ARCHITECTURE.md      how the code works and why it is built this way: files, load order, page changes, data
│   └── LEVELS.md            every level, what is broken and how to fix it (spoilers)
├── CONTRIBUTING.md          running, testing, code style, and how to add a level, a page change or a room
├── CHANGELOG.md             what changed in this version
└── .github/workflows/ci.yml formatting, lint, builds and tests on every push
```

## How it works, briefly

Everything you see in the game is drawn on one `<canvas>`. Each page describes itself as a list of parts at different depths, and a renderer draws them. Page changes are separate objects that draw both pages into off-screen pictures and blend between them; each one is a pure function of time, so it can be slowed down, scrubbed or stepped frame by frame by the tests. Text that needs to be read or tabbed to (the dock, How to play, Lab, Progress, Learn) is real HTML on top.

When you run a test, the whole run is planned up front: where each obstacle is, what move the wiring gives for it, and whether that move gets past it. The robot's motion at any moment is then worked out from that plan, so what you see always matches what was judged.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Credits

Code, drawings, animation and sound: made from scratch for this project.

Typeface: [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type, used under the SIL Open Font License 1.1 (see `src/assets/OFL.txt`).

Code license: MIT (see [LICENSE](LICENSE)).
