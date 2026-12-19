# Fair and Square • Learn

English script for Learn v2: the source of every word a visitor sees or hears. Only captions, quoted text, labels
and button labels appear on screen. Braces mark values from the game; an amount in braces includes its dollar
sign. Keys name each caption for `words.en.ts`. How each part is built, and where every number comes from:
[learn-v2.md](learn-v2.md).

**Style.** One idea per caption. Short, plain words. The animation carries what it can; a caption says only what
the picture cannot. Amounts in whole dollars ($1,071); under $1, "less than $1". A new word is bold the first time.

## Opening

| Key | Caption | What happens |
|---|---|---|
| `yard` | Sixteen people live in this **yard**. | The box fills with money and splits into 16 equal squares. Faces appear and look up. |
| `start` | Each starts with $100. | "$100" shows on every square, then fades. |
| `question` | How far apart will they end up? | The squares spread out. |
| `meet` | Two of them meet. | Two squares come together. The others watch. |
| `bet` | Both bet $10. | A $10 slice comes off each one's facing side. |
| `coin` | A fair coin decides who gets the $20. | The coin spins and lands. The winner takes both slices. "$90" and "$110" stay visible. |
| `area` | A square's area shows its money. | The two squares' new areas glow. |
| `rule` | Both bet 10% of what the poorer one has. | "$90" glows. "$9" appears on each side as an outline, then fades. Nothing is bet. |
| `round` | Each **round**, everyone plays once with a random partner. | Everyone pairs up and trades. Then they pair up again and trade. |
| `guess` | After 4,000 rounds, how much will the richest have? | The film pauses. Three pictures, the richest's amount under each. |

**Prediction buttons**

- Around $100
- Around $400
- Around $1,200

For screen readers, the three pictures:

- Everyone still has about $100.
- The richest has about $400. The rest are spread out.
- The richest has about $1,200. Most have almost nothing.

Accept any choice. Keep the chosen picture visible as the game runs.

## The result

| Key | Caption | What happens |
|---|---|---|
| `see` | Let's see. | Speed up. The round count climbs to 4,000 and stops. |
| `richest` | The richest has {richest} of the $1,600. | "Your guess" and "This game" side by side. |
| `poor` | {poor} of the 16 have less than $10. | Those squares glow. |
| `fair` | Everyone had the same chance of winning each bet. | The coin, briefly. The final yard stays. |

`poor` when {poor} is 0: "Nobody has less than $10." When it is 1: "1 of the 16 has less than $10."

First visit: {richest} is $1,071 and {poor} is 12.

**Main button**  Why did this happen?

**Other buttons**  What if we change a rule? · Which yard would you live in?

Beside the result: **Run again**. It starts everyone equal, with new coin flips and pairings each time.

## Why did this happen?

| Key | Caption | What happens |
|---|---|---|
| `why-start` | You have $100. Your partner has $200. | Two squares. The smaller one is marked "You". |
| `why-bet` | You're poorer, so you both bet $10. | A $10 slice on each side. |
| `why-lose` | You lose. Now you have $90. | $10 moves to your partner. |
| `why-ask` | Then you win. How much do you get back? | Hold on $90. |
| `why-nine` | You get $9: 10% of $90. | $9 moves back. |
| `why-99` | One loss, one win: you have $99. | "$100 → $90 → $99". |
| `why-first` | What if you win first? | Back to $100 and $200. |
| `why-first-99` | You win $10, then lose $11: $99 again. | "$100 → $110 → $99". |
| `why-four` | Two bets can go four ways. | The table below appears, one row at a time. |
| `why-less` | Three times out of four, you end up with less. | Your three amounts under $100 glow. |
| `why-more` | Three times out of four, your partner ends up with more. | Their three amounts over $200 glow. |
| `why-average` | Yet both averages stay where they started. | The average row appears: $100 and $200. |
| `why-share` | The same $10 is 10% of your money, but 5% of theirs. | Back to $100 and $200. "10%" beside you, "5%" beside your partner. |
| `why-yard` | In the yard, the total stays $1,600. | The first game plays again in miniature, its total shown. |
| `why-end` | Most end up with very little. One holds most of the money. | The miniature reaches round 4,000. |

On screen during `why-four` to `why-average`:

| First bet | Second bet | You | Your partner |
|---|---|---|---|
| Lose | Lose | $81 | $219 |
| Lose | Win | $99 | $201 |
| Win | Lose | $99 | $201 |
| Win | Win | $121 | $179 |
| **Average** | | **$100** | **$200** |

Under the table: "Each row has a 1 in 4 chance."

Under `why-end`, a link: **What happens in the long run?** It opens the papers.

**Next**  What if we change a rule?

## What if we change a rule?

Starts from the visitor's yard at round 4,000.

| Key | Caption | What happens |
|---|---|---|
| `tax-what` | What if everyone paid a **tax** each round? | "Tax per round" appears, at 0%. |
| `tax-choose` | Choose a tax rate. | The slider is highlighted. 0% is allowed. Untouched for 6 s, the hand sets 2%. |
| `tax-pay` | Each pays {tax} of what they have. | Once a rate is chosen: each square's payment comes off and goes to the middle. |
| `tax-split` | The money collected is split equally among all 16. | It splits into 16 equal pieces that fly back. "Run 100 rounds" appears. |
| `tax-result` | After 100 rounds, the richest has {richest}. | "Before" and "After" side by side. |
| `tax-poor` | {poor} of the 16 have less than $10. | The same, for the people under $10. |

`tax-poor` takes the same forms as `poor`.

