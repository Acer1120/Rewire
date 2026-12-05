# Levels

**Spoilers:** this page has the answer to every level. It is here so a teacher or judge can check the game quickly.

Pins are counted from the top of the chip, 1 to 4. On labelled levels they are Hop, Duck, Leap and Zap in that order. On levels with hidden labels (marked _blind_) the moves are shuffled, and you find out which pin does what by testing. In chapter 4 there is a fifth pin, Combo, and the combo is written as its two moves in order, like (Duck, Hop).

The "fewest tests" column is how many tests a perfect player needs for 3 stars: 1 on most levels, 2 on blind ones (one to see what the pins do, one to pass).

## Chapter 1: Inputs and outputs

A sensor does nothing until a wire connects it to a move.

| #   | Level         | Course              | What is broken                                                         | The fix                                   | Fewest tests |
| --- | ------------- | ------------------- | ---------------------------------------------------------------------- | ----------------------------------------- | ------------ |
| 1   | Plug it in    | spike, spike, spike | the spike wire is loose                                                | Spike to pin 1 (Hop)                      | 1            |
| 2   | Duck          | bar, spike, bar     | the bar wire is loose                                                  | Bar to pin 2 (Duck)                       | 1            |
| 3   | Crossed wires | spike, bar, spike   | spike and bar are swapped                                              | Spike to pin 1 (Hop), Bar to pin 2 (Duck) | 1            |
| 4   | Mind the gap  | spike, gap, bar     | gap is loose, and spike is on Leap, the only move that gets over a gap | Spike to pin 1 (Hop), Gap to pin 3 (Leap) | 1            |

## Chapter 2: Debugging

When it crashes, find the one wire that caused it and fix only that.

| #   | Level       | Course          | What is broken                                                                                         | The fix                                                        | Fewest tests |
| --- | ----------- | --------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------ |
| 5   | Bug hunt    | bug, spike, bug | bug and spike are swapped (bug on Hop, spike on Zap)                                                   | Bug to pin 4 (Zap), Spike to pin 1 (Hop)                       | 1            |
| 6   | Scrambled   | bar, bug, gap   | every wire is wrong                                                                                    | Bar to pin 2 (Duck), Bug to pin 4 (Zap), Gap to pin 3 (Leap)   | 1            |
| 7   | Blind pins  | bar, gap, spike | _blind_. Pins are Leap, Zap, Hop, Duck; bar and gap are wrong, and spike is on the Leap that gap needs | Spike to pin 3 (Hop), Bar to pin 4 (Duck), Gap to pin 1 (Leap) | 2            |
| 8   | No mistakes | gap, bug, bar   | _blind_. Pins are Zap, Hop, Duck, Leap; bug is loose, gap and bar are wrong                            | Gap to pin 4 (Leap), Bug to pin 1 (Zap), Bar to pin 3 (Duck)   | 2            |

## Chapter 3: One move, many jobs

Pins burn out. Then one move may have to do two jobs. From here on, two wires can share a pin.

| #   | Level           | Course            | What is broken                                                                                    | The fix                                                      | Fewest tests |
| --- | --------------- | ----------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------ |
| 9   | Burnt pin       | spike, gap, spike | Hop (pin 1) is burnt out; spike is loose                                                          | Spike to pin 3 (Leap), sharing it with Gap                   | 1            |
| 10  | Two jobs        | spike, bug, gap   | Hop (pin 1) is burnt out; spike, bug and gap are all wrong                                        | Spike and Gap to pin 3 (Leap), Bug to pin 4 (Zap)            | 1            |
| 11  | Blind and burnt | gap, spike, bar   | _blind_. Pins are Duck, Leap, Zap, Hop, and Hop is burnt out; spike and bar are wrong             | Spike to pin 2 (Leap), sharing with Gap; Bar to pin 1 (Duck) | 2            |
| 12  | Final test      | bug, gap, bar     | _blind_. Pins are Leap, Hop, Zap, Duck, and Hop is burnt out; bug and gap are loose, bar is wrong | Bug to pin 3 (Zap), Gap to pin 1 (Leap), Bar to pin 4 (Duck) | 2            |

## Chapter 4: Moves in a row

A function is a few steps with one name. Call it and it does them in order.

A pair (written bar+spike) is two things too close to land between. The sensor only sees the first one, so it needs the Combo pin, and the combo needs the right two moves in the right order.

| #   | Level        | Course                    | What is broken                                                                                                                          | The fix                                                                         | Fewest tests |
| --- | ------------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------ |
| 13  | Two in a row | bar, bar+spike, spike     | the combo is already (Duck, Hop), but the bar is plugged into Duck, so it hits the spike behind the second bar                          | Bar to pin 5 (Combo). The lone bar does both moves too, and the hop is harmless | 1            |
| 14  | Write it     | spike+bar, bug, spike+bar | spike is on Combo, but the combo is (Duck, Hop), the wrong way round for a spike with a bar behind it                                   | Combo to (Hop, Duck)                                                            | 1            |
| 15  | Shared pin   | bug+spike, gap, spike     | Hop (pin 1) is burnt out and the combo is (Zap, Hop), so its hop does nothing; the lone spike is loose                                  | Combo to (Zap, Leap), Spike to pin 3 (Leap), sharing it with Gap                | 1            |
| 16  | Last run     | gap, bar+spike, bug       | _blind_. Pins are Zap, Leap, Duck, Hop, and Hop is burnt out; the bar is on Combo, but it is (Duck, Hop); gap and bug are on wrong pins | Combo to (Duck, Leap), Gap to pin 2 (Leap), Bug to pin 1 (Zap)                  | 2            |

On level 16 one test tells you everything: it shows that pin 3 is Duck and pin 2 is Leap, and the brain says the combo's hop is burnt out, which leaves pin 1 as Zap.

## What each level teaches

These are the lines the game shows when you pass each level, word for word (from `learn` in `LEVELS`, `src/js/04-game.js`).

1. A wire is a rule. Spike into Hop means: when it sees a spike, it hops.
2. Each thing gets its own rule.
3. The crash showed you the wrong wire.
4. One fix can break another. Test after each change.
5. Two moves beat spikes. Only one beats bugs.
6. Fix what you’re sure of first, then test the rest.
7. Can’t see how it works? Run it and watch.
8. Watch each test closely and you need fewer.
9. No Hop? Leap works too.
10. Leap took spikes and gaps. One move did two jobs.
11. One test can answer two questions.
12. One good test can show everything that’s wrong.
13. One wire, two moves. Combo is a function, and the bar called it.
14. The same two moves in the wrong order crash.
15. Fix a function once, and every wire that uses it is fixed.
16. That was the last one. It runs clean now.

## Checking a level by hand

The tests in `tests/levels.test.mjs` play every level with these fixes and check for 3 stars, and also check that every level crashes as it ships. The fixes there are written as `[spike, bar, gap, bug]` pin numbers counted from 0 (4 is Combo), in `SOLUTIONS` in `tests/solutions.mjs`; combo levels add the combo's two moves (0 Hop, 1 Duck, 2 Leap, 3 Zap).

`node tools/check-levels.mjs` checks all of this without a browser, on a wide screen and a tall one: it runs the game's own planner on every wiring of every level (and every combo), and lists the clean ones. Each level has one clean wiring, apart from the spikes that Hop or Leap both clear (and on level 13, where the combo's second move can be Hop or Leap). It also tries every combo on every pair: each pair is cleared by its own two moves in order, never the other way round, and by nothing without the combo. And it plays Let it learn 500 times on each combo level, to make sure trial and error gets there.
