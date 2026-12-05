# Rewire user guide

## Starting the game

Open `dist/rewire.html` in Chrome, Edge, Firefox or Safari. It runs straight from the file, with no internet connection needed. On a phone or tablet it works in either orientation.

Sound starts after your first click, tap or key press (browsers keep pages quiet until you interact).

## The idea

The robot has four **sensors**, one for each thing it can meet on a course:

| Sensor | What it is              | Moves that get past it |
| ------ | ----------------------- | ---------------------- |
| Spike  | a spike on the floor    | Hop or Leap            |
| Bar    | a bar hanging low       | Duck                   |
| Gap    | a hole in the floor     | Leap                   |
| Bug    | a bug that jumps at you | Zap                    |

Each sensor has a **wire**. Plugging a wire into a **pin** on the robot's chip makes a rule: "when you see a spike, hop." When the robot meets something, it does whatever move that thing's wire is plugged into. A wrong move, or a wire that is not plugged in at all, means a crash.

Every level starts with some wires loose or in the wrong place. Your job is to fix them.

From chapter 4 on, some things come in **pairs**: two things so close together that the robot has no room to land between them, like a bar with a spike right behind it. The sensor only sees the first one. To get past a pair the robot needs two moves in a row, and that is what the fifth pin, **Combo**, is for: a tiny function you write yourself. It has two moves, and it does them in order, one straight after the other.

## The screens

### Title

The game opens with the robot waking up and building the title around itself; click or press any key to skip that. The title screen is a working test bench. The robot runs an endless course, following the rules in the **Wiring** panel. When you first arrive its wires snap into the chip one by one (the lamp on its antenna flashes as each one goes in, and the moves in the chip come on with them), then it sets off. Its first hard landing shakes the panel and the spike plug works loose: it hangs from its tag, the **Hop** pin sits empty, and from then on the robot crashes on every spike. Drag the blue plug onto **Hop** and watch it clear everything.

The panel is the robot's rules and nothing else: a sensor on the left, a wire, a move on the right. The moment the robot senses something, that sensor's tag lights up, a pulse runs down the wire, the pin clicks, and the move lights up and acts itself out in step with the robot doing it. The rule rolls into the top of the panel like a slot machine (`spike → hop()`). If the wire is loose, the pulse runs out of the dangling plug and drips away, and the rule says `spike → nothing`. When it crashes, the sensor droops. Once everything works the panel thumps and the line under the title says Fixed. Press Start.

Press **Start** to begin (or carry on where you left off). The very first time you play, **How to play** opens by itself a moment after the title has built itself (the robot pulls it down out of the Wiring panel). Press **Skip** or Esc to close it at once; it never opens by itself again. If you press Start before it comes, it opens then instead. You can open it again any time from the title screen.

### How to play

Five tiny things to do on a little stage, one line at a time. Each step waits for you and moves on by itself once you have done it.

| Step  | You                                                     |
| ----- | ------------------------------------------------------- |
| Sense | tap the spike's sensor as a spike rolls up to the robot |
| Wire  | drag the spike's plug onto Hop                          |
| Run   | press Run, and the robot clears the spike               |
| Fix   | it falls in a gap: move the gap's wire, then run again  |
| Go    | plug in Bar and Bug and run a little course             |

The wrong tag shakes its head, the wrong pin spits the plug back out, and an unfixed run just crashes again. Keys work too: 1 to 4 taps a sensor or picks a wire, then 1 to 4 picks a pin, 0 pulls it out, Enter runs. The fifth step, **Ask**, shows you the hint: its tab on the side of the stage asks Hint?, you click it, and its eye flies to the plug and the pin it goes in. Stall on any step and its tab slides out (see The hint). **Skip** (or Esc) leaves at any moment. At the end, the button starts the level.

The menu bar at the top left goes to **Levels** and opens **Lab**, **Progress** and **Learn** (the keys are L, P and G; point at a button to see its key). Under Start is where you are: the level you are on and a bar with a segment for each level.

### Mind (the wiring)

Start dives into the robot's eye and you land inside its head. The four sensor wires run in from the side; the chip on the right has the four move pins (five in chapter 4, where the last one is **Combo**).

To plug in a wire, do any of these:

- drag its plug onto a pin
- tap the plug, then tap the pin
- press 1 to 4 to pick a wire (Spike, Bar, Gap, Bug), then 1 to 4 to pick a pin, counting from the top (or 5 for Combo)

To pull a wire out, drag it away from the pins, or pick it and press 0 or Delete.

