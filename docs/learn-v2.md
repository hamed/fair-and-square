# Learn, version 2: how it is built

Draft, 2026-12-19. Nothing is built yet. The owner reviews the script before implementation.

- **[learn-v2-script.md](learn-v2-script.md)** holds every word a visitor sees or hears: captions, buttons, labels,
  screen-reader text. It is the only source of user-facing text, and its keys become the keys of `words.en.ts`.
- **This document** says how each part is built, where every number comes from, and how to measure the result. It
  names captions by their keys and never quotes their wording.

Once agreed, these two replace the Story format and the four acts in [story-spec.md](story-spec.md). That file
stays as the record of how Learn got here.

## Why change it

- **It is a slideshow, not a film.** 52 of the 62 beats stop and wait for Next, and a few more wait for it again
  after the reader has acted.
- **The words and the controls are apart.** The words are over the yard; Next and the sliders are in the panel, on
  a phone below the yard.
- **Most of what the reader does is a chore, not a choice.** Set the slider to the mark (twice), drag the line,
  share the money. "Do it for me" exists because of these.
- **The surprise comes late.** The guess is beat 15, the result beat 27. Act 1 spends 14 beats on one trade; Act 3
  spends 18 on three ways to measure.
- **The data agrees** (Umami, to 2026-10-29): 255 runs, 32 finished, 386 skips, jumps and "Do it for me"; a third of
  runs never reached the guess.

An outside review (2026-12) put it in one line: Learn assumes the visitor is already curious enough to learn. Its
first job is to make them curious.

## The shape

1. **The film**: the opening (one demonstrated trade, then the guess) and the result. It plays by itself. The guess
   is the only thing the visitor must do.
2. **Three next questions** under the result: *why*, the main one; *change a rule*; *which yard*. Each is a short
   chapter in the same player.
3. **The chart chapters**, reached from Play: each chart in the panel offers the chapter that explains it, and each
   ends back in the visitor's own yard.
4. **Play and Build**, reached from the chapters' ends.

## How it plays

| Part | How |
| --- | --- |
| **Moving on** | A beat ends when its animation is done and its caption has been up long enough to read: 1 s, plus 1 s for every 12 characters, divided by the speed. Tuned by eye. |
| **The player bar** | Below the yard (owner, 2026-12-19), three controls only: pause/play, back, and speed. It replaces Back, the acts, "Do it for me" and Next. A thin progress line shows where the film is; it is not a control. One caption at a time. |
| **Pause** | Freezes everything: the caption, the beat's script and the yard. Play goes on from the same moment. |
| **Back** | Plays the current caption again from its start, or, if pressed within its first second, the one before it (from its checkpoint, as Back does now). It never goes back further than one caption per press. |
| **Speed** | Slow, normal or fast (0.75×, 1×, 1.5×), as one three-part switch; normal to start. It scales the reading time and the animations. The game does not change: its progress is counted in rounds. |
| **No accidental moves** | Nothing on the page skips ahead. There is no Next, no forward key, no clickable scrubber and no section jump in the player. A tap on the yard does nothing (a tapped square still smiles); scrolling and swiping never move the film. Today all three do, and on a phone a scroll can skip a beat. Leaving Learn by a tab and coming back resumes at the same caption. Going to another part is only ever a labelled button at the end of a part. |
| **Keys** | Space: pause/play. ←: back, as the button. No key goes forward. |
| **Forced interaction** | Two places only (owner, 2026-12-19: very few): the guess and which yard. The film waits as long as it takes and never goes on by itself. Meanwhile it keeps showing what to do, in a loop (below), so no visitor is left wondering. |
| **Where it waits** | The guess and which yard, nowhere else. The tax rate is offered, and if it is untouched for 6 s the hand sets 2% itself; the visitor can change it at any time. The line in the first chart chapter moves by itself until grabbed. |
| **Reduced motion** | The film still plays, without the hand's gesture and with the animations the opening already cuts. |
| **Screen readers** | Each caption is said once. The pause button is always reachable (WCAG 2.2.2). The pictures and the player have their own words in the script. |
| **Same luck for everyone** | First visits use seed 2026. Game progress is counted in rounds, never timed. |

