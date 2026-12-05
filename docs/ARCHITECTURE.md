# How Rewire is built

This is for anyone reading or changing the code. For playing the game, see [USER_GUIDE.md](USER_GUIDE.md).

## Goals that shaped it

1. **One file, works anywhere.** A judge or a student should be able to double-click the game and play, offline, on any device. So it ships as a single HTML file with no libraries, no images and no audio files.
2. **What you see is what was judged.** The robot's motion and the pass or fail result come from the same plan, so the animation can never disagree with the verdict.
3. **Every animation can be tested.** All motion is a function of time. Tests stop the clock and step it by hand, so a run plays out the same on every machine.
4. **Readable source.** The code is split into small files by job, in the order they load, each opening with a comment on what it does.

## The big picture

```mermaid
flowchart LR
  input[22-input<br>mouse, touch, keys] --> director[20-director<br>page changes]
  input --> game[04-game<br>rules, levels, save]
  director --> transitions[14 to 19<br>transitions]
  transitions --> renderer[12-renderer]
  loop[25-loop<br>one frame] --> director
  loop --> renderer
  renderer --> pages[06 to 11<br>the five pages]
  pages --> brain[09-brain<br>the program, running]
  pages --> robot[03-robot]
  pages --> testrun[05-test-run<br>plan and judge a run]
  testrun --> game
  loop --> dock[21-dock<br>HTML dock]
  loop --> how[24-how-*<br>five little challenges]
  loop --> hint[21-hint<br>the hint:<br>the side tab, its eye's guide, the answer]
  hint --> game
  how --> testrun
  loop --> rooms[23-rooms<br>Lab, Progress, Learn,<br>Chapter, Ending]
  rooms --> testrun
  loop --> moves[24-room-moves<br>each room's way in and out]
  moves --> rooms
  moves --> how
```

Each frame, `tick(dt)` in `25-loop.js` moves the clock on, runs tweens, plays the current page change if there is one (or draws the current page if not), updates hover effects, and refreshes the dock and any open room.

## Files

The scripts in `src/js` are plain browser scripts that share one scope. `src/index.html` loads them in order, which is how you work on the game: edit, reload. `tools/build.mjs` joins them in the same order into a single function inside `dist/rewire.html`, so in the shipped file nothing leaks onto `window`.

Each file opens with a comment saying what it is for, and every function another file calls has a line or two above it saying what it does, what it takes and what it gives back. Names are short and mean the same thing everywhere: `L` a level, `i` a sensor (0 spike, 1 bar, 2 gap, 3 bug), `j` a pin, `m` a move (0 hop, 1 duck, 2 leap, 3 zap, `COMBO` 4), `P` a lap plan, `G` a page's geometry, `S` a robot's size, `t` time in a page change, `s` what its setup worked out, `a` the page builder.

### The files, in load order

| #   | File                        | Job                                                                                                                                           |
| --- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `01-core.js`                | maths and colour helpers, easing curves, the clock and tweens, the canvas and its scale, matrices, text and shape drawing, the title type     |
| 2   | `02-state.js`               | settings (`opts`), hover amounts (`hov`) and small shared timers for effects (`st`)                                                           |
| 3   | `03-robot.js`               | the palette (`SP`), the robot (`drawBot`) and the helpers its motion is built from (gait, jumps, landings, springs, idle)                     |
| 4   | `04-game.js`                | the rules (`BEATS`), pairs and the combo pin, the chapters and sixteen levels, the `game` state, saving and loading                           |
| 5   | `05-test-run.js`            | a test run: planning the lap (pairs and combos too), the runner's pose at any moment, judging, Run again's way back, why it crashed, training |
| 6   | `06-page-home.js`           | the title page: its state (`HM`), layout, plugging wires in on its panel, and the page itself                                                 |
| 7   | `06-home-runner.js`         | the title robot's endless course: the run, its pose and reactions, and the course drawn under and over it                                     |
| 8   | `06-home-wiring.js`         | the title's Wiring panel: the rule reels, tags, wires, pulses and chip                                                                        |
| 9   | `07-page-mind.js`           | the Mind page: the chip, the wires, plugging, your program, and the combo's cartridge and reels                                               |
| 10  | `08-page-test.js`           | the Test page: the course and how each thing came out, its camera, the result disc and stars                                                  |
| 11  | `09-brain.js`               | the wiring as a program: shown on the Mind page as you build it, and on the Test page running step by step                                    |
| 12  | `09-parts.js`               | the parts every wiring widget is drawn from: sensor tags, thing and move pictures, move rows, plugs, bits, the chip's eye, confetti           |
| 13  | `10-page-levels.js`         | the Levels page: the path, its stops, the robot waiting on yours, the level's name and hint                                                   |
| 14  | `11-page-settings.js`       | the Settings page: six bands, the HTML controls over them, Start over, and the settings icon every page has                                   |
| 15  | `12-renderer.js`            | the page list, building a page from its parts, drawing it or one of its parts anywhere                                                        |
| 16  | `13-sound.js`               | the synthesizer and every sound effect                                                                                                        |
| 17  | `14-transitions.js`         | what a page change is, `reverse()` for playing one backwards, and the tools they share (letters rising, fading parts as one, matrices)        |
| 18  | `15-transition-leap.js`     | Test to Levels after a clean run                                                                                                              |
| 19  | `16-transition-dive.js`     | into the robot's head (from Home or Levels), a different way for each chapter, and back out                                                   |
| 20  | `17-transition-boot.js`     | the drop into the test, and its rewind back to the Mind                                                                                       |
| 21  | `18-transition-settings.js` | each page's own way into Settings, built from its parts, and its own way back out                                                             |
| 22  | `19-transition-others.js`   | the dash into the Test, and the fade used when reduced motion is on                                                                           |
| 23  | `19-transition-start.js`    | the opening: the robot wakes face to face with you, and the title builds itself around it                                                     |
| 24  | `19-transition-anagram.js`  | Home and Levels: the letters shuffle into the other name, and the robot becomes (or leaves) the i's dot                                       |
| 25  | `19-transition-home.js`     | Test to Home: the robot clocks out and jumps home itself                                                                                      |
| 26  | `20-director.js`            | starts, plays and finishes page changes, and picks which one fits a move                                                                      |
| 27  | `21-dock.js`                | the HTML dock under each page, the back button, the page-coloured chrome                                                                      |
| 28  | `21-hint.js`                | the hint: when it offers, what it says, what a click does, where the tab sits and the eye flies, keys, the answer for any wiring              |
| 29  | `21-hint-show.js`           | what the hint shows: the eye (in the tab or flying), its guide, its words and stars, the answer's path and ghost reels                        |
| 30  | `22-input.js`               | pointer and keyboard handling, hit testing, wiring by drag, tap or keys                                                                       |
| 31  | `23-reels.js`               | every slot-machine reel: drawn on the canvas (`drawReel`, `reelRoll`, `reelLand`) and in HTML (`reelsRun`, `reels`)                           |
| 32  | `23-rooms.js`               | the Lab, Progress, Learn, Chapter and Ending screens, and the stage they share for live robot runs                                            |
| 33  | `24-how-to-play.js`         | How to play: each step's line, the HTML around the stage, opening, moving on, closing, and what the hint asks of it                           |
| 34  | `24-how-steps.js`           | what How to play's stage shows: each step's scene, the course, and the one robot on it                                                        |
| 35  | `24-how-play-along.js`      | your hands on How to play: tapping tags, dragging plugs, keys, the runs and the robot's hops back                                             |
| 36  | `24-how-draw.js`            | How to play's layouts, and drawing the stage                                                                                                  |
| 37  | `24-room-moves.js`          | how How to play and each room come in and go out, built from the page under them, with the robot in every one                                 |
| 38  | `25-loop.js`                | the frame loop and resizing                                                                                                                   |
| 39  | `26-test-hooks.js`          | `window.demo` for the automated tests (test build only)                                                                                       |
| 40  | `26-bench.js`               | the transition bench: play, pause, scrub and time any page change (bench build only)                                                          |
| 41  | `27-start.js`               | waits for the font, warms up, starts; How to play by itself on a first visit                                                                  |

The styles are in `src/styles`: `font.css` (the Archivo font), `app.css` (the dock, the buttons, How to play, and the Settings controls in a block of their own), `rooms.css` (the rooms, their moves and the HTML reels), `hint.css` (the hint) and `bench.css` (the bench, bench build only).

### Load order

Almost everything in a file is a function or a constant that only gets used once the game is running, so it does not matter which file it is in. A few things run the moment their file loads, and those set the order:

- Constants worked out from other constants must come after them: `SP` (03) before the pages' colours, `LEVELS` (04) before the save is loaded (also in 04), `MOVES` (04) before the Wiring panel's reel words (06-home-wiring), `SET_C` and `mixH` before the Settings tracks (11), every page object (06 to 11) before `PAGES` in 12, and `BOOT` before `RISE = reverse(BOOT)` (17).
- A file can only use a function from a later file inside a function. Opened straight from `src/index.html` each file runs on its own, so a statement that runs at load (an event listener handed a function, say) must name functions from its own file or an earlier one. That is why How to play's pointer listeners live in `24-how-play-along.js`, next to the handlers they call.
- `26-test-hooks.js` wraps `drawBot` for the judge's robot log, so it loads after everything that draws; `27-start.js` starts the game, so it is last.

When a file is split, the pieces keep their order (so a split never moves a statement that runs at load past something it needs), and `src/index.html` lists the new files where the old one was. `node tools/build.mjs` compiles the joined script before it writes anything, and `npm run lint` checks the joined script, so a name used before it exists shows up straight away.

## Drawing

### World units

Every page is laid out in world units: a 1600 by 900 frame centred on (0, 0), or 900 by 1500 when the screen is taller than it is wide. `K` is how many screen pixels one world unit takes, worked out in `resize()`. Layout code picks the right number for each shape with `P2(landscape, portrait)`, so one page definition covers phones and widescreens.