A pin holds one wire. If you plug into a pin that is taken, the two wires swap. (In chapter 3 this changes: two wires can share a pin.)

Above the chip is **your program**: the same wiring written as code, one rule per sensor, like `if spike` and an arrow to `hop()`. It changes as you plug wires in (a rule with nothing plugged in reads `nothing`, in red), and marks in red the rule that crashed on your last test, with a cross at the end of its row. On a level whose labels burnt off, a pin's label is a sooty smudge until a test shows what it does, and its rule reads `pin2()`.

**The combo.** In chapter 4 the combo hangs under the chip like a cartridge: `function combo()` with two windows, the first move on the left and the second on the right. Tap a window, or press Q (first move) or W (second move), and it rolls on to the next move like a slot machine reel, clicking into place (hold Shift to roll it back). Plug a sensor's wire into the **Combo** pin and that sensor calls the combo: your program shows `if bar` calling `combo()`, and under the rules, the combo written out as `function combo() { duck() hop() }`. Two wires can share it. A move on a burnt pin can't be used by the combo either: if the combo calls it, that step does nothing.

How the combo plays out:

- **A pair:** the first move gets it past the first thing, then the second move starts the moment the first one ends. Get either move wrong, or the order wrong, and it crashes into whichever thing it meets.
- **A single thing on the combo:** it still does both moves. A second hop or duck on open floor is harmless; a leap might carry it a long way.
- **Moves that run on:** a leap covers a lot of ground. Leap over a spike with a bar right behind it and it comes down on the bar.

The dock at the bottom shows the level and its hint, like "Spike isn’t plugged in. Drag it onto Hop." After a crash it says what the last test showed instead, like "Last test crashed on the spike. Spikes need Hop or Leap." Press **Run test** when you are ready.

### Test