## While it waits

The same loop at both forced moments (owner, 2026-12-19: loop a text, a reminder, a pointer, whatever makes sure
the visitor knows what to do):

| Untouched for | What the visitor sees |
| --- | --- |
| 0 s | The film pauses. Everything but the choices dims. The squares turn to look at the choices. The hand shows the gesture once: a tap on a choice. Focus moves to the first choice. |
| Every 6 s | The hand shows the tap again, and the choices pulse once, one after another. |
| From 12 s | A square speaks: a speech bubble with the tip for this moment (`bubble-guess`, `bubble-yard`), every 12 s until the pick. The caption stays the question. |

- Hovering over or focusing a choice stops the hand and the pulse while it lasts; a pick ends the loop for good.
- Pause stops the loop; play starts it again from 0 s.
- In the veil chapter, the outline that hops between squares stops while the loop runs, so only the choices move.
- The choices also answer to the keys 1, 2 and 3, so the keyboard tip has something to say.
- Reduced motion: no hand and no pulse. The dimming and the bubble stay.
- Screen readers hear the caption once, and the bubble once, at 12 s. The loop is never read aloud.

## When the visitor seems stuck, a square speaks

A speech bubble rises from one of the squares with a short tip (owner, 2026-12-19). Its words are in the script
(`bubble-*`).