First visit, after 100 rounds: 0% leaves the richest with $1,089 and 12 under $10; 1%, $476 and nobody under $10;
2% (the rate the film sets if the slider is left alone), $270 and nobody; 5%, $143 and nobody under $10.

**Buttons**  Try another rate · Keep playing · How does the tax work?

### How does the tax work?

| Key | Caption |
|---|---|
| `taxwork-have` | Four people have $40, $80, $120 and $160. |
| `taxwork-pay` | Each pays 5% of what they have. |
| `taxwork-paid` | That's $2, $4, $6 and $8: $20 in all. |
| `taxwork-split` | The $20 is split four ways: $5 each. |
| `taxwork-after` | Now they have $43, $81, $119 and $157. |
| `taxwork-total` | Together they still have $400. |

Each payment shows as it happens.

**Next**  Try another rate

## Which yard would you live in?

| Key | Caption | What happens |
|---|---|---|
| `veil-yard` | You can choose your yard. | Three yards side by side, trading. |
| `veil-who` | You can't choose who you'll be. | An outline jumps from square to square across the yards. |
| `veil-chance` | Each person in the yard has the same chance of being you. | The outline keeps jumping. |
| `veil-which` | Which yard would you live in? | The yards are highlighted. The visitor picks one. |

A person is drawn at random and their square is outlined. Their card:

> You have {money}. You're number {rank} of {n}, counting from the richest.

**Buttons**  Draw again · Choose another yard · Make your own yard

## Questions beside the charts in Play

Each chart in Play offers its question. Each chapter uses four people with $6, $29, $42 and $323: $400 in all.
Each ends with **Back to my yard**.

### How many people have at least this much?

| Key | Caption | What happens |
|---|---|---|
| `ccdf-bar` | Each person becomes a bar. | The squares flatten into bars. |
| `ccdf-longer` | More money, a longer bar. | The bars stretch to their lengths. |
| `ccdf-left` | Line them up on the left. | The bars stack, left edges together. |
| `ccdf-line` | This line marks {amount}. | A line appears at the end of the second-shortest bar. |
| `ccdf-count` | {count} of the {n} have at least {amount}. | The line moves on its own, stopping at each bar's end, until the visitor takes over. |
| `ccdf-try` | Move the line to try another amount. | The line is highlighted. Nothing waits for it. |

`ccdf-count` when {count} is 1: "1 of the {n} has at least {amount}." When it is {n}: "All {n} have at least {amount}."

At each bar's end: 4 have at least $6, 3 at least $29, 2 at least $42, 1 at least $323.

### How many equal shares would look like this?

| Key | Caption | What happens |
|---|---|---|
| `neff-equal` | Suppose four people share the money equally. | Four equal squares. |
| `neff-side` | This time, a square's **side** shows its share. | The squares shrink until each side is a quarter of the box's. |
| `neff-span` | Side by side, they span the box. | They line up along the bottom edge. |
| `neff-four` | Four copies of this row fill the box. | Three copies stack above. The box is full. |
| `neff-unequal` | Now give one person a larger share. | The shares become $6, $29, $42 and $323. The row still spans the box. |
| `neff-more` | The squares now cover more of the box. | Their area is shaded. |
| `neff-fits` | Their area fits into the box {neff} times. | Their area pours into a strip as wide as the box. One strip and part of another fill it. |
| `neff-name` | We call this the **effective number**. | |
| `neff-means` | It's how many equal shares would cover the same area. | |

Here {neff} is 1.5.

### How does the Gini measure inequality?

| Key | Caption | What happens |
|---|---|---|
| `gini-order` | Line everyone up from poorest to richest. | |
| `gini-steps` | Each person adds a step as tall as their money. | A staircase rises. |
| `gini-curve` | Join the corners: the **Lorenz curve**. | |
| `gini-half` | Halfway across, the poorer half has {half} of the $400. | The second corner glows. |
| `gini-even` | With equal shares, the curve would be this straight line. | |
| `gini-triangle` | This is the triangle under the line. | Shaded. |
| `gini-gap` | This is the gap between the line and the curve. | Shaded. |
| `gini-ask` | What fraction of the triangle does the gap fill? | |
| `gini-name` | That fraction is the **Gini**. Here it's {gini}. | |
| `gini-range` | Equal shares give 0. With four people, the most is 0.75. | |

Here {half} is $35 and {gini} is 0.60.

### How can I change the rules?

| Key | Caption |
|---|---|
| `rules-blocks` | These blocks tell the squares what to do. |
| `rules-bet` | Change the amount they bet. |
| `rules-ask` | What do you think will happen now? |

**Button**  Build your own game

## Speech bubbles

A square says these when the visitor seems stuck. Each fits the last input: a touch, a mouse or a key.

| Key | When | Touch | Mouse | Keyboard |
|---|---|---|---|---|
| `bubble-guess` | The guess, untouched | Tap a picture. | Click a picture. | Press 1, 2 or 3. |
| `bubble-yard` | Which yard, untouched | Tap a yard. | Click a yard. | Press 1, 2 or 3. |
| `bubble-paused` | Paused for a while | Tap ▶ to go on. | Click ▶ to go on. | Press Space to go on. |
| `bubble-plays` | Taps, clicks or keys that do nothing | It plays by itself. No need to tap. | It plays by itself. No need to click. | It plays by itself. Space pauses. |

## Labels

| Where | Words |
|---|---|
| The player | Play · Pause · Back · Speed: Slow · Normal · Fast |
| The player, for screen readers | Where you are in Learn |
| The game | Round · Your guess · This game · Before · After · Tax per round · Run 100 rounds |
| Any amount under $1 | less than $1 |