The robot falls into the test course and runs it once, at one steady speed, then stops at the end. The camera comes in slowly once it has landed and follows it calmly, already wide before a jump, and eases back out to the whole course after the last thing. Each thing on the course shows how it went: one the robot got past settles out of the way (the spike's tip bends over, the bar swings up, a step rises in the hole, the bug is zapped flat), and one it crashed into keeps the dent and the robot's scuff. After a crash the robot gets up and carries on to the end. The white disc by the title keeps score: one slot for each thing on the course, ticked or crossed as the robot gets to it.

Once the robot has stopped, the result lands and the page waits for you. **Run again** rewinds the robot to the start as its own wire: it powers down and rolls up into a reel, a plug pulls the wire back along the floor (each thing on the course springs back up as new behind it), and at the start the wire winds back up into the robot, which opens its eye and goes. Then it runs the same test again (a replay does not count as another test). Going to Settings and back also starts the run again from the beginning.

Under the title, the **robot brain** shows your program running, one thing at a time, as one line: what it **Sees** (the thing, in its colour), an arrow, what it **Does** (the move that thing's rule calls), then a check if it got past or a cross if it crashed, and why in a few words ("Got past it", "Nothing plugged in", "Ducked into the spike"). Beside it is your program. While the robot decides, a light goes down the rules in order until it gets to the one for that thing, and that rule stays lit while its move runs. A computer does the same with code: it only ever does what the rules say. When a rule calls the combo, the Does tile shows both of its moves and lights the one the robot is doing. When the run is over the line shows the result: "Clean run", or the first thing it crashed on.

- **Clean run:** the disc turns green with a big check, and your stars stamp in. Press **Next level** (or **Run again** to watch it once more).
- **A crash:** the disc turns red with a big cross, and the dock says what it hit and what that needs, for example "Bar’s unplugged, so it did nothing. Bars need Duck." or "Ducked into a spike. Spikes need Hop or Leap." or "Got past the bar, then hit the spike right behind it. Plug the bar into Combo." Press **Rewire** to go back in. The wire that caused it is marked for you, and if a step of the combo caused it, that window pulses red.

### Levels

A path of sixteen stops, one per level, with each chapter's name over its first stop. Filled stops are levels you have fixed, the big white stop is the one you are on, and outlines are still locked. Each stop shows its stars. The robot waits on top of your stop, watching your pointer. Tap it (or the stop) to dive back into its head and play, or tap any open stop to play that level again. The card at the top right gives a level's hint and how you did on it: point at any stop to see its card.

### Settings

Open settings from any page with the icon at the top right, or press S or Esc. The icon's four bars are the first four bands in small; on the title the robot jumps up, hangs off the top bar and pulls them out into the page. There are six bands: drag along Speed or Sound to set it, tap the others to switch them, and hold Start over.

| Setting      | What it does                                                                        |
| ------------ | ----------------------------------------------------------------------------------- |
| Speed        | how fast the robot runs its tests (the little robot on the band runs at that speed) |
| Sound        | volume (the bars on the band bounce at that level)                                  |
| Screen shake | turn off the jolts when things land                                                 |
| Big text     | makes the words larger                                                              |
| Hints        | turns the hint off, or back on (its little eye shuts, or opens and looks about)     |
| Start over   | erases your progress: hold it until it fills up red, about a second                 |

**Start over** erases every level you have fixed, your stars and tests, the level you were on and its wiring, the title's wiring, the answers the hint has shown you and your Lab setup. Your settings stay. Then the game goes back to the title as if you had never played, and How to play opens by itself. A tap or a short press does nothing: let go early, slide off the band or leave Settings and it drains away.

With the keyboard, Tab moves between the bands: the arrow keys (and Home and End) set Speed and Sound, Enter or Space switches the others, and you hold Space or Enter on Start over. With a screen reader each band says what it is and how it is set; press Start over once and it asks you to press again within four seconds.

If your device asks for reduced motion, the game uses a quick wipe between pages instead of its usual animations, turns off screen shake, and stops the looping animations on the Lab, Progress and Learn screens.

### Lab, Progress, Learn and the other rooms

Lab, Progress and Learn are rooms: screens that open over the game. Open them from the links at the top left of the title screen, or press **L**, **P** or **G** from any page. Two more open by themselves: **Chapter**, the first time you reach a new chapter, and **Ending**, when you fix the last level. Close any of them with **Close** at the top, or Esc, and you are back where you were, with the keyboard where you left it.

None of them just slides in. Each one comes out of the page under it, with the robot in it, and goes back a different way:

| Room        | Coming in                                                                       | Going out                                                        |
| ----------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| How to play | the robot jumps up and pulls the Wiring panel down like a projector screen      | the screen snaps back up into the panel and the robot ducks      |
| Progress    | the robot stamps and the floor shoots up like a scoreboard; the numbers roll in | the board drops back down and the robot falls in after it        |
| Learn       | the robot hops, and the eye on the i of Rewire opens wide into the room         | the eye blinks shut and shrinks back into the i                  |
| Lab         | the page splits under the robot like two doors, and it drops through            | the doors slam shut and the robot springs back up onto its spot  |
| Chapter     | the chip in the robot's head flips over into the chapter's card                 | the card shrinks into a cartridge and slots back into the chip   |
| Ending      | the robot runs a lap back over every stop, and its wake fills the screen        | it lands back on its stop and the landing blasts the ending away |

Press Esc, or click, while a room is still coming in and it goes back the way it came. With reduced motion on, rooms just fade.

### Lab

Build your own course and wiring, and see what happens.

- Tap each of the three course slots to change it (spike, bar, gap, bug). The button under a slot puts something right behind it, making a pair (only pairs that two moves can clear), and taps round to take it away again.
- Pick a move for each sensor in the wiring table, or **Combo**. The combo's two moves are under the table: tap one to roll it on.
- **Random course** makes a new course, now and then with a pair in it. **Show a fix** wires every sensor to a move that works, and writes the combo for a pair (there is only one combo, so two different pairs can't both be fixed). **Break it** moves one wire, so you can watch where it crashes.
- The robot runs your setup on a loop above, and the line on the stage says how the run went, with the same mark the courses use: "Clean run", or why it crashed.
- **As code** shows the same wiring written as a small program, one rule per sensor, like `if (thing === 'spike') return hop();`, and the combo as `function combo() { duck(); hop(); }`. Change a wire and its line changes and flashes.
- Every setup has a short **code**, like `SBG-HDLZ`: three letters for the course (Spike, Bar, Gap, bUg) and four for the wiring (Hop, Duck, Leap, Zap, C for Combo, or X for loose). A pair is two letters joined by +, and when a wire calls the combo, its two moves come last: `SB+SG-HCLZ-DH` is a spike, a bar with a spike behind it and a gap, with the bar calling a combo that ducks then hops. **Copy** it to share, or paste a friend's code and press **Load**. Old codes still load.

### Progress

How many levels you have fixed, your stars, how many tests you have run, and how many levels you fixed in one test, each rolling in like a slot machine. Below that, a tile for every level with its stars and tests, and seven badges to earn:

| Badge     | How to earn it                     |
| --------- | ---------------------------------- |
| First fix | fix level 1                        |
| One shot  | fix a level with one test          |
| Debugger  | fix a level after a crash          |
| Trainer   | let the robot learn a level        |
| Combo     | fix a level with a combo you wrote |
| Tinkerer  | build a course in the Lab          |
| All stars | get three stars on every level     |

Once every level is fixed, **See the ending again** opens the Ending.

### Learn

The seven ideas the game is built on, each with a little animation that acts it out and a couple of plain sentences tying it to the game: inputs, outputs, rules, testing, bugs, debugging and functions. Under them, where the same ideas show up outside the game, and the controls.

### Chapter

The first time you reach chapters 2, 3 and 4, a chapter screen opens over the Mind. It names the chapter, says what is new in it, and shows it on a live course. Press **Start level** or Esc to carry on.

### Ending

When you fix level 16, the ending opens over the Levels page: the robot's clean victory lap, your stars, tests and one-test fixes, and the credits. You can open it again from Progress.

## The hint

The hint is a small tab on the side of the Mind with the robot's eye in it. It waits there, tucked in, its eye half shut. When you have been stuck a while, or come back from a crash, it slides out a little and opens its eye. Point at it, or tap it once on a phone, and it asks **Hint?**. Click it and the eye pops out of the tab, flies to the tip of the plug that needs moving, circles it, goes on to the right pin and says one short line there. Then it floats back into the tab, which keeps the line.

- **Click it** (or press **E**) and it shows you: it flies to the plug that needs moving, circles the plug's tip and leaves a ring round it, then travels on to the pin that plug should go in, with a short trail behind it and a ring round that pin. Then it settles beside it with one short line about what is wrong: "Spike and Bar are swapped", "Duck can’t clear a spike", "Gap needs Leap. Spike is in it", "Bar has a spike right after it", "Combo is backwards". For a combo step it circles the reel instead.
- **Click again** for the answer: the line turns into the fix ("Spike → Hop", "Spike → Leap, with Gap", "Bar → 4th pin" where the labels have burnt off, "Combo: Hop, then Duck"), and a dotted path runs from that plug to the right pin (or a ghost of the combo's reel rolls to the right move).
- **Do what it says** and, if there is more to fix, it stays out for the next thing; if that was all, its eye smiles and the tab tucks back in.
- **A third click**, or Esc, puts it away. Changing the wiring yourself puts it away too.

**The answer costs a star.** While the hint is open its label shows the stars a clean run would get. Ask for the answer and the third one rolls over to empty: that level gives at most 2 stars until you pass it. Training (Let it learn) still gives 1.

It never rests on a button, the dock, the pins, the plugs or anything else you can press, and it can't be clicked while it flies. It lives on the Mind: the Test page is the robot's, and the title, Levels and Settings have nothing to hint, so it stays away there (back on the Mind after a crash, it comes straight away). In How to play it works the same way, for free. Screen readers hear each line. With reduced motion it does not drift or fly: it is just there, and its rings and the path are drawn at once.

## Stars

Stars are for fixing a level in as few tests as you can.

| Tests                                                      | Stars |
| ---------------------------------------------------------- | ----- |
| the fewest possible (1, or 2 on levels with hidden labels) | 3     |
| up to 2 more than that                                     | 2     |
| more                                                       | 1     |

So it pays to think before you test, and to use what each failed test told you. If you ask the hint for a level's answer, that level gives at most 2 stars until you pass it.

## The sixteen levels

Each level is a course of three things and a wiring with something wrong with it. The answers are in [LEVELS.md](LEVELS.md), if you need them.

| Level | Name            | Chapter             | What is new                                                   |
| ----- | --------------- | ------------------- | ------------------------------------------------------------- |
| 1     | Plug it in      | Inputs and outputs  | a loose wire                                                  |
| 2     | Duck            | Inputs and outputs  | bars                                                          |
| 3     | Crossed wires   | Inputs and outputs  | two wires swapped                                             |
| 4     | Mind the gap    | Inputs and outputs  | gaps, and a fix that breaks another wire                      |
| 5     | Bug hunt        | Debugging           | bugs                                                          |
| 6     | Scrambled       | Debugging           | every wire wrong                                              |
| 7     | Blind pins      | Debugging           | the pin labels are burnt off                                  |
| 8     | No mistakes     | Debugging           | blind pins and a loose wire                                   |
| 9     | Burnt pin       | One move, many jobs | a burnt pin, and two wires sharing a pin                      |
| 10    | Two jobs        | One move, many jobs | one move covering two sensors                                 |
| 11    | Blind and burnt | One move, many jobs | blind and burnt at once                                       |
| 12    | Final test      | One move, many jobs | everything from chapters 2 and 3                              |
| 13    | Two in a row    | Moves in a row      | pairs, and the Combo pin                                      |
| 14    | Write it        | Moves in a row      | writing the combo, in the right order                         |
| 15    | Shared pin      | Moves in a row      | a combo step on a burnt pin                                   |
| 16    | Last run        | Moves in a row      | all of it: blind pins, a burnt pin, a pair and a combo to fix |

A level opens once you have fixed the one before it, and you can play any open level again from the Levels page.

## The four chapters

1. **Inputs and outputs** (levels 1 to 4). Every pin is labelled. Learn what each sensor needs.
2. **Debugging** (levels 5 to 8). Bugs arrive, wires get scrambled, and on levels 7 and 8 the pin labels are burnt off. Run a test and watch what each pin does; once you have seen a pin's move, its label comes back.
3. **One move, many jobs** (levels 9 to 12). Some pins are burnt out and take no wire, so you need another move that still works. Two wires can now share one pin.
4. **Moves in a row** (levels 13 to 16). Pairs, and the Combo pin. Level 13 has the combo written for you but the wrong wire plugged in; on 14 you write it, in the right order; 15 mixes a pair with single things sharing a pin; 16 has everything at once. What it teaches: a function is a few steps with one name, and calling it does them in order.

## If you are stuck

Every crash tells you what it hit and what that needs, and back on the Mind the hint's tab slides out: click it (or press E) and it circles the plug that is wrong and shows where it goes, with a line saying why; click again for the answer. If you are still stuck, press **Let it learn** on the Mind or Test page. The robot rewires itself by trial and error: each lap, any wire that crashed is moved to a pin it has not tried yet, and wires that worked stay put. When a pair crashes on a step of the combo, it changes that step to a move it has not tried there yet. Between laps it drops through the floor and is fired back up at the start, so you can watch each lap from the beginning. It gets through in the end, but a level solved this way earns 1 star.

## Keyboard

| Key                 | Does                                                                          |
| ------------------- | ----------------------------------------------------------------------------- |
| Enter, Space, →, ↓  | go on: Start, Run test, Next level                                            |
| ←, ↑, Backspace     | go back (on the Mind, Backspace pulls out the picked wire instead)            |
| 1 to 4, then 1 to 5 | on the Mind: pick a wire, then plug it into a pin (5 is Combo)                |
| Q, W                | on the Mind: roll the combo's first or second move on (Shift rolls it back)   |
| 0, Delete           | on the Mind: pull out the picked wire                                         |
| Esc                 | on the Mind: drop the picked wire. Elsewhere: settings, or close what is open |
| S                   | settings                                                                      |
| H                   | home                                                                          |
| L, P, G             | open Lab, Progress, Learn (from anywhere except mid-change)                   |
| 1 to 4, 0, Enter    | in How to play: tap a sensor or pick a wire, then a pin; pull out; run        |
| E                   | the hint; again for the answer                                                |
| Tab                 | move between buttons, the Settings bands and the screens                      |

## Saving

Progress saves in your browser as you play, including your Lab setup and which answers you have seen. It stays until you clear your browser data. To start over, open Settings and hold **Start over**, the last band, until it fills up.

Private or incognito windows forget everything when they close.

## Troubleshooting

- **The file opens as text, or nothing happens:** open `dist/rewire.html` with a browser (right-click it, then Open with), not a text editor. Any modern Chrome, Edge, Firefox or Safari works.
- **No sound:** click or tap once (browsers keep a page quiet until you do), check the Sound setting, and check your device volume.
- **Keys do nothing:** click the game once so it has the keyboard. Keys also wait while a page change or a room is moving.
- **Text too small:** turn on Big text in settings, or zoom the browser.
- **The game feels slow:** it lowers its own drawing quality by itself if frames take too long. Closing other tabs helps; so does a smaller window.
- **Too much motion:** turn off Screen shake in Settings. If your device is set to reduce motion, the game uses quick fades instead of its page changes.
- **The hint is in the way:** turn it off with Hints on Settings.
- **Stuck on a level:** press E for the hint, again for the answer, or press Let it learn. See also [LEVELS.md](LEVELS.md).
- **Lost progress:** it is tied to the browser and the file's location. Opening the file from a different folder or browser, or in a private window, starts fresh.
- **Start over:** Settings, then hold the Start over band until it fills.