| Signal | Tip |
| --- | --- |
| A forced choice untouched for 12 s | How to choose (`bubble-guess`, `bubble-yard`). Repeats every 12 s until the pick. |
| Paused for 20 s | How to go on (`bubble-paused`). Once. |
| Two taps, clicks or keys within 3 s that do nothing (the visitor expects them to move the film on, as today's Learn did) | That it plays by itself (`bubble-plays`). At most twice a visit. |

- **The tip fits the device**: tap, click or press, by the visitor's last input (a touch, a mouse, a key).
- **Who speaks**: the square nearest the control the tip is about, its face turned to it. The bubble never covers
  that control.
- **Never in the way**: the bubble takes no clicks (it cannot be pressed by accident), goes at any input or after
  5 s, and only one shows at a time.
- **Reduced motion**: it appears without the hop. **Screen readers**: its words are said once, politely.

## Amounts on screen

- The engine keeps shares. On screen, each person starts with $100: an amount is its share × $100 × the number
  of people ($1,600 for 16, $400 for 4). This is display only.
- Whole dollars, with a thousands comma. Under $1: the script's words for it, never "$0".
- Amounts in braces carry their own dollar sign, so "less than $1" can stand in.
- Pictures are drawn from their exact shares. Where amounts are listed together, they are whole dollars rounded so
  they add up to the total (largest remainder).
- The effective number has one decimal (1.5); the Gini has two (0.60).
- Counts take the script's singular, zero and all forms.

## The film

16 people, a stake of 10% of the poorer one's money, no tax, seed 2026. One demo trade before round 1, then the
engine's own rounds: every number below is what the film's own commands give, run at once, and the film gives the same
(`tests/story.test.ts` checks it, to the last bit).

The demo is a console `duel` between squares 0 and 1 before round 1 (owner, 2026-12-19). It is a real trade, logged as
an input: nothing is undone, so it changes the run from there on. Showing the engine's own first trade alone would need
new machinery (rounds are atomic, and a meeting in toss mode shows every pair), so the film uses the duel Learn already
had, and its numbers are taken after it.

| Key | The stage |
| --- | --- |
| `yard` | Money fills the box and splits into 16 (as `money fill`, `money split` now). Faces look up. |
| `start` | An amount label on every square, then gone. |
| `question` | The squares spread out (`room`). |
| `meet` | Squares 0 and 1 walk together; the other 14 watch from rows along the bottom. Each shows $100. |
| `bet`, `coin` | Both stakes lift; a duel: the coin (`coinOf(2026, 0)`) gives square 1 the $20. Now $90 and $110. |
| `area` | The two new areas glow. |
| `rule` | A preview: $9 outlines on both, then gone. The engine is not touched. |
| `round` | Everyone pairs up and trades: rounds 1 and 2, each shown as a toss. |
| `guess` | Pauses. Three pictures, all the yard's shape (16 squares). |
| `see` | Fast-forward (trades not drawn, as `lapse` does now, the round count shown) to round 4,000 exactly. |
| `richest`, `poor`, `fair` | Reads from the round-4,000 yard. |

**The pictures.** The first is 16 squares at $100. The other two come from seed 2027 (the film's seed + 1; the
long video's rerun seed), at the first round its richest reaches the button's amount. Only the richest's amount
is labelled.

| Button | Seed 2027 at | Whole dollars, richest first (sum $1,600) |
| --- | --- | --- |
| Around $400 | round 307 | 405, 235, 200, 146, 107, 105, 87, 77, 74, 52, 42, 32, 16, 14, 5, 3 |
| Around $1,200 | round 2,548 | 1,218, 232, 130, 11, 5, 2, 1, 1, and eight under $1 |

**Run again** starts everyone equal on a new random seed each time it is pressed, as Play's New luck does: new
pairings, new coin flips, a different richest. Its point is to show that seed 2026 was not a fluke: 200 other seeds
give the richest $658 to $1,553, and every one leaves 10 or more under $10. There is no Replay button; Back and the
player cover watching again. **Keep playing** (from the chapters) opens Play on the yard as it is.

**Timing**, as built (measured headless at Normal speed, 2026-12-19): the guess appears 43.6 s in. The opening's
beats take, in seconds: `yard` 4.2, `start` 2.9, `question` 3.6, `meet` 3.6, `bet` 2.1, `coin` 4.1, `area` 3.6,
`rule` 4.4, `round` 15.1 (two rounds, each partners walking up and a toss). The fast-forward takes 8 s (3,998 rounds
at 500 a second: 4,000 trades a second, not drawn), so `richest` shows about 13 s after the pick. The review's target
was 30 s; see the open questions.

## The chapters

**Why did this happen?** Two squares, scripted; the engine is not used. Every amount is exact arithmetic (below).
`why-yard` and `why-end` replay the film's own game, seed 2026, in miniature, to round 4,000. The long-run link
opens the papers the About page and the README already cite (Boghosian and colleagues, 2014 and 2015; Börgers and
Greengard, 2023).

**What if we change a rule?** Starts from the visitor's yard at round 4,000 (seed 2026, or the Run again seed).
It does not wait: an untouched slider is set to 2% by the hand after 6 s.

- Each rate is tried from the same round-4,000 yard: the run is rebuilt to round 4,000, the rate is set there as an
  input, and 100 rounds run. The engine's draws depend only on the seed, the round and the occurrence
  (`model/rng.ts`), and the tax draws none, so every rate gets the same pairings and the same coin flips. Only the
  amounts differ.
- The preview (`tax-pay`, `tax-split`) is one levy at the chosen rate, shown as the levy act shows it now. It
  plays once a rate is chosen.
- "Before" is round 4,000; "After" is round 4,100. Keep playing continues from the latest result.
- The tax-work example is four squares at $40, $80, $120 and $160, and one levy at 5%. That needs a way to set
  exact amounts (a console command, as `split` does for two).

**Which yard would you live in?** The three-yards widget as it is (`stage/story/yards.ts`): 16 people each, stake
50% and no tax; stake 30% with a 1% tax; stake 10% with a 10% tax. The lottery opens the card.

**The chart chapters.** Each builds the four-person yard that Act 2 leaves now (`unequal` in `beats.ts`: round 176,
N_eff ≤ 1.5) and does no trading, so the values are fixed. The visitor's yard is saved as a share link plus the
view's state (as Back's checkpoints are now) and restored by *Back to my yard*.

- *At least this much*: the bars as now, then a line that moves by itself between the bars' ends until it is
  grabbed.
- *Equal shares*: new. It starts from four equal squares (side = share), shows four rows filling the box, then moves
  to the example's shares. **The ending is new**: the squares' total area pours into one strip as wide as the box,
  and the box holds N_eff strips (here one and a half). The pile is never drawn tiling the box; today's ghost copies
  with overflow cut go.
- *The Gini*: as now, plus `gini-half`, which marks the second corner.

**Change the rules.** The blocks as now (`blocks`, `number`), then Build.

## The numbers

All computed by running the stage's own `Game`, `Session`, `yardSession` and `StoryRunner` headless (vitest),
2026-12-19. The film's numbers were checked both through `Game` and through a `Session` running
`fx off; rule beta 0.1; rule tax 0; round 4000`; they agree.

**The film, seed 2026, the demo trade first** (square 1 wins it: $90 and $110).

| Round | Richest | Under $10 | Under $1 | Gini |
| --- | --- | --- | --- | --- |
| 2 | $121 | 0 | 0 | 0.07 |
| 10 | $156 | 0 | 0 | 0.17 |
| 100 | $259 | 0 | 0 | 0.39 |
| 500 | $477 | 4 | 2 | 0.60 |
| 1,000 | $607 | 7 | 6 | 0.74 |
| 2,000 | $889 | 10 | 8 | 0.83 |
| 3,000 | $816 | 11 | 10 | 0.84 |
| 4,000 | **$1,071** | **12** | 9 | 0.88 |

At round 4,000, richest first: $1,070.95, $387.00, $124.75, $12.09, $2.26, $1.68, $1.18, then nine under $1. The
12 under $10 hold $5 between them.

Without the demo trade (the engine's rounds alone) the same seed gives $1,449 and 12; one $10 trade before round 1
moves the richest by $378. That is the model, not a fault: which trades happen depends on who has what.

**Run again**, 200 other seeds (1 to 200), each with the same demo trade, at round 4,000: the richest has $658 at the
least, $894 at the 10th percentile, $1,213 at the median, $1,453 at the 90th, and $1,553 at most; none under $400.
The number under $10 runs from 10 to 14, with a median of 12. "Around $1,200" stays the nearest answer.

**A tax for 100 rounds**, from the film's round-4,000 yard (seed 2026), played through Learn's own runner (the rate
set at `tax-choose`, the yard taken back to round 4,000, 100 rounds):

| Rate | Richest | Under $10 | Poorest | Gini |
| --- | --- | --- | --- | --- |
| 0% | $1,089 | 12 | under $1 | 0.89 |
| 1% | $476 | 0 | $34 | 0.45 |
| 2% | $270 | 0 | $49 | 0.26 |
| 3% | $178 | 0 | $54 | 0.20 |
| 5% | $143 | 0 | $58 | 0.16 |
| 10% | $129 | 0 | $77 | 0.10 |
| 20% | $127 | 0 | $77 | 0.08 |

Past 5%, the richest's amount nears a floor ($143 at 5%, $129 at 10%); the Gini still falls.

**Why: two bets**, you at $100 and your partner at $200, both betting 10% of the poorer one's money (you stay the
poorer one on every path):

| Bets | You | Your partner |
| --- | --- | --- |
| Lose, lose | 100 → 90 → 81 | 219 |
| Lose, win | 100 → 90 → 99 | 201 |
| Win, lose | 100 → 110 → 99 | 201 |
| Win, win | 100 → 110 → 121 | 179 |
| Average | 100 | 200 |

Neither average moves: no one gains in expectation. What changes is the typical outcome.

**The tax example**: 5% of $40, $80, $120, $160 is $2, $4, $6, $8, $20 in all; $5 each back; $43, $81, $119, $157;
$400 in all.

**The three yards**, as the widget plays them (16 people, $1,600 each):

| Yard | At 5 s | At 15 s | At 30 s | At 60 s |
| --- | --- | --- | --- | --- |
| Stake 50%, no tax (seed 102) | round 5: richest $272, median $84, 9 under $100, 1 under $10 | round 13: $348, $34, 11, 3 | round 26: $722, $7, 13, 8 | round 52: $898, $1, 13, 9 |
| Stake 30%, tax 1% (seed 101) | round 2: $168, $91, 10, 0 | round 4: $216, $84, 11, 0 | round 8: $205, $68, 10, 0 | round 16: $228, $62, 9, 0 |
| Stake 10%, tax 10% (seed 103) | round 2: $118, $100, 8, 0 | round 4: $131, $97, 11, 0 | round 8: $128, $96, 8, 0 | round 16: $140, $89, 9, 0 |

The yards play at different paces (the taxed ones animate each levy), and what the visitor draws depends on when
they pick.

**The four-person example** (`unequal`, round 176): $5.87, $28.96, $42.49, $322.68, shown as $6, $29, $42 and $323;
N_eff 1.498 (shown 1.5); Gini 0.602 (0.60); the poorer half holds $34.83 ($35). At each bar's end: 4, 3, 2 and 1
people have at least that much.

A test pins these when the film is built (step 5 below), so the script and the engine cannot drift apart.

## Where every current beat goes

| Current beats | Goes to |
| --- | --- |
| `yard`, `money`, `split`, `hi` | `yard`, `start` |
| `fair` | `meet` |
| `bigger`, `uneven` (the money slider) | Cut. The opening starts equal. |
| `table`, `stake` | `bet`, `rule` |
| `slider`, `try` (stake practice, set to the mark) | Cut. The film's stake is 10%. |
| `coin`, `takes`, `trade` | `coin`, `area` |
| `guess` | `guess`, now about the richest after 4,000 rounds, in dollars |
| `see`, `honest`, `gap` (the 31 duels) | Cut |
| `invite`, `pairs`, `together`, `rounds`, `stand` | `round` |
| `keep`, `lapse` | `see` |
| `most` | `richest`, `poor`, `fair` |
| `why` | The Why chapter |
| `photo` (take the photos or skip) | Replaced by the three next questions |
| `bars` … `few` | *At least this much* |
| `box` … `neff` | *Equal shares*, with a new start and ending |
| `lineup` … `gini` | *The Gini*, plus `gini-half` |
| `again` | Cut; each chapter builds its own yard |
| `tax`, `taxslider`, `taxtry`, `pay`, `pot`, `share`, `back`, `going` | *Change a rule* (the visitor's own rate) and *How the tax works* (the four-person example) |
| `four`, `veil`, `which`, `lottery` | The veil chapter |
| `blocks`, `number` | *Change the rules* |
| `open` | The chapters' ends |

## Measuring it

The outside review's claim is a hypothesis; these events test it. Seconds count from `learn_start`, without
paused time.

| Event | Change |
| --- | --- |
| `learn_progress` | Per film beat or chapter, with `seconds` |
| `learn_choice_shown`, `learn_choice` | Add `seconds`. Questions: `prediction` (answers `100`, `400`, `1200`), `tax_rate` (the rate), `yard` |
| `learn_reveal` (new) | `richest` shown: `run`, `seconds`, `prediction`, `seed`, `richest`, `poor` |
| `learn_chapter` (new) | `run`, `chapter`, `source`: `result`, `chapter` (a chapter's Next) or `play` (a chart's question) |
| `learn_rerun` (new) | Run again: `run`, the new `seed`, its `richest` and `poor` at round 4,000 |
| `learn_action` | Actions `pause`, `back`, `speed` (with the new speed), in place of `skip_act`, `jump_act`, `help` |
| `learn_complete` | The film's last beat reached; chapters are counted apart |

It worked if more runs reach the result than reached the guess before (two thirds), the median time to the result
is under 45 s with the guess included, and a fair share of runs go on to a chapter, Play or Build. `docs/analytics.md`
is brought up to date with the build.

## Decided

Owner, 2026-12-19:

- The script is the only source of user-facing text; this document holds the rest.
- 16 people, $100 each, a 10% stake. A fixed 4,000 rounds, never a stop at a share reached.
- Seed 2026 for first visits: the long video's seed, fixed for the video on 2026-12-12 before its runs were looked
  at, so Learn and the video play the same game. A seed is never chosen by who wins or how much.
- The prediction: around $100, $400 or $1,200.
- The demo is round 1's first trade; nothing is reset.
- The result gives the richest's amount and the number under $10, from the run itself.
- The Why chapter shows both players and both averages, and claims no expected gain for either.
- Dollars everywhere; "less than $1" under a dollar.
- The yard is named in the opening.
- One idea per caption; the animation carries what it can.
- The player bar sits below the yard.
- Very few forced interactions: the guess and which yard. Each waits as long as it takes, and loops a reminder and
  a pointer until the visitor acts.
- When the visitor seems stuck, a square speaks: a speech bubble with a tip that fits the device.
- Pause and speed, but nothing that can skip ahead by accident.
- Run again always means a new seed. There is no Replay.
- The chart chapters keep the four-person example, and the effective number's ending stops implying a tiling.
- The documents are reviewed before implementation.

Chosen while writing (easy to change):

- The pictures come from seed 2027 at the round its richest reaches each amount.
- `area` comes after the coin, so the resizing squares show what it says.
- *Change a rule* asks for the rate first, then explains the tax with the visitor's own rate (`tax-pay`,
  `tax-split`), and adds `tax-poor`.
- The line in *At least this much* starts at the second-shortest bar, so its first count is not "all".

## Open questions

1. **Time to the result.** As built, 43.6 s to the guess and 13 s more after it, against the review's 30 s. Cuts:
   one shown round instead of two (`round`, −7 s); drop `area` and `question` (−7 s; the resizing squares show the
   first, the guess asks the second); a 5 s fast-forward instead of 8. All three: the guess at about 30 s.
2. **The three yards.** They start equal and play live, so what the visitor draws depends on how long they look:
   at 5 s the unequal yard's median person has $84, at 30 s $7. Starting each yard at a fixed round would give every
   visitor the same yards and make the choice informed.
3. **Which yard, for everyone?** It is now a forced choice, but only inside an optional chapter, so a visitor who
   never opens it never chooses. Moving it into the film, after `fair`, would make it the second forced moment that
   everyone meets, with the guess the first.

## Building it

In order, each step shippable behind Learn:

1. **The runner moves on by itself**: a beat ends when its lines are done and its reading time has passed. Pause
   freezes the beat's script, the session and the animations. (To check first: how far `until done` and the
   transit's clock can be held from one place.)
2. **The player bar** below the yard, in place of the story's row: pause, back, speed. Remove Learn's tap-to-go-on,
   swipe and wheel handlers (`stage/main.ts`, around line 600), and resume Learn where it was left.
3. **The spotlight and its loop**: dimming, the squares' gaze, the hand's gesture, the pulse, focus, keys 1 to 3;
   all stopped by a pick, paused by Pause. Then **the speech bubble**: the three signals, the tip by device, the
   speaker.
4. **Amounts in dollars**: the display layer, "less than $1", the counts' forms.
5. **The film**: its beats, the demo as a duel before round 1, the pictures, seed 2026, and a test
   that pins the numbers above.
6. **The result**, with Run again.
7. **The Why chapter**: two scripted squares, the table, the miniature replay.
8. **Change a rule**: the same-flips comparison, the preview levy, the four-person example (and the command it needs).
9. **The veil chapter**, from the current widget.
10. **The chart chapters** from Play: save and restore the visitor's yard; the new *Equal shares*; `gini-half`.
11. **The events** above, and `docs/analytics.md`.

**Built so far (2026-12-19, not committed):** steps 1 to 9 and the events, in a first version (the events are sent; `docs/analytics.md` does not list them yet). The guess pictures
are drawn as SVG (the 16 squares in a row, richest first, one scale for all three), not as mini yards. The hand's
gesture and the squares' gaze at the choices are not built; the cues are the dimmed yard, the pictures breathing, a
ripple every 6 s and the speech bubble. The "What happens in the long run?" link is not shown until the chart
chapters exist. Step 10 is not started.

Before release: watch the whole film and every chapter on a desktop and a phone, checking the animation, the
timing and the layout. The new parts need the most care: the four outcomes, the tax comparison and the charts'
questions.