### Pages are built from parts

Each page is an object with a `build(a)` function. Build does not draw directly. It hands the renderer a list of parts:

- `a.at(depth, draw)` for scenery
- `a.prop(name, depth, geometry, draw)` for named parts that a transition might want to hide, move or draw itself (each letter of a title is a prop)
- `a.hero(...)` for the one thing you press to go on: the robot, the chip, the result check, the gold stop, the settings knob
- `a.hit(id, x, y, w, h)` to register a clickable box
- `a.q(key, default)` to read what a page change asks of it this frame (hold the robot to a pose, squash a stop...), `a.intro(name)` for how far a part has come in, and `a.t` for the page's own time

The renderer sorts the parts by depth and draws them. Depth also gives a little parallax: as the pointer moves, parts at different depths shift by different amounts. Because pages are just lists of named parts, transitions can borrow pieces of them. The leap to Levels, for example, takes the robot off both pages and draws it itself as it jumps from one to the other.

### The robot

`drawBot(x, y, size, pose)` draws the robot from a pose object: lift, turn, squash and stretch, crouch, each foot's position, where it is looking, blinks, lids, the antenna, and so on. Animation never draws the robot directly; it only works out a pose. Whatever the pose, the robot keeps the same size, proportions and anchor points (its feet on the ground point, the eye centre from `botEye` and `botPupil`, the body box from `botMetrics`), so page changes can place it exactly and the judge's robot log (the `drawBot` wrapper in `26-test-hooks.js`) reads the same numbers.

It is drawn to look made by hand, and to stay clean at every size, from a speck on the Levels map to the whole screen in the dive:

- One ink shape: a rounded square with one big white eye and a black pupil. No screen panel, glow, highlight or sparkle, and nothing on its front but the eye.
- One line weight: the legs, the feet and the antenna are the same round-ended stroke (a tenth of its size). Each foot is drawn with the leg's own stroke, so the ankle is one round join, and the sole sits on the floor.
- The ball on its antenna is its one lamp: it lights in a sensor's colour while that sensor sees something, and on the title it also shows how the wiring is.
- Dust is a puff to each side on a landing and a short trail in a slide, in the robot's own colour.

The chip it boots out of on the way into the Test (`botBox`) is the same rounded square.

