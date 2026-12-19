/**
 * Learn's words, English: every caption, button and label of Learn, keyed by beat. The source is
 * docs/learn-v2-script.md; this file only carries it. beats.ts says what each beat does. A translation swaps this
 * file and keeps the beats.
 *
 * Words in braces are filled in from the running yard; an amount carries its own dollar sign ({richest} is
 * "$1,449", or "less than $1"). **Bold** marks a new word the first time it appears.
 *
 * A caption that counts people has forms (`FORMS`): its zero, one and all forms, by the beat's count.
 */
export const STORY = {
  /** Learn's parts: the film, then the chapters the film's end offers. */
  parts: ['The film', 'Why did this happen?', 'What if we change a rule?', 'How does the tax work?', 'Which yard would you live in?'],
  beats: {
    // ——— the film: the opening ———
    yard: 'Sixteen people live in this **yard**.',
    start: 'Each starts with $100.',
    question: 'How far apart will they end up?',
    meet: 'Two of them meet.',
    bet: 'Both bet $10.',
    coin: 'A fair coin decides who gets the $20.',
    area: "A square's area shows its money.",
    rule: 'Both bet 10% of what the poorer one has.',
    round: 'Each **round**, everyone plays once with a random partner.',
    guess: 'After 4,000 rounds, how much will the richest have?',
    // ——— the film: the result ———
    see: "Let's see.",
    richest: 'The richest has {richest} of the $1,600.',
    poor: '{poor} of the 16 have less than $10.',
    fair: 'Everyone had the same chance of winning each bet.',
    // ——— why did this happen? ———
    'why-start': 'You have $100. Your partner has $200.',
    'why-bet': "You're poorer, so you both bet $10.",
    'why-lose': 'You lose. Now you have $90.',
    'why-ask': 'Then you win. How much do you get back?',
    'why-nine': 'You get $9: 10% of $90.',
    'why-99': 'One loss, one win: you have $99.',
    'why-first': 'What if you win first?',
    'why-first-99': 'You win $10, then lose $11: $99 again.',
    'why-four': 'Two bets can go four ways.',
    'why-less': 'Three times out of four, you end up with less.',
    'why-more': 'Three times out of four, your partner ends up with more.',
    'why-average': 'Yet both averages stay where they started.',
    'why-share': 'The same $10 is 10% of your money, but 5% of theirs.',
    'why-yard': 'In the yard, the total stays $1,600.',
    'why-end': 'Most end up with very little. One holds most of the money.',
    // ——— what if we change a rule? ———
    'tax-what': 'What if everyone paid a **tax** each round?',
    'tax-choose': 'Choose a tax rate.',
    'tax-pay': 'Each pays {tax} of what they have.',
    'tax-split': 'The money collected is split equally among all 16.',
    'tax-result': 'After 100 rounds, the richest has {richest}.',
    'tax-poor': '{poor} of the 16 have less than $10.',
    // ——— how does the tax work? ———
    'taxwork-have': 'Four people have $40, $80, $120 and $160.',
    'taxwork-pay': 'Each pays 5% of what they have.',
    'taxwork-paid': "That's $2, $4, $6 and $8: $20 in all.",
    'taxwork-split': 'The $20 is split four ways: $5 each.',
    'taxwork-after': 'Now they have $43, $81, $119 and $157.',
    'taxwork-total': 'Together they still have $400.',
    // ——— which yard would you live in? ———
    'veil-yard': 'You can choose your yard.',
    'veil-who': "You can't choose who you'll be.",
    'veil-chance': 'Each person in the yard has the same chance of being you.',
    'veil-which': 'Which yard would you live in?',
    'veil-card': "You have {money}. You're number {rank} of {n}, counting from the richest.",
  },
  /** A caption's other forms, by the count its beat names: none, one, or everyone. */
  forms: {
    poor: { zero: 'Nobody has less than $10.', one: '1 of the 16 has less than $10.' },
    'tax-poor': { zero: 'Nobody has less than $10.', one: '1 of the 16 has less than $10.' },
  } as Partial<Record<string, { readonly zero?: string; readonly one?: string; readonly all?: string }>>,
  /** The guess's three answers: each button's words, and what a screen reader says of its picture. */
  choices: {
    '100': 'Around $100',
    '400': 'Around $400',
    '1200': 'Around $1,200',
  },
  pictures: {
    '100': 'Everyone still has about $100.',
    '400': 'The richest has about $400. The rest are spread out.',
    '1200': 'The richest has about $1,200. Most have almost nothing.',
  },
  /** The ways on at the end of a part. */
  menu: {
    why: 'Why did this happen?',
    rule: 'What if we change a rule?',
    yard: 'Which yard would you live in?',
    again: 'Run again',
    another: 'Try another rate',
    keep: 'Keep playing',
    taxwork: 'How does the tax work?',
    draw: 'Draw again',
    choose: 'Choose another yard',
    own: 'Make your own yard',
  },
  /** A link under a caption. */
  links: {
    longRun: 'What happens in the long run?',
  },
  /** What a square says when the visitor seems stuck, by their last input: a touch, a mouse, a key. */
  bubbles: {
    guess: { touch: 'Tap a picture.', mouse: 'Click a picture.', key: 'Press 1, 2 or 3.' },
    yard: { touch: 'Tap a yard.', mouse: 'Click a yard.', key: 'Press 1, 2 or 3.' },
    paused: { touch: 'Tap ▶ to go on.', mouse: 'Click ▶ to go on.', key: 'Press Space to go on.' },
    plays: { touch: 'It plays by itself. No need to tap.', mouse: 'It plays by itself. No need to click.', key: 'It plays by itself. Space pauses.' },
  },
  /** The two-bets table (why-four to why-average). */
  table: {
    first: 'First bet',
    second: 'Second bet',
    you: 'You',
    partner: 'Your partner',
    lose: 'Lose',
    win: 'Win',
    average: 'Average',
    chance: 'Each row has a 1 in 4 chance.',
  },
  ui: {
    story: 'Learn',
    play: 'Play',
    pause: 'Pause',
    back: 'Back',
    speed: 'Speed',
    slow: 'Slow',
    normal: 'Normal',
    fast: 'Fast',
    /** The player's progress line, for screen readers. */
    where: 'Where you are in Learn',
    you: 'You',
    yourGuess: 'Your guess',
    thisGame: 'This game',
    before: 'Before',
    after: 'After',
    /** Any amount under a dollar. */
    lessThan1: 'less than $1',
    be: 'Be a square',
    /** One of the three yards, by its place (1, 2, 3), as the panel names it when it is looked at. */
    yardName: 'Yard {k}',
    /** A yard's button, to a screen reader: what a reader sees in it (its rules stay hidden, as they are to the eye). */
    yardSays: 'Yard {k}: its squares hold {shares} of the money, richest first',
    round: 'Round',
    trades: 'Trades',
    /** The program as a few blocks. */
    blocks: {
      program: 'The rules of this yard',
      start: 'when started',
      squares: 'squares',
      forever: 'forever',
      trade: 'trade, stake',
      tax: 'tax',
      shared: 'shared equally',
      less: 'less',
      more: 'more',
    },
    gini: 'Gini',
  },
} as const;

export type BeatKey = keyof typeof STORY.beats;
export type ChoiceKey = keyof typeof STORY.choices;
export type MenuKey = keyof typeof STORY.menu;
export type BubbleKey = keyof typeof STORY.bubbles;