It never uses signs (no "!", "?", stars, z's or crossed-out eyes). Feelings are acted with the body and the eye. The eye has lids in the body's own colour: `squint` narrows it, `happy` smiles it from below (the pupil sinks out of sight), and a dizzy robot's lids droop while its pupil rolls slowly round (eased in and out per robot, `dazeOf`, so it never snaps). `open` makes the whole eye bigger and `pupil` the pupil smaller, which together read as alarm. A blink squashes the eye shut, quick to close and slower to open.

The motion helpers in `03-robot.js` keep all of it smooth:

- `gait` plants each foot on the ground while the body moves, with a short flight phase, so feet never slide. A foot leaves and meets the floor at the speed the floor is moving under it, and the body bobs on one smooth wave, so there is no jolt at either end of a step
- `jumpY` gives jumps a slight hang at the top
- `landing` gives the squash and the crouch when it lands
- `follow` eases the eyes toward where they want to look on a critically damped spring: they set off gently and settle without overshooting, so a new target never makes the eye jerk
- `sprung` hangs the antenna on a damped spring: it lags behind the body, swings a little past and settles, leaning back as the body rises and whipping forward as it lands. The body's speed is smoothed over a few frames, so an uneven frame can't make it twitch
- `idlePose` keeps a standing robot alive: it breathes, blinks and now and then hops on its toes. The hop is one chain of smooth curves (sink, spring up stretched, tuck, land soft), with the stretch following its speed

On the title, `homeReactions` (in `06-home-runner.js`) adds the robot's reactions on top of its pose, so the page changes that borrow its pose get them too. When its spike plug pops out it jumps, startled, eye wide and pupil small, then tilts its head and squints up at the loose plug (if it was in the air at the time, it only flinches). When it is fixed it gives a happy bounce with its eye smiling.

### One gravity

Every jump uses the same gravity (`GRAV` in `05-test-run.js`), worked out from how high a hop goes and how long it takes. A leap goes higher, so it is in the air longer and covers more ground. Rather than float, the robot speeds up into a leap (the planner ramps its speed over the steps before it) and slows down again after landing. Within a lap, speed changes smoothly: each segment of the plan has a start and end speed, and `segH` and `segT` convert between time and distance along it. The title screen's robot follows the same rule. Steps are short and quick (four steps per hop), because the robot's legs are short.

### No snapping

Each part of a run (a stretch of running, a jump, a slide, a crash, getting back up) has its own pose code, so each handover between them has to line up. A jump ends exactly where the running that follows it starts: the feet reach for the spots they will plant on, the stretch rounds off as it touches down, and the landing is worked out on top of the same stride the next stretch uses. A crash is a hard cut by nature, so `easeCut` blends over its first few frames from the last pose before it, and the same when the robot gets back up. A crash into a bar is followed by a low scuttle under it rather than a jump through it. The title robot does the same.

Combos and late moves add handovers the single things never had, and they are covered the same way. A move that starts straight out of another (or out of a scramble), with no running between, eases over from the last one's pose (its segment has a `cut`, and `easeCut` blends from the pose as it was shown, which may itself still be easing). Each stretch of plain running knows the move it follows and the move it leads to (`from` and `to` on the segment), so a landing carries on across all its short steps, and the crouch before a jump starts as early as the running allows.

`tests/motion.test.mjs` holds this in place. It samples every part of the pose 240 times a second, through every move and every kind of crash, and fails if any of it jumps from one sample to the next. It also runs every pair, and every single thing, with every one of the sixteen combos.

The rest of the screen follows the same rule: nothing switches from one frame to the next unless it is meant to (a hard landing, a crash). The tools for it live in `03-robot.js`:

- `ease1(id, target, w)`: a number on a critically damped spring. It sets off gently and settles without overshooting, so a change never starts with a jump in speed. Lights, highlights and pills use it (with a little overshoot where something should pop).
- `swap(id, value)` and `swapText`: remember what a value was before it changed, so old words slide up and fade while the new ones rise in, and a mark that goes away fades rather than vanishing.

In the robot brain on the Test page the words roll over like reels, each rule's light fades up and down on its own spring, and the tiles fill and empty slowly enough that no frame jumps. How to play eases every light, pin and rule the same way. Page changes that draw the new page their own way hand over cleanly: one that leaves some of the page's parts out names them (`postIn`), and they fade in once it lands; one that holds the title robot to a pose of its own does it with a strength (`hold`) that eases in and out. Rooms and How to play are put away by the game's own clock, so a slow frame cannot cut their exit short.

`tests/smooth.test.mjs` films the brain through a crash, the rewind into the Mind, the way back out to the title, and the title's Wiring panel through the plug coming loose and being fixed, and fails on any frame that changes far more than the frames around it.

## Page changes

A transition is an object (the format is described at the top of `14-transitions.js`). When you move between pages, `20-director.js`:

1. picks the transition that fits the move with `pick()`
2. draws both pages into off-screen canvases, leaving out any parts the transition will draw itself
3. calls the transition's `setup` once, then its `draw(t)` every frame
4. makes the new page live when it ends, opens a Chapter or Ending screen if one is due, and plays any page change that was queued meanwhile

`draw(t)` depends only on `t`. Its first frame looks exactly like the old page at rest and its last frame exactly like the new page at rest, so there is never a jump at either end. That also means a transition can be slowed down, played backwards, or stepped frame by frame by the tests. Anything that needs memory, like a camera following on a spring, is worked out once in `setup` and looked up by `t`.

They all follow the same rules. The camera moves like a real camera: it speeds up, brakes and overshoots. The robot does the moving wherever it can. Every impact has a cause and a reaction: a squash, a screen jolt, a sound.

| From → to                | Transition    | What happens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| loading → Home           | `START`       | face to face: the robot's giant eye opens, the camera pulls back and it stamps; the panel springs out of its antenna, the letters roll in on reels, Start pops up                                                                                                                                                                                                                                                                                                                                                                         |
| Home or Levels → Mind    | `DIVE`        | four ways in (`DIVE_WAYS`), and never the same way twice in a row (`diveWayOf`: the four levels of a chapter take all four): 1 a blue iris and a curved, banking dive through it; 2 the lid on its head pops open and the camera drops in; 3 its antenna lamp lights in a wire's colour, you fly in and ride that wire into the chip; 4 it pulls its antenna like a slot lever and its eye spins like a reel onto the mind. Each level also changes the bend, hinge side, wire or reel length. All land with a bump as the chip lights up |
| Mind → Home or Levels    | `DIVE_OUT`    | its own move: the camera is pulled back out through the pupil, the robot flinches as you pop out of its eye, hops, lands and blinks                                                                                                                                                                                                                                                                                                                                                                                                       |
| Mind → Test              | `BOOT`        | the chip charges up, the wires fall, the chip shrinks into the robot, and it drops through the floor into the course                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Test → Mind              | `RISE`        | the drop rewound: the robot rises out of the test faster and faster, swells back into the chip, and the wires swing back into their pins                                                                                                                                                                                                                                                                                                                                                                                                  |
| Test → Levels            | `LEAP`        | the robot sprints off to the right as the camera eases along; at the test's edge it jumps the gap and front flips onto its next stop, braking in the air so its feet come straight down; the stop gives under it at the speed it lands and eases back, it squashes once with no bounce; its push slides the test away                                                                                                                                                                                                                     |
| Test → Home              | `HOMEWARD`    | the robot clocks out: it squats and springs at you, its kick drops the test page away like a sheet, and it lands on the title robot's spot with a thump                                                                                                                                                                                                                                                                                                                                                                                   |
| Home → Settings          | `SET_INS[0]`  | the robot jumps up and hangs off the menu button by its antenna; its swing pulls the bars out like drawers into the header and bands, and it sails off the left                                                                                                                                                                                                                                                                                                                                                                           |
| Mind → Settings          | `SET_INS[1]`  | the wires pull out of the chip, snap tight across and swell into the bands, each lit to its level, the chip shrinks away, and the Hints band opens out of a line                                                                                                                                                                                                                                                                                                                                                                          |
| Test → Settings          | `SET_INS[2]`  | a gap opens in the floor under the robot; it hangs a moment, drops, and the camera falls with it onto the Speed band                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Levels → Settings        | `SET_INS[3]`  | a flip board: the page turns over slat by slat from the bottom up, with Settings on the back                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Settings → any page      | `SET_OUTS[n]` | each way in has its own way back: the robot swings the drawers home into the menu button, the bands thin back into wires, the runner jumps up the floor, the board flips back                                                                                                                                                                                                                                                                                                                                                             |
| Home ↔ Levels            | `ANAGRAM`     | the letters shuffle into the other name and the new page opens out of it; the i's dot is the robot's eye, which falls and lands on its stop, or the robot curls into it                                                                                                                                                                                                                                                                                                                                                                   |
| any page, reduced motion | `WIPE`        | a calm fade: the old page fades into the new page's colour and the new page fades up out of it; nothing moves or zooms                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Home or Levels → Test    | `DASH`        | the robot gets set and sprints off; the floor streams by as the camera eases into the course camera, it crosses a start line into the blue and skids to a stop on the run's spot                                                                                                                                                                                                                                                                                                                                                          |

Every way into Settings lands the same way (the header and the bands in place, then the fills, the words, the title and the close mark), but each gets there with the thing that page is about: the title robot, the Mind's wires, the Test's floor, the Levels board. Each also has a way back of its own rather than the way in played backwards. The shared helpers at the top of `18-transition-settings.js` draw the landing (`setBody`, `setTop`, `setTimes`), so each design only has to get its parts there. They loop over however many bands there are (`SET_NB`), so a band added to the page is drawn by all eight; only the Mind's pair draw each band from a wire, and the Hints band, which has no wire, opens out of a line and shuts back into one (`setShutter`). Start over's empty band is the header's black, so every way in and out has it from the start and only its words come and go.

Tools every page change can use are in `14-transitions.js`: `riseLetters` (a title's letters rising into place one after another, each clipped to its own line; `clipLetter` draws one letter part way in or out), `drawFaded` (parts faded together as one picture, so nothing shows through anything else; `fadeParts` is the same for named parts of a page), `drawPage` (a page drawn through a matrix of your own), and `pageM` and `zoomAt` (the matrices for that).

`reverse(tr, name, o)` (used by `RISE`) plays a way in backwards at a speed of its own through each part: `o.tail` seconds of the way in's settle at double speed (so a way back starts moving at once), `o.slow` parts at their own speed, and an ease into its last frame. The forward run keeps its own state and its own idea of its length as `s.f`.

If the device asks for reduced motion, every page change becomes a quick fade instead (`WIPE`), and screen shake is off. The opening fades the title up out of the dark in its own way, nothing moving.

### The opening

`START` (`19-transition-start.js`) is the first thing anyone sees, so it does more than the others. It starts with the camera right up against the robot (`stFaceZoom` works out how close, so its dark face covers the whole screen and the dark the game loads on is its face). Its eye opens and finds you, the camera pulls straight back to show it alone on its floor, and it stamps. The title then builds itself out of that stamp: the Wiring panel springs out of the robot's antenna, the tags slide in and the four wires snap into the chip (the robot's lamp comes on as the last goes in), the letters of Rewire roll in on reels and land one after another, the dot on the i lands shut and opens into its eye, the lines under the title roll up into their places, and Start and How to play pop up like keys let go.

It draws the title itself (`drawsB`): one build of the page a frame, with the robot's pose and the panel's build-in passed as params (`hold`, `pose`, `rv`, `tags`, `wake`, `lamp`, `lights`, `ant`, `iLid`), each part drawn through the camera or brought in its own way. So the opening and the page can never disagree about where anything is, and its last frame is the page at rest. Before it starts, `homeOpen` puts the title in the state it will be left in: a fresh course, every wire in, the title's own opening skipped (`HM.built`), and the robot set to get going a moment after it lands. The page's HTML comes in while it lands rather than after it (`handAt`: the links drop in, `trHanding()` in `20-director.js`). A click or any key while it plays hurries it to its end (`skipTr`: the rest plays out in a third of a second, carrying on from the speed it was going).

### Judging the motion

Smoothness is checked by numbers, not only by eye. `npm run judge` (`tools/judge.mjs`, `tools/judge-lib.mjs`) plays every page change frame by frame at several screen sizes, reads each frame back from the canvas, logs every robot drawn (the test build wraps `drawBot`), and scores what makes motion feel bad: a jump at either end beyond what the live page does anyway, a single-frame pop, a flash (most of the screen swapping light and dark within three frames), a hard start or stop, a slow start, a dead tail, a lull, a hitch (a frame that stops dead or leaps ahead), a robot that teleports or pops in. Frames on the run's own impact sounds (a thud, a crack, a clunk, a pop) are the hit itself and don't count as pops. `npm run soak` (`tools/soak.mjs`) does the same for page changes played the way a player hits them, one after another, at random screen shapes from a small phone to an ultrawide, from random levels and wirings, with random waits so moves land mid-jump, mid-crash and mid-intro; it writes every run under the bar to a report with the walk that led to it, and `tools/replay.mjs` replays one. Transitions with a way per chapter are judged per way: `node tools/judge.mjs dive@ch3:0:1` plays the dive on a chapter 3 level from Home, and the soak counts each way on its own (`dive@ch1` to `dive@ch4`).

### The transition bench

`node tools/build.mjs --bench` makes `dist/rewire.bench.html`: the game with a tab on the edge of the screen (`26-bench.js`, `bench.css`). The tab has a robot's eye in it: the eye watches a run go by, shuts halfway while a run is held, and smiles when one is done. It slides out to show what is playing, and tucks back in when nothing is. Drag it up or down either side; let go and it snaps to the nearer edge, clear of the game's own buttons. Click it, or press `B`, and the bench unfolds beside it: the picker (click it for the patch bay, every transition by the page it starts on and the page it goes to), play and hold, a track to scrub with the run's sound cues marked on it and the frame you are on, speed, replay, loop, play them all, and how smoothly the last run went (frames a second, and drops over 25 ms). Picking a run dips the screen to ink, sets its first page at rest, and plays it. While a run plays the bench folds down to its track. Runs start, wait and loop on real time, so a slow speed only slows the runs themselves. Keys: `B` opens and closes, `Esc` closes, `[` `]` pick, space or `K` holds and plays, `,` `.` step (Shift for ten; stepping back after a run picks it up from its last frame), `R` replays, `O` loops, `A` plays them all, `V` changes speed.

The bench hooks into the director through one small object, `TRH` in `20-director.js` (hold a run still, play slower, hear when a run ends and when a frame is done). In the game itself those hooks are never set. The bench is never in `dist/rewire.html`.

### Rooms coming and going

How to play and the Lab, Progress, Learn, Chapter and Ending screens are HTML, but none of them just slides in. Each has a way in and a different way out of its own (`24-room-moves.js`), made out of what is on the page under it, and the robot is in every one:

| Room        | In                                                                                                                  | Out                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| How to play | the robot jumps, hooks the bottom of the Wiring panel with its antenna and pulls it down like a projector screen    | the screen is let go and snaps back up into the panel; the robot, standing under it, ducks as it goes over |
| Progress    | the robot stamps and the floor shoots up like a scoreboard, carrying it off the top; the rows flip in, numbers roll | the board drops back down with a thud, and the robot falls in after it onto its spot                       |
| Learn       | the robot hops, the landing wakes the eye on the i of Rewire, and the eye opens wide into the room                  | the eye blinks shut right across the screen, and the shut eye shrinks back into the i                      |
| Lab         | the robot stamps, the page splits under it and slides apart like two doors, and it drops through                    | the doors slam shut and the robot springs back up out of the floor onto its spot                           |
| Chapter     | the chip on the Mind page flips over, and its back is the chapter's card                                            | the card shrinks to a cartridge and slots back into the chip                                               |
| Ending      | the robot sprints a lap back over every stop, and its wake spreads out into the ending                              | it drops back onto its stop, and the landing blasts the ending away                                        |

A move is an object like a page change: `setup(dir)` works out where things are (the panel, the floor, the eye, the chip), and then everything depends on the move's time alone, so it can be stepped and filmed. Each frame `page()` says which parts the page leaves out because the move draws them itself (the floor that goes up, the panel that stretches), and `draw()` draws under the room on the main canvas, over it on a canvas of its own (`#roomfx`), and gives the room its shape: a CSS `clip-path` in screen pixels, worked out from the same numbers as the drawing, so the HTML and the canvas line up. The robot is always the page's own (`rmBot`), eased into the move's pose by a weight that starts and ends at 0, so it never jumps; while a move has it, the page draws its own see-through, so its eye and antenna keep going underneath. Moves only touch the robot on the title and on Levels; over another page (a room opened by its key) the same move plays without it.

Opening takes 0.8 to 0.9 s and closing 0.6 s. Esc, or a click, while a room is still opening plays the opening back from wherever it got to. A room asked for while another is on its way out waits for it, and keys are ignored meanwhile, so a second Esc does not carry on into Settings. When a room closes, the keyboard goes back to what had it before. With reduced motion every move is a quick fade.

A room's own rows come in once its move has made room for them (`--land`). They are CSS animations (`rooms.css`), held and stepped on the game's clock (`rmAnims`), so they keep time with the move, step with the tests, and go back with it. On Progress and the Chapter card they flip down like a split-flap board, the Progress badges too. Numbers (Progress, and the Ending's totals) roll in on reels (see Reels, below): in a room, give a number `data-count` and it rolls in once its row is in.

### Reels

The slot-machine feel shows up in five places: the rule on the title's Wiring panel, the combo's two reels on the Mind, the Lab's combo, the hint (the words in its label, and its third star rolling to empty), and the numbers in Progress and the Ending. Every reel but the Lab's (a one-off CSS roll on a button) comes from `23-reels.js`, so they all roll the same way: a value spins through a window, runs a touch past and settles back.

- **On the canvas**, `drawReel(x, y, w, h, pos, n, draw, o)` draws a reel's window showing entry `pos` of a list of `n` (a fraction while it rolls); `draw(k)` draws entry `k`. By default the entries are a window apart, the next one waits below and rolls up, and entries off the middle are squeezed like a drum (the title's reels). The combo's reels pass `{ step, down: true, drum: 0, fade: 0.7, clip: false }`: moves come down from above and the ones either side peek in, faded, inside its own rounded window. `reelRoll(a, steps, t0, d)` gives a reel's place as it rolls `steps` entries on from `a`, and `reelLand(u)` is the landing ease for a reel going from one place to another (the combo).
- **In HTML**, a reel is a strip of digits behind a window one digit tall. `reelsRun(el, strips, { at, end, where, move })` keeps strips rolling on the game's clock: `where(i, t)` is where strip `i` is, in digits, `t` seconds in, and `move(rows)` the transform for it. `tickReels`, once a frame from `tick`, moves every set on and forgets the ones that have landed or left the page, so reels step with the tests and a slow frame can't skip a landing. `reels(el, n)` is the one most screens want: it swaps an element's text for one reel per digit that spin up and stop left to right, and keeps the number itself in the element, hidden, for screen readers.

## The robot's brain

The wiring is a program, and the game shows it as one. Each sensor is a rule: `if spike → hop()`. On the Mind page, the program sits above the chip and changes as you plug wires in. A rule flashes when you change it, the wire you have picked up is lit, and the rule that crashed on the last test is marked red.

On the Test page the same program runs, one thing on the course at a time, through four steps:

1. **Sense**: the robot sees something coming.
2. **Check**: it goes down its rules in order, asking "is it a spike? a bar? a gap?", until one matches.
3. **Act**: it runs the move that rule is plugged into, or does nothing if the wire is loose.
4. **Result**: it gets past, or it crashes, and the panel says why.

`brainAt(P, c)` works out which step the brain is on from the same lap plan the robot moves by (`P`) and the time in the lap (`c`), so the panel and the robot can never disagree. Slow the test down and the brain slows with it. It also gives the times each step of the thing starts (`T`: sense, check, the match, the result, the end of the result), and between things the thing it last dealt with (`prev`). The timings are in `BRAIN`: the brain senses a thing in time to check every rule above the one that matches (`step` each) and still decide a little before the robot moves (`lead`). On levels with hidden pin labels the rule shows `pin 2 ?` until a test reveals what that pin does; the chip then rolls over to the move, like a reel.

`drawBrain` draws it as one plain line that says what the robot is doing right now, with the program beside it (`brainGeo` lays it out: the program down the right on a wide screen, as four tiles along the bottom on a tall one, and left out on a phone on its side, where the line has the whole row):

```
Sees            Does
[ spike ]  →  [ hop() ]  ✓
Got past it
```

The first tile (`brainTile`) is the thing it sees, in its colour, with its name. The second (`brainMove`) is the move its rule calls, white on ink, with its picture. Then the mark (`brainMark`, a check or a cross) and, under the line, why in a few words (`brainWhy`: "Got past it", "Nothing plugged in", "Ducked into the spike", "Hop is burnt out"). Each thing on the course plays out as one beat, timed off the robot:

1. **Sense**: the thing rolls into the first tile like a reel; the move's tile, the mark and the why roll away.
2. **Check**: a light goes down the program (`brainList`), each rule lighting white as it is asked, until it gets to the rule for that thing.
3. **Act**: that rule's move rolls into the second tile, which dips as the move starts (`pressDip`); its picture acts the move out in step with the robot (`brainAct` reads where the robot is in its move off the plan, the same way its pose is worked out, and `moveAct` draws it). The rule's row in the program goes ink.
4. **Result**: the check or cross pops on and the why rolls in. A crash turns the move's tile and its rule's row red and knocks the tile.

Between things the line keeps the last result. Before the first thing of a run (or a lap) it is empty, never what happened last time. Once the run is over (`brainShow`) it shows the verdict, worked out the same way as the dock's: a clean run ends on the last thing with "Clean run", and a crash on the first thing it crashed on. So the line, the result disc and the dock always tell the same story. `brainSays` gives the line in words, and the test hooks read it (`demo.brain().says`). Everything eases (lights and fills are springs, slow enough that nothing switches in a frame), and every word is at least about 12 CSS pixels.

A rule can call the combo instead of a move (`if bar → combo()`). Then the move's tile shows the combo's two moves side by side (`brainCombo`), and Act runs in two parts: `brainAt` returns `sub` 0 until the robot reaches the second step (`q.t2` in the plan) and 1 after. The step it is on lights white and acts its move out. A burnt step is red and struck through, and a step that crashes turns red.

### The combo on the Mind page

On a level with a `combo`, `mindGeo()` gives the chip five pins (Combo is pin 4, counting from 0, the constant `COMBO`) and a cartridge under it (`fnGeo`): `function combo()` over two reels, first move on the left. `drawFnCart` draws it from inside `drawChip`, behind the chip, sliding out with the pin labels; every page change that fades the labels (Boot, Rise, the Settings ways in and out) therefore tucks it back into the chip with no extra code. Each reel is a strip of the four moves behind a window. Its place is a number of moves worked out from when the roll started (`reelAt`), so a frame drawn twice looks the same, and `drawReel` draws it with the moves coming down from above and the ones either side fading at the window's edges. `rollReel(k, dir)` sets the move, rolls the strip on by one, or by a full turn and one when it was standing still, with `reelLand` so it slows, overshoots a touch and settles, and schedules a ratchet click for every move that passes the window and a clunk as it lands. `reelSync` snaps the reels to `game.combo` when something else set it (a new level, learning). Taps hit `reel0` and `reel1`, and Q and W roll them from the keyboard.

## A test run

When you press Run test, `newTestRun` takes a snapshot of the level, the wiring and the combo. From then on, everything about that run comes from `plan()` in `05-test-run.js`:

- The lap is fourteen hops long, with the three obstacles at hops 2, 7 and 11 (2, 6.5 and 10.5 on a course with a pair, so the pair's second thing and the moves after it still fit).
- For each obstacle it looks up the wire for that sensor, the move on that pin (or, on the Combo pin, the combo's two moves), and whether the move beats the obstacle (`BEATS` in `04-game.js`).
- It lays out the whole lap as a list of segments: plain hops, each move, a crash at the exact point of contact, and the scramble back up. A crash always has something to hit: a hop or leap at a bar takes off just short of it and flies into its edge (it can't get over), a bug jumps up to wherever the robot is, and a hop at a hole comes down just shy of the far side and drops in.

### Pairs and combos

A level's `course` is three entries, each a thing (`'bar'`) or a pair (`'bar+spike'`, from `PAIRS` in `04-game.js`). A level with `combo: [1, 0]` (move numbers: 0 hop, 1 duck, 2 leap, 3 zap) has the Combo pin, and that is the combo it ships with; `game.combo` holds it as the player writes it. The plan has two levels:

- `P.slots`: one per course entry, judged as one thing. `{ k, s, type, si, w, pair, combo, steps, burnt, mv, ok, bad, tA, ta, t2, tr, xm, xe, parts }`. `type` is what the sensor sees (the first thing), `steps` the moves it will do (one, or the combo's two; null for nothing), `ok` whether it got through all of it, `bad` the part it crashed at, `tA` when it meets the first thing, `ta` when it first acts (the brain has decided by then), `t2` when the combo's second step starts, `tr` when it is judged (the crash, or the end of its last move), `xm` where a stage draws its mark under the floor.
- `P.parts`: what the robot really meets, in order. A single thing is one part; a pair is two, the second one `gapOf(a, b)` hops behind the first (just far enough that the second move starts as the first one ends, and never so close the two things touch, so the gap is wider on a phone, where a hop is narrower); a combo on a single thing adds a third kind, its second move on open floor (`ghost`). Each part has its own move (`mv`), position (`x`), `ok`, `tr`, and for zaps the time the beam fires (`zt`), and a bug that was zapped in time keeps it as `tz`. `P.things` is the parts with a thing (what gets drawn), `P.zaps` the parts that zap (what fires a beam).

Every part is judged by what really happens. A move starts where it would for its own thing, but never before the robot is free, so a combo's second move starts the moment the first ends. Then:

- a move that is wrong for its thing crashes there, the same as on a single thing
- a move that starts late is checked against its thing: a hop or leap must keep its feet over the spike (`clearsSpike`), a leap must take off before the hole and land past it, a duck must be down before the bar, and a zap must fire before the bug is near enough to jump
- a move that is still going when it reaches the next thing runs into that thing (`zoneOf`): a leap over a spike with a bar right behind it comes down on the bar, a leap onto a bug gets caught. The next thing is marked as hit `by` that move
- a crash cuts the rest of its combo short, and the scramble afterwards takes the robot past the rest of its pair too: off the first thing the usual way, then on over the second one

So no pair can be cleared with one move, and each is cleared by its own two moves in order: `tools/check-levels.mjs` tries every combo on every pair and prints which ones work. `crashWhy(q)` turns a slot's `bad` part into the words the dock and the Lab use ("It got past the bar, but the spike right behind it needs a move of its own.").

`runnerPose(t)` then reads the robot's pose at any time `t` straight off that plan, and `trackTest()` marks each obstacle as the runner reaches it. Since the motion and the judging read the same plan, a crash always happens at the obstacle it was judged at. Plans are cached by level and wiring, so this costs nothing per frame.

### One pass, at one speed

A test run goes once (`once` on the run). Its clock (`lapT`) starts from wherever the robot stands when it sets off (`holdT`, set by the page change that brought it in) and runs straight on: there is no lap to come round again. The run plays at one steady speed from start to end: nothing slows time down, freezes it on a crash or puts bars across the screen.

- The robot runs the course, meets each thing, and stops at the end (`endOf`: the first stretch of plain running past the last thing, and past any crash and scramble, so after a crash it carries on to the end first). It brakes, stands, and either turns to you and hops for joy now and then (a clean run) or looks back at what it hit.
- The result lands only when the run is over (`overC`): the robot has stopped and stood a beat, and the camera is back on the whole course. Then the verdict is given, the result disc draws its big check or cross, the stars stamp in, and the dock says what happened. Each thing's own result is on the course as it goes (below), and in the disc's score.
- The result disc (`drawCheck`, `drawRing` in `08-page-test.js`) is the page's hero, by the title. While the run goes it keeps score: a slot for each thing on the course, the one the robot is heading for drawn full, each one it has got to turned into a check or a cross. When the verdict lands the slots shrink away and a green disc with a check (clean) or a red one with a cross (crash) swells out of the middle, the mark drawn in like a pen stroke.
- A run shown again long after it started (an old run on a page you come back to) counts the things it has already passed as met (`trackTest`), so it can never be called clean while its brain and its course show a crash.
- Then the page waits. **Run again** in the dock (`runAgain`) sends the robot back to the start and runs the same test again; it is a replay, so it does not count as another test.

### The way back: Run again

Going round again is never a cut, and the robot never runs back: it rewinds to the start as its own wire. `startBack` works out the whole move once, from where the robot stopped to the start spot (`startSpot`: a plain stride near the start, on screen, the same spot the dash stops on), and `backPose` plays it in a little over a second, click to setting off:

- It powers down where it stopped: its eye rolls up and shuts, the antenna goes in, its legs fold so it sits on the floor, and its body rounds into a reel of wire (`round` and `coil` on its pose; `drawBot` rounds the corners and the Test page's `drawCoil` cuts a groove that winds in to the middle).
- A plug grows out of the middle of the reel and zips back along the floor, pulling the wire after it. The reel spins as it pays the wire out and shrinks to nothing (`size`), so for a moment the robot is all wire. The wire rides over the spikes and bugs (`wireRide`, a smooth hump over each), under the bar and straight across a gap, and each thing springs back up as new once the end of the wire has gone by (`thingFx`), so the course resets from the end back to the start behind it.
- At the start spot the plug is wound up first, and the wire winds itself into a reel there, quicker than it left, so it snaps home with a squash. The reel squares up into the body as its groove winds in tight, the legs spring it up onto its feet in a little hop, the antenna springs out, the eye opens looking up and comes down to the course, and it gets set and goes, all in the pose `holdPose` has as it sets off, so there is no stop before the run.

Coming back to the Test from Settings starts the run again from the beginning (`runFromStart`, called by `startTr` before the way back reads where the robot is): the robot comes down on its start spot, stands a beat and goes.

### Results on the course

There are no marks under the floor. Each thing shows how the robot got on with it, on the thing itself (`thingFx` says what has become of it, `drawThing` draws it):

- **Got past**: the thing settles out of the way. The spike's top bends over like a bent nail, the bar swings up on its post, a step rises in the far side of the hole, the bug is zapped flat with its eyes shut.
- **Crashed into**: the thing keeps the dent and the robot's white scuff. The spike's tip is knocked off and it leans back, the bar hangs crooked with a bite out of its end, the hole's far lip is chipped with scrapes down the wall, the bug has a scuff across its back.

The Lab, Chapter and Ending stages and the Eye's replay draw things without results, as the run plays them.

### The course camera

The Test page films the run with its own camera (`courseCam` in `08-page-test.js`), not by zooming the whole page. Only the course parts (floor, things, robot) are drawn through it with `withCam`; the brain panel and the title stay put. It moves like a calm camera operator: `camTrack` works out its zoom and aim for the whole run once per plan (from where the robot sets off), and every frame just looks it up.

- How close it may be at each moment: close enough to see the robot well, but never so close that the top of a jump reaches the brain panel.
- Jumps closer together than `CAM_HOLD` (2.4 lap seconds) are filmed from one wider view: the dips between them are joined, so it never goes in and out again between two close jumps. After the last thing it stays as wide as it was.
- No zoom change is faster than `CAM_V` (0.26 a lap second): a dip is reached in good time and left slowly. Then it is eased twice over, so its speed changes smoothly too, and the flat stretch around each dip is wider than the easing, so the easing can never take it closer than it may be.
- It pans with the robot's place smoothed over most of a second, a little ahead of it, so a crash knocking the robot back never jolts it. Near either end of the course it slows into the end rather than stopping dead.
- It comes in over 2.2 seconds once the robot has landed (`CAM_IN`), and eases out to the whole course over `CAM_OUT` after the last thing, so the result lands on the whole course and every page change finds it wide. Leaving the page mid-run, it pulls back out.
- Learning runs and reduced motion keep it wide.

`tests/camera.test.mjs` films a run frame by frame at three screen sizes and checks it lands wide, comes in, keeps the robot clear of the brain panel, never changes zoom faster than 0.8 a second (with smooth changes of speed and pan), and is wide when the result lands; and that a crash has no punch in and no change of pace. It also checks Run again: wide while the robot powers down, then in on its spot as slowly as ever. `tests/run-once.test.mjs` checks one pass and the wait, Run again and the way back as wire (powered down into a reel where it stopped, the plug only ever heading home, the reel at the start only growing, the course reset, no wire left behind), Settings starting the run again, and learning going back between laps.

The Lab, Chapter and Ending screens reuse all of this through `drawStage` in `23-rooms.js`. It swaps in a run and a canvas of its own and calls the same `plan` and `runnerPose`, so every robot in the game moves the same way.

### Training

"Let it learn" runs the same course lap after lap, on purpose. After each lap with a crash in it, every wire that crashed is moved to a pin it has not tried for that sensor yet, and wires that worked stay where they are. Then the robot rewinds to the start the same way as Run again, and goes again. A clean lap ends it, and it gives up after fourteen. This is trial-and-error search, the simplest form of learning from feedback, and the player watches it converge.

## Sound

There are no audio files. `13-sound.js` builds every sound when it plays, from Web Audio oscillators and filtered noise: `osc()` for tones and sweeps, `nz()` for noise bursts, through one master bus whose volume is the Sound setting. Each effect (`tick`, `clunk`, `whoosh`, `twang`, and so on) is a short function of start time and options. Audio starts on the first click or key press, as browsers require.

## The hint

The hint lives in a small ink tab on the side edge of the Mind (`HINT.tv`, `ty`, `tw`: how far out, its top, its width, all springs), with the robot's eye at its inner end. It always waits there, a 20 px sliver with its eye half shut. When you seem stuck (`hintWhy`: nothing changed for `HINT_STALL`, back from a crash, or more to fix after a hint) it slides out to show the whole eye, open. Point at it (or tap it once on a touch screen) and it slides further out with **Hint?**. Only a click lets the eye out: it pops out of the socket as an eyeball of its own (`#hintFly`, `HINT.fly`), flies its guide (round the plug's tip, on to the pin), waits by the pin with one short line (`hintPhase` 'say', `hintHold`), then arcs home and docks (`HINT.ret`, `a.dockT`), and the tab keeps the line. Out of use there is no eye floating about, only the tab. The tab finds a slot on the right edge (else the left) clear of everything you press, with room for the widest line it may need (`hintFind`, `hintReserve`), so opening never moves it; in How to play it hangs on the stage's side instead (`hintEdges`), cut off at that edge with a clip path. With reduced motion the eye never leaves the tab. `21-hint.js` is the control (when it offers, what it says, what a click does, where it floats, keys) and `21-hint-show.js` is what it draws. `hint.css` styles both.

**When it offers** (`hintWhy`): on the Mind, once nothing has changed for `HINT_STALL` (10 s) and the wiring is wrong, or straight away when you come back from a crash (`game.flag`), or when you have just done what it said and there is more to fix (`HINT.next`); in How to play, when `howHintOffer` says you have stalled on a step or just crashed. Moving a wire yourself, changing page or putting it away by hand starts the wait again. Nowhere else: the Test page is the robot's, and the title, Levels and Settings have nothing to hint, so it never shows there.

**What it says.** `hintSolve` finds the closest wiring (and combo) that gets the course through, asking the game's own planner, and `hintFix` picks what to change first: the move that leaves the fewest wires wrong without knocking another one out of place (dropping a plug on a taken pin swaps the two, the way `plugInto` does, so a swap is one move), then the wire that crashed, then the first one the robot meets. `hintWhat` names the situation and `hintWords` says it in one short line, in plain words, without repeating what the screen already shows (each wire's pin is in the program, the level's own hint is in the dock):

| Situation (`hintWhat`)                               | The hint                          | The answer (`hintAnswer`) |
| ---------------------------------------------------- | --------------------------------- | ------------------------- |
| two wires on the course in each other’s pins         | Spike and Bar are swapped         | Spike → Hop               |
| a wire out that needs a pin                          | Plug Gap into Leap                | Gap → Leap                |
| the same, with the labels burnt off                  | Plug Gap into the pin that leaps  | Gap → top pin             |
| in a pin that can’t get past its thing               | Duck can’t clear a spike          | Spike → Hop               |
| the same, with the label burnt off                   | Bar is in a pin that can’t duck   | Bar → 4th pin             |
| fine, but in the pin another wire needs (no sharing) | Gap needs Leap. Spike is in it    | Spike → Hop               |
| a thing with another right behind it                 | Bar has a spike right after it    | Bar → Combo               |
| a pin it can share with a wire that stays            | (any of the above)                | Spike → Leap, with Gap    |
| the combo’s moves the wrong way round                | Combo is backwards                | Combo: Hop, then Duck     |
| a combo step on a burnt move                         | Hop is burnt. Combo still uses it | Second move: Leap         |
| a combo step that can’t get past its thing           | Second move can’t clear the spike | Second move: Hop          |
| a first move that carries it into the next thing     | Leap lands it on the bar          | First move: Hop           |
| all right                                            | Looks right. Run it               | (a click puts it away)    |

`demo.hint.words(L, wire, combo)` gives the line and the answer for any wiring, which is how the tests check every level.

**A click** (`hintPress`, or E) opens a hint, `HINT.act`, and the eye guides you there (`hintGuide`). `hintAimNow` says, on screen, what it is about: the thing to circle (`c`, `rx`, `ry`: the plug's tip, a combo reel, How to play's tag or Run) and where it goes next (`to`: the pin). The plug's tip is exactly where the plug is drawn: `hintPlugW` reads the end of the wire from `cablePts` in `07-page-mind.js`, the same point `demo.plugScreen` gives; in How to play `24-how-draw.js` keeps `how.tips` up to date as it draws each plug's head. `hintRouteOf` builds the route: a curve from where the eye was that meets the ring along it, one turn and a bit round the plug (so it leaves heading for the pin), then a curve into the pin from the left, the way a plug goes in. The eye moves along it at an even pace, eased at both ends, that slows down round the plug (the ring counts three times over in `cw`), so the whole trip takes 1.1 to 2.3 s. As it goes round it draws a clean ring (white over an ink edge), leaves a short dotted trail on the way to the pin that catches up once it is there, and a ring pops round the pin. Then it springs over to a free spot beside the pin and its label pops out with the line. Its pupil looks where it is going, then at the pin. The wire it means wiggles (`hintWig(i)`: `cablePts` adds it to the wire's middle points, and it is 0 for every other wire). A combo step gets a ring round its reel (round both, when they are the wrong way round); "Looks right" sends it next to Run.

**A second click is the answer** (`hintGiveAnswer`): the line rolls over to the fix and, on the Mind, a dotted path runs from the plug's tip to the right pin (`hintPathOf`, drawn on `#hintFx`, a layer over the page) with a ghost of the plug waiting in the pin; the guide's rings step back for it. A combo step gets a ghost of its reel rolling to the right move (both reels, for "Combo: Hop, then Duck", and it stays up while you roll the second). A third click or Esc puts it away. Changing the wiring puts it away too, except that doing what it said keeps it out: if there is more to fix it offers again straight away, and if that was all, its eye smiles and the tab tucks back in (`HINT.byeT`).

**The answer costs the star bonus.** Stars are for tests: three for the fewest possible. Seeing the answer means you did not find it yourself, so `starsFor` in `04-game.js` takes the lower of its usual count and `hintCap(L)`, which is 2 once that level's answer has been seen. While a level's hint is open its label shows the stars a clean run would get; when the answer costs one, the third star rolls over to empty like a reel. `fwd` in `20-director.js` calls `hintPassed(L)` when the level is passed, which clears it for the next try. Start over calls `hintReset()`. How to play's hints cost nothing.

**It keeps out of the way.** `hintKeepouts()` lists, in screen pixels, everything it must not cover (hard): the page's hit boxes (so every plug), the Mind's pins as far as they take a plug from, the HTML buttons, the dock, and the way the answer's path will run; and what it should rather not (soft: the program, the sensor tags, the chip, How to play's stage and line). `hintSpotNear` rings out from what it is near (the plug it means while it offers, the pin once it has guided you) and takes the closest spot where the eye and its label, with room to drift, cover nothing hard and the least of the rest (`hintFits`). It makes room for the widest its label will be (`hintReserve`: its hint and its answer), so the answer never moves it. Once there it stays while that spot is still clear. While it flies it can't be clicked (`#hint.fly`), so it never gets in the way of what it shows.

**It moves on the game clock.** `hintTick(dt)`, once a frame from `tick` in `25-loop.js`, notices what changed (`hintWatch`), places and moves it (`hintMove`: springs to its spot plus a slow drift and bob, or exactly on the guide's route while it flies), moves the eye (`hintEyeTick`: open, where it looks, its pupil and smile, its label) and paints (`hintPaint`). The eye stretches a little along the way it flies and is drawn on the button's own small canvas, only when it changes. For a page change or a room it shrinks away on the spot; when it is done it shuts its eye and drifts off the nearer side. So `demo.step` steps all of it. With reduced motion it does not drift, fly, roll, blink or wiggle: it is just in its spot, and its rings and the path are drawn at once.

**It is a real button.** `#hint` is a `<button>` with `aria-keyshortcuts="E"` and `aria-expanded`, out of the tab order while it is away. Each line is said into `#hintSay`, a polite live region. Its switch on Settings is the Hints band.

The answers seen and the switch are saved under `rewire.hint` in local storage, apart from the game's save. The changes outside its own files are small: `starsFor` in `04-game.js`, the wiggle in `cablePts` in `07-page-mind.js`, `fwd` in `20-director.js`, `startOver`, `setToggle` and the band's eye (`setHintGlyph`) in `11-page-settings.js`, the plug tips and the answer's path on How to play's stage in `24-how-draw.js`, `howHintAim` and `howHintKeep` in `24-how-to-play.js`, `tick` in `25-loop.js`, and `demo.hint` in `26-test-hooks.js` for the tests. `tests/hint.test.mjs` checks when it offers, that it drifts and looks at what it means, Hint? on hover and on a first tap, that a click flies it round the plug's tip and on to the right pin with the ring right where the plug is drawn, the line and the wiggle, the answer's path and what it costs, the combo's reels, staying off the Test page and coming at once back on the Mind, the next offer and the smile, that every level's lines are short and specific and every answer says where, that it never rests on anything you can press at six screen sizes (using the game's own hit testing, `demo.hint.pressAt`), keys and screen readers, reduced motion, that it stays off pages with nothing to hint, and that the band's eye shuts when it is switched off.

## HTML on top of the canvas

Anything that needs to be read, selected or tabbed to is real HTML:

- the **dock** (`#dock`), which is an `aria-live` region, so results and hints are read out by screen readers
- **How to play** (see below)
- the **Settings controls** (`#setUI`): one per band, laid over it (see Settings)
- the **Lab**, **Progress**, **Learn**, **Chapter** and **Ending** rooms, each with its own way in and out (see Rooms coming and going)

The canvas draws behind them, and `--cc` and `--bg` CSS variables, set from JavaScript, keep their colours matched to the page underneath.

### Widget parts

The title's Wiring panel, How to play and the robot brain are built from the same parts in `09-parts.js`, so a sensor or a move looks the same wherever it shows up:

- `sensorTag`: a sensor's label: a printed sleeve round its cable, in its colour, with its thing and name printed on it and the cable running through. It flashes white when it senses something, or red when nothing is plugged in to act on it; `dim` darkens it (the Mind's wires use it too).
- `chipBody`: the chip as a real chip: a light block with metal legs top and bottom, and a socket for each move notched into its left edge (a plug's nose goes in; an empty one shows the board behind, and one about to take a plug opens up). `moveRow`: a move printed beside its socket, its picture and name; a strip in the firing wire's colour runs in from the socket and the print turns over where it reaches (`liveStrip`).
- `plugHead`: a plug: a block in the cable's colour with a grip of two ridges, a darker boot and nose, and two metal prongs that show while it is out of a socket.
- Bits (`drawBit`, `bitRun`, `bitLost`): the little messengers that carry a signal. A bit hops out of its tag, runs along the top of the wire in small bounces and dives into the socket. If the plug is hanging loose, it runs out to the end, wobbles there wide-eyed, looks back up the wire and then down over the edge, and falls off. That is the "nothing is plugged in" rule, acted out.
- `chipEye`: the chip's one eye, which shows how the robot feels. Lids in the chip's own colour reshape it, with no signs or symbols: half shut and breathing while it sleeps, slanted under a raised brow while a wire is loose, a smiling arc when it is happy, and a drooping lid with the pupil rolling slowly round when it crashes.
- `resultMark`: how a thing went: a white check on a green disc if it got past, a white cross on a red one if it crashed (`markStroke` draws the check or the cross, and can draw it in like a pen stroke; `MARK_PTS` has their points). It is the only result mark in the game: under the title's course, on How to play's tags and course, on the Lab, Chapter and Ending stages, in the Test page's brain and its result disc, and at the end of a crashed row in the Mind's program. `markShapes` in `21-dock.js` draws it as SVG from the same points for the HTML (the Lab's result line, the Learn pictures, How to play's done line), and the First fix badge is the same check.
- Rolling lines and presses, used by the robot brain: `reelText` (a line of words that rolls over like a reel whenever it changes, the old line going up out of its window as the new one comes up, so two lines are never drawn over each other; a change that comes mid-roll carries on from where the reel is) and `pressDip` (how far a chip dips as it is pressed, and the little bounce back).
- Live parts, used by the title's Wiring panel (and some by the brain): `wirePulse` (a signal running down a wire as a bead with a light core, lighting the wire behind it), `pulseLeak` (the drops of a pulse that ran out of a loose plug), `moveRowLive` and `moveAct` (a move row whose picture acts the move out in step with the robot, given where the robot is in it), and slot-machine reels, from `23-reels.js` (see Reels).

The Mind's program is plain code in big type, `if spike → hop()`, with the thing's picture in its colour at the start of the line and nothing round the words.

### The title's Wiring panel

`drawWiringPanel()` in `06-home-wiring.js` draws the title's panel from the same state the title robot runs on (`HM`), so it can never show something the robot is not doing. It draws it one part at a time (`wpFrame`, `wpCam`, `wpRule`, `wpChip`, `wpWires` with `wpPulses`, `wpTags`), passing them one object with what they share. It holds one idea, the robot below does what the wires say, so it is only that: a tag for each sensor, a wire to a move on a plain light card, and the last rule that fired along the top, in line with the tags. No radar, no counter, no eye of its own, no chip legs. Nothing floats over the wires.

Each thing on the course plays out as one beat, timed off the robot itself:

1. The moment the robot senses a thing, its sensor's tag lights up and its picture pops (`DROP`), the same instant the light on the robot's body flashes.
2. A pulse runs down that tag's wire (`PULSE`, 0.16 s, short enough to land before the robot starts any move) and dives into the pin. The plug is shoved home and springs back (the click), the move's row lights in the wire's colour and puffs up, and the rule rolls into the header on two slot-machine reels, the thing's reel stopping first and the move's just after it (`spike → hop()`). A loose wire's reel lands on `nothing`.
3. While the move runs, its picture acts it out in step with the robot (`wpAct` works out where the robot is in its move the same way the robot's own pose does): a dot crouches, flies the hop or leap arc at the robot's height and squashes as it lands; the duck arrow folds under its bar for exactly as long as the robot slides; the bolt draws in while the robot takes aim and kicks as it zaps.
4. Then the thing lands. Cleared: the row lets go and settles with a little bounce, and the tag gives a nod. Crashed: the tag recoils, droops from its left end and dims, then shakes it off (the wire comes with it), and a plugged wire yanks its plug half out and slams it home.

A loose wire tells its own story without words: its plug hangs from its tag with its pins pointing at the floor and sways (`plugRest`); a pulse that reaches it runs out of the end and drips away (`pulseLeak`), and the plug swings, harder when the robot crashes for want of it; the pin it belongs in sits empty and dim, so you can see where it goes. The rows start dim at the start too and come on one by one as their wires go in. Plugging a wire in rolls the rule you just made into the header and sends a pulse down it to try it. The title's words, buttons and panel rise in one after another (`titleRise`) once the opening has played.

The panel also has a few moments of its own. While the wires go in, each one's bit rides its plug across and hops off into the socket. When the spike plug works loose, the panel's own camera pushes in on it (`wpCam`), holds while it pops out, and eases back; picking up a plug sends it back out at once, smoothly, so the plug stays under the pointer. When everything comes good the panel thumps and a pulse runs every wire in a wave; the line under the title turns over to Fixed. Press Start. Every hand-off eases rather than switches. The camera, shakes, thump, swings and reels are off with reduced motion. The title itself is flat: no graph paper behind it, no marks under the floor, no ring pulsing round Start.

The opening on the title is a chain of causes rather than a timeline. The robot does not set off until its last wire is in (`HWIRED`, `HGO`), and the lamp on its antenna flashes each sensor's colour as its wire goes in. The spike plug does not fall out on a timer: the robot's first hard landing jolts the panel (`jarT`), the plug wiggles in its pin (`HWIGGLE`), then pops out with sparks, and the robot jumps, startled, and squints up at it (`homeWorkLoose`, `homeReactions`). Plugging it back in gets a happy bounce. The dot of the i in Rewire is an eye of its own that watches the robot, follows a plug you are holding, and winces when the robot crashes.

### How to play

How to play is six tiny challenges on one stage, each done by you: **Sense** (tap the spike's sensor as a spike rolls up), **Wire** (plug Spike into Hop), **Run** (press Run), **Fix** (it falls in a gap: move the wire that did it and run again), **Ask** (the hint's tab on the stage's side asks Hint?: click it or press E, and its eye flies to the Bar plug's tip and on to Duck, then home; `HOW_ASK`, done in `tickHow` once the eye has docked) and **Go** (plug in Bar and Bug and run a little course; `HOW_GO`). One line over the stage says what to do, or what the wiring you just made means (`howMeans`: "Now when it sees a bar, it ducks."; `howCrashSay`: "It ducked at the gap. Move Gap’s plug."), never the mechanics. A long line shrinks to fit on one line (`howFitSay`), so the stage never moves. A step is done when you have done it (`howDone`): its line rolls over to what you got ("It sees the spike.", "Now when it sees a spike, it hops.", with a check in front), and `HOW_HOLD` (1.5 s) later the next step comes in. Nothing moves on on a timer. The last step offers the level (or Done). Skip and Esc leave at any moment, even mid-run.

It is four files: `24-how-to-play.js` (the lines, the HTML around the stage, opening, moving on and closing, and what the hint asks of it), `24-how-steps.js` (what the stage shows), `24-how-play-along.js` (your hands on it: the play state, pointer and keys, the runs) and `24-how-draw.js` (the layouts and the drawing). The stage is a canvas of its own drawn with the game's parts (`drawBot`, `drawThing`, `drawCable`, `sensorTag`, `moveRow`, `chipEye`, `resultMark`, `confetti`), and every run is planned and played by the Test page's own `plan()` and `runnerPose()`, so what it shows is exactly how the game behaves.

**One robot.** The course and the robot on it are shared by every step (`howCourse`). It stands at the start, alive (`howIdlePose`); it runs when you press Run (`playStartRun`, a run worked out once per course and wiring by `howRun`); and when it has to go again from wherever it stopped, it hops back to the start in one or two big hops, looking back where it is going (`howBackPose`), rather than appearing there. How it went shows on its body (`howReact`): a hop on the spot when you get it right, a bigger one with a happy eye for a job done, a shake of the head for the wrong tag or pin. The board answers too: the tag lights and rings, a bit runs down the wire into the pin, the rule pops up on the wire, the chip's eye squints at a wrong pin and smiles when it is right, and confetti flies out of the chip.

**What you do** (`play`). In Sense you tap a tag (or the spike); the wrong one shakes its head. In Wire you drag the plug; a held plug is pulled toward a pin it is near and every pin shows it can take it; any pin but Hop spits it back out. In Fix and Go any pin takes it and the run decides. Keys: 1 to 4 taps a tag or picks a wire, then 1 to 4 a pin, 0 pulls it out, Enter (or R, or the Run key) runs; the keys line shows once you press a key. Run is a real button placed in the course window's corner from the stage's own layout.

**Moving between steps** blends two layouts (`mixLayout`): the tags ripple over one after another, the chip pops up, the course window and its camera move, and plugs that change pins come out and round. The line's words roll up into place like a row of reels (Web Animations; off with reduced motion).

**The hint is part of it** (see The hint). `howHintOffer` offers when you have got nowhere for `HOW_STALL` (6 s) or just crashed; `howHintFor` gives the step's line and its answer ("Grab the Spike plug", then "Spike → Hop"); `howHintAim` tells the flying eye what to circle and where to go, on screen: the tag to tap, Run, or the tip of the plug to move (`howTip`, exactly where `24-how-draw.js` drew its head) and the pin it goes in. `howHintShow` says what the stage itself draws for the answer: the dotted way from the plug's tip to the pin, rings round a tag, or a ring round Run. `howHintKeep` tells the hint what it must not cover here (the answer's way too). The hint closes when the step is done or the thing it pointed at changes.

It comes in pulled down out of the title's Wiring panel by the robot, and goes back up into it (see Rooms coming and going). Opened by Start, the first level starts once it has gone. `tests/how.test.mjs` plays all five by pointer and by keys, checks each step waits until it is done and takes no wrong move, Skip and Esc, the hint's offer, line and answer, four screen shapes, and reduced motion.

## Settings

The Settings page (`11-page-settings.js`) is a black header over six full-width bands, all drawn on the canvas: Speed and Sound (drag along them), Screen shake, Big text and Hints (tap to switch; its eye shuts when off), and Start over. Each band fills from the left to its level in its colour, over a dark track of the same colour; its name sits on the left and its value on the right, ink over the fill and white over the track, and one word size (`setSize`) fits the widest band so nothing runs into anything on a phone in Big text. Three bands show their setting at work: the runner on Speed, the bouncing bars on Sound and on Hints the hint's own eye (`hintEyeDraw`), glancing about, whose lids shut when it is off.

**Start over** is a hold. Its empty band is the header's black; pressing it (`soDown`) fills it red, from the left, over `SO_HOLD` (1.2 s), with a tick at a third and at two thirds. Let go, slide off it or leave Settings and it drains (`soUp`, `soLetGo`); a press too short to count makes the word Hold hop. When it is full, `startOver` wipes the game (`resetGame`: levels, stars, tests, the level and its wiring, the Lab), the hint's answers (`hintReset`) and the Lab's setup (`labReset`), sets the title up new (`homeOpen`, the Wiring panel fully wired), keeps your settings, goes home through the menu button (`OUT_HOME`) and arms the first visit, so How to play opens by itself once the title has landed. The band stays full while the page goes, and is empty again when it lands. Its state is `SO`, all on the game clock (`setTick`, every frame), so the tests can step it.

**The controls over the bands** (`#setUI`) make the page work without a pointer. Each band has a real control laid exactly over it, moved there every frame on Settings (`setUITick`): `role="slider"` for Speed and Sound (arrows, Home, End, Page Up and Down), `role="switch"` buttons for the three switches, and a button for Start over that is held with Space or Enter. They are invisible and let the pointer through to the canvas; with the keyboard's focus a ring shows on the band (white round black, so it reads on every colour). A screen reader's press is a click with no key held, which cannot be a hold, so for it Start over is two presses: the first arms it, says "Press again to erase all your progress." into `#setSay` and counts down `SO_ARM` (4 s) on the band, and a second in time starts over. A key still down when it starts over is swallowed until it comes up, so its repeats do not press Start on the title. The controls hide (`visibility: hidden`) off Settings, during page changes and under a room.

## The first visit

On a first visit (and after Start over) How to play opens by itself (`firstVisit` and `firstTick` in `27-start.js`). The opening arms it; it waits until the page change onto the title has finished, gives the title `FIRST_WAIT` (0.9 s) with the robot off and running, then calls `showHow(false)`, so the robot pulls it down out of the Wiring panel the same way the title's How to play key does. It never opens during the opening or any page change, and it lets itself go if you get there first: Start (which opens How to play itself, the first time), a plug, a room or another page. Playing it to the end (or fixing level 1) sets `game.seenTut` and saves it, so it never comes back by itself; skipped before that, Start opens it again next time. A save from before the hint step (`TUT_V`) shows the new one once. With reduced motion it fades in like every room. The test hooks and the bench, which set the game up themselves, switch it off (`demo.settle`, `demo.run`, `bnGo`), and the test harness and the judge open the game as a player who has seen How to play unless a test asks for a first visit (`openGame({ fresh: true })`).

`tests/settings.test.mjs` checks both: that a tap, a short hold, sliding off or leaving never starts over and a full hold does (by mouse, by keyboard, and twice from a screen reader), everything it wipes, that you land on a first visit, that How to play stays shut through the whole opening, comes once after it, goes at once on Esc and never comes back, the controls over the bands, and the page at four shapes in Big text too.

## Buttons

Every button in the game is a key: a solid cap sitting up on a plinth a little wider than it, with square-ish corners and heavy type. Pointing at it lifts it a touch; pressing sinks it right down into the plinth, and it springs back when let go. There are two kinds, and both take their colour from where they sit:

- **A main key** (`.pri` in the dock, `.pill.pri` in a room, How to play's Next) is the page's ink colour, with the page's own colour for its words, on the game's blue. On a blue room the plinth is ink instead (`--kb`, set when the room opens).
- **Any other key** is cut from the page itself: a shade of the page's colour on a darker shade of it.

The CSS is shared: each kind sets `--kf` (the cap), `--kt` (the words) and `--kd` (the plinth), and `--e0`, how high the cap sits; `--e` is where it is now. In `app.css` that covers the dock and How to play's Back, Next and Skip, in `rooms.css` the rooms' buttons, Close, and the Lab's slots, wiring choices and combo reels (a choice that is picked sits pressed in, in ink). While a test runs, the dock's main key is held down. The title's Start is the same key drawn on the canvas, an ink cap on a blue plinth.

Links are words, not boxes: the title's Levels, Lab, Progress and Learn, and How to play under Start, are bold, with a line under them that thickens as you point at it.

## Data shapes

The few objects everything else passes around. Each is also described where it is made.

**A level** (`LEVELS[L]`, `04-game.js`):

```js
{
  name: 'Write it',
  course: ['spike+bar', 'bug', 'spike+bar'], // three entries: a thing, or a pair ('first+second')
  wire: [4, 1, 2, 3],   // the broken wiring it ships with: the pin each sensor (spike, bar, gap, bug) is in, -1 loose, 4 Combo
  hint: '...', learn: '...', // the Mind's hint, and the lesson shown when it is passed
  pins: [0, 1, 2, 3],   // optional: the move each pin really does (0 hop, 1 duck, 2 leap, 3 zap)
  blind: true,          // optional: the pins' labels are hidden until a test shows them
  dead: [0],            // optional: burnt pins, which take no wire
  share: true,          // optional: two wires may share a pin
  combo: [1, 0],        // optional: the Combo pin, and the combo it ships with (first move, second move)
}
```

**The game** (`game`, `04-game.js`): `cur` (the level on), `wire` and `combo` (as the player has them now), per level `done`, `tests`, `stars` and `known` (the pins a test has shown on a blind level), `flag` (what the last failed test pointed at: `{ L, si, type, mv, n, why, combo, step }`), `sel` (the wire picked by keys or a tap), `seenTut`, `testsAll`, `trainNext`, `trained`, `labRuns`, `labSave`, and `seen` (the Chapter and Ending screens already shown: `ch1` to `ch3`, `end16`).

**The saves** in `localStorage`: `rewire.save.2` holds the game (see Saving below); `rewire.hint` holds the levels whose answer has been seen, and the hint's switch.

**A test run** (`testRun`, `05-test-run.js`): `{ L, wire, combo, seen: [3 booleans], verdict: null | 'pass' | 'fail', vT, n, base, lastC, once }`: a snapshot of the level and wiring, which things the robot has met, the verdict and when it came, the test's number, and the page time its lap started. The page change that brings it in adds `landPt`, `holdT` and `hL` (when it lands, when it sets off, and the hop it stands on); `camT0` is when the camera started coming in, and `camPt` when it may (Run again). Going again adds `back` (the way back: when it starts and ends, where from and to in hops, the wire's length and how far it goes in all, when the reel at the start squares up, when the end of the wire goes by each thing, how each thing on the course had come out, and its sounds) and `was` (the result that is easing away). Learning adds `train`, `lap`, `hist`, `tried`, `keep`, `changed`, `ctried`, `cchanged` and `fast`; a pass adds `stars`, `passPt` and `passC`. The Lab, Chapter and Ending stages make runs of the same shape with `stageRun`, carrying their own `lv` (course), and go round and round.

**A lap plan** (`plan()`, `05-test-run.js`), cached by level, wiring, combo and screen shape: `{ slots, parts, things, zaps, segs, T, downs, L }`. `slots` and `parts` are described under Pairs and combos below. `segs` is the lap as segments, each `{ kind, h0, h1, t0, t1, va, vb }` (from hop `h0` to `h1`, from lap time `t0` to `t1`, its speed easing from `va` to `vb` times running speed) plus what that kind needs: `'arc'` is a stride or, with `mv`, a jump (`ha`, `hb`, `H` its height); `'duck'` a slide; `'crash'` the hit and the scramble after it. `cut`, `from` and `to` say how it hands over to the segments either side. `T` is the lap's length in seconds.

**A pose** (what `drawBot` draws, and what `runnerPose` and `homePose` give back): `{ x, lift (or hy), rot, sx, sy, crouch, tuck, duck, feet: [[x, y], [x, y]], look: [x, y], blink, open, pupil, squint, happy, dizzy, ant, lights }`, all optional except where noted at the top of `drawBot`.

**A page** (`home`, `mind`, `test`, `levels`, `settings`): `{ name, live, bg, chrome, dock, title: [words], build(a) }`. `live` pages are drawn again every frame even under a page change; `bg`, `chrome` and `dock` are its colours; `build` hands the renderer its parts through the page builder `a` (see Pages are built from parts).

**A page change**: an object with `name`, `dur`, `setup(A, B, run)` and `draw(t, A, B, s)`, and any of the fields listed at the top of `14-transitions.js` (`slow`, `holds`, `needA`, `needB`, `drawsB`, `hideA`, `hideB`, `paramsA`, `paramsB`, `introB`, `cues`, `events`, `kickAt`, `postIn`, `keepCam`, `skip`, and `handAt` from its setup).

**A room's move** (`RMOVES[name]`, `24-room-moves.js`): `setup(dir)` gives back `s` with `dur`, `formed` (when the room is all there and takes clicks), `land` (when its rows start coming in), `cues`, and `B` when the page's robot is in it; `page(t, s, dir)` gives back what the page leaves out (`hide`, `params`, `own`, `kx`, `ky`); `draw(t, s, dir, B)` gives back what to draw (`under`, `over`, `top`, `bot`) and the room's shape (`clip`, `op`, `content`).

**A Lab code**: the course as three letters (S spike, B bar, G gap, U bug; a pair is two letters joined by `+`), a dash, the four wires (H, D, L, Z, C for Combo, X loose) and, when a wire calls the combo, a dash and its two moves: `SB+SG-HCLZ-DH`.

## Saving

`save()` (`04-game.js`) writes one JSON object to `localStorage` under `rewire.save.2`: the current level, its wiring and its combo, how many levels the game had (`nlv`), which levels are done, stars and tests per level, which hidden pins you have discovered, the Lab setup (course, wiring and combo), and a few counters for badges. `load()` checks every field before trusting it (a wiring must be valid for its level, a combo must be two moves, numbers must be numbers), so an old or hand-edited save can never break the game. A save from before there were sixteen levels, that had fixed its last one, moves on to the first new level, and the ending is keyed by the number of levels (`end16`), so it shows again after level 16 even if the 12-level ending was seen. If storage is unavailable, as in some private windows, the game still runs and just does not remember.

## Performance

- Text measurements, title letter shapes and test plans are cached, so a frame mostly just draws.
- If frames keep taking longer than 20 ms, the loop drops the canvas pixel ratio to 1 and carries on smoothly.
- The game draws every page once at start-up, before showing anything, so the first real frames do not stall on fonts and paths.

## Build

`tools/build.mjs` (via `tools/bundle.mjs`) makes `dist/rewire.html`:

1. inlines the stylesheets as one `<style>` block
2. embeds the font as base64, so the file needs nothing else
3. joins the scripts in load order inside one `(function () { 'use strict'; ... })()`, leaving out `26-test-hooks.js` (the test build, `dist/rewire.test.html`, keeps it) and the transition bench, `26-bench.js` and `bench.css` (only `dist/rewire.bench.html` has those)
4. compiles the result once to catch syntax errors, and reports any problem at its line in the source file

It needs only Node, with no packages.

## Quality checks

- **Lint:** `npm run lint` runs ESLint's recommended rules plus stricter ones over the joined code (`eqeqeq`, `no-var`, `prefer-const`, no unused variables, no `eval` or its cousins, callbacks that return, and the plain style the code is written in; the list is in `tools/lint.mjs`), and maps each problem back to its source file and line. Linting the joined code means a name used across files is checked too.
- **Format:** Prettier, settings in `.prettierrc.json`.
- **Tests:** `npm test` plays the game in headless Chrome. See [tests/README.md](../tests/README.md).
- **Levels:** `node tools/check-levels.mjs` loads `04-game.js` and `05-test-run.js` on their own (with stand-ins for the few page things they touch) and runs the real planner on every wiring of every level, wide and tall: every level ships broken, its solution runs clean, every pair needs its combo, and Let it learn gets through each combo level. `tests/check-levels.test.mjs` runs it with the rest of the tests.
- **Motion:** `npm run judge` scores every page change at six screen sizes; `npm run soak` keeps playing them at random until stopped (see Judging the motion).

## Adding things

How to add a level, a pair, a sound, a page change or a room, step by step, is in [CONTRIBUTING.md](../CONTRIBUTING.md).
