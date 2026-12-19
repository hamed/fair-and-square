/**
 * Learn, beat by beat: what each beat does (docs/learn-v2.md). One beat is one caption (words.en.ts, by `key`)
 * and the console lines that animate it (`run`, the stage's own script words: commands, `wait`, `until done`,
 * `until round`). Data only: the runner (runner.ts) knows no beat.
 *
 * Learn plays like a film: a beat goes on by itself once its lines are done and its caption has been read. Only
 * two beats wait for the visitor (`must`): the guess and which yard. The film's end, and each chapter's, offers
 * its ways on (`controls.menu`) and stays there.
 *
 * - `enter`: a yard built at once as the beat starts (`{seed}`: the film's seed, 2026 or Run again's).
 * - `from`: the yard as it was when that beat began (its checkpoint), the sliders as the visitor left them.
 * - `wait`: what the beat waits for. A slider wait with `after` is not forced: untouched that long, the film sets
 *   the slider itself.
 * - `late`: its words show once its lines are done (they say what the lines did).
 * - `count`: the caption's forms follow this count (words.en.ts `forms`).
 *
 * Game progress is counted (`until round`), never timed, so every visitor sees the same run.
 */
import type { BeatKey, BubbleKey, ChoiceKey, MenuKey } from './words.en.ts';

export type Wait =
  | { readonly kind: 'choose' }
  /** A widget's pick (the three yards). */
  | { readonly kind: 'pick' }
  /** A slider moved; untouched for `after` seconds, the film sets it to `to` itself. */
  | { readonly kind: 'slide'; readonly name: string; readonly after?: number; readonly to?: number };

interface Controls {
  /** The program's sliders, by name: the panel shows them, where they are in Play. */
  readonly sliders?: readonly string[];
  /** The guess's answers, as pictures. */
  readonly choices?: readonly ChoiceKey[];
  /** The ways on, at a part's end: the first is the main one. */
  readonly menu?: readonly MenuKey[];
  /** The guess the visitor made, in the yard's corner. */
  readonly guessed?: boolean;
  /** The two-bets table: its rows, then what is lit. */
  readonly table?: 'rows' | 'less' | 'more' | 'average';
  /** Before (the yard as `from` left it) and after, side by side: the richest's money, or how many are under $10. */
  readonly compare?: 'richest' | 'poor';
  /** The picked square's card, as Play has it. */
  readonly card?: boolean;
  /** A link under the words. */
  readonly link?: 'longRun';
}

/** Where a beat's words go: across the yard's top (default), or its top-left quarter (the rest a widget's). */
type WordsPlace = 'top' | 'quarter';

export interface Beat {
  readonly key: BeatKey;
  readonly part: number;
  readonly enter?: string;
  readonly from?: BeatKey;
  readonly run?: string;
  readonly wait?: Wait;
  readonly controls?: Controls;
  readonly widget?: { readonly name: string; readonly [k: string]: unknown };
  readonly words?: WordsPlace;
  readonly late?: boolean;
  readonly count?: 'poor';
  /** Forced: the film waits, cueing what to do, until the visitor does it. */
  readonly must?: boolean;
  /** What a square says while a forced beat waits. */
  readonly bubble?: BubbleKey;
  /** Met, the beat stays this many seconds before it goes on: what the visitor did is seen to land. */
  readonly linger?: number;
  /** The part ends here: its ways on show, and the film stays. */
  readonly end?: boolean;
}

/** The film's luck for first visits (owner, 2026-12-19): the long video's seed, never chosen by its result. */
export const SEED = 2026;
/** The guess's pictures: the film's seed + 1 (the long video's rerun seed), at the round its richest reaches each amount. */
export const PICTURE_SEED = 2027;
export const PICTURE_ROUNDS: Readonly<Record<ChoiceKey, number>> = { '100': 0, '400': 307, '1200': 2548 };
/** The film: 16 people, $100 each, a stake of 10% of the poorer one's money, no tax, 4,000 rounds. */
export const N = 16;
export const ROUNDS = 4000;
/** "Less than $10": a share of the $1,600. */
export const POOR = 10 / 1600;
/** The fast-forward's pace, trades a second: 500 rounds a second with 16, about 8 s to round 4,000. */
const RATE = 4000;
/** How long the tax experiment runs. */
export const TAX_ROUNDS = 100;
/** The tax the film sets itself if the visitor leaves the slider alone. */
export const TAX_DEFAULT = 0.02;

/** Everyone out of sight, nothing playing, nothing on top: where a yard built from scratch starts. */
const clean = 'veil on; pause; fx chart off; guide off; stakes off; taxes off; divide off; glow off; badge off; be off; money off; meet off; tag off; dollars off; speed 1; look manga; zoom yard';
/** The film's yard. */
const film = (seed: string | number) => `n ${N}; seed ${seed}; rule beta 0.1; rule tax 0`;
/** The film's game as played: the demo trade between squares 0 and 1, then the rounds. */
const played = (rounds: number) => `${film('{seed}')}; room; finish; meet 0 1; duel 0 1; meet off; ${rounds ? `round ${rounds}; ` : ''}finish`;

export const BEATS: readonly Beat[] = [
  // ——— the film: the opening ———
  { key: 'yard', part: 0, run: `${clean}; until done; fx trade toss; fx tax off; ${film(SEED)}; pose fold; finish; money fill; until done; money split; until done; face all camera 3` },
  { key: 'start', part: 0, run: 'face all glad; tag all; wait 2.4; tag off' },
  { key: 'question', part: 0, run: 'room; until done' },
  { key: 'meet', part: 0, run: 'meet 0 1; face 0 glad; face 1 glad; until done; tag 0 1' },
  { key: 'bet', part: 0, run: 'stakes on; wait 0.8' },
  // a real trade, before round 1: nothing is undone (owner, 2026-12-19)
  { key: 'coin', part: 0, run: 'speed 0.8; duel 0 1; stakes off; until done; speed 1' },
  { key: 'area', part: 0, run: 'glow body 0; glow body 1; wait 1.6; glow off' },
  // a preview of their next bet: nothing is bet
  { key: 'rule', part: 0, run: 'stakes on; glow stake poorer; wait 2.4; glow off; stakes off' },
  { key: 'round', part: 0, run: 'tag off; meet off; room; until done; meet; until done; round; until done; meet; until done; round; until done' },
  { key: 'guess', part: 0, controls: { choices: ['100', '400', '1200'] }, wait: { kind: 'choose' }, must: true, bubble: 'guess', linger: 1.2 },
  // ——— the film: the result ———
  { key: 'see', part: 0, run: `until done; fx trade off; badge round on; play ${RATE}; until round ${ROUNDS}; pause`, controls: { guessed: true } },
  { key: 'richest', part: 0, run: 'face richest cheer 3', controls: { guessed: true } },
  { key: 'poor', part: 0, run: `glow body under ${POOR}`, count: 'poor', controls: { guessed: true } },
  { key: 'fair', part: 0, run: 'glow off; face all camera 2', controls: { guessed: true, menu: ['why', 'rule', 'yard', 'again'] }, end: true },

  // ——— why did this happen? two people, you and your partner: a worked example, not luck ———
  { key: 'why-start', part: 1, enter: `${clean}; fx trade toss; fx tax off; n 2; seed ${SEED}; rule beta 0.1; rule tax 0; dollars 300; room; finish; meet 0 1; split 0.333333; finish; veil off; tag 0 1` },
  { key: 'why-bet', part: 1, run: 'stakes on; wait 0.8' },
  { key: 'why-lose', part: 1, run: 'speed 0.8; duel 0 1 win 1; stakes off; until done; speed 1' },
  { key: 'why-ask', part: 1, run: 'stakes on; glow stake poorer; wait 1.2' },
  { key: 'why-nine', part: 1, run: 'glow off; speed 0.8; duel 0 1 win 0; stakes off; until done; speed 1' },
  { key: 'why-99', part: 1, run: 'face 0 rest 2' },
  // back to $100 and $200 (two players are drawn the same height, each as wide as its money: owner, 2026-10-22)
  { key: 'why-first', part: 1, run: 'split 0.333333; until done' },
  { key: 'why-first-99', part: 1, run: 'speed 0.8; duel 0 1 win 0; until done; wait 0.6; duel 0 1 win 1; until done; speed 1' },
  { key: 'why-four', part: 1, controls: { table: 'rows' } },
  { key: 'why-less', part: 1, controls: { table: 'less' } },
  { key: 'why-more', part: 1, controls: { table: 'more' } },
  { key: 'why-average', part: 1, controls: { table: 'average' } },
  { key: 'why-share', part: 1, run: 'split 0.333333; until done; glow stake poorer; stakes on; wait 2; stakes off; glow off' },
  // the film's own game again, from everyone equal to round 4,000
  { key: 'why-yard', part: 1, enter: `${clean}; fx trade off; fx tax off; ${played(0)}; veil off`, run: `badge round on; play ${RATE}; until round ${ROUNDS}; pause` },
  { key: 'why-end', part: 1, run: `face richest cheer 3; glow body under ${POOR}`, controls: { link: 'longRun', menu: ['rule', 'yard'] }, end: true },

  // ——— what if we change a rule? from the visitor's yard at round 4,000 ———
  { key: 'tax-what', part: 2, enter: `${clean}; fx trade off; fx tax off; ${played(ROUNDS)}; veil off; badge round on`, controls: { sliders: ['tax'] } },
  // not forced: untouched, the film sets 2% itself
  { key: 'tax-choose', part: 2, from: 'tax-what', run: 'glow slider tax', controls: { sliders: ['tax'] }, wait: { kind: 'slide', name: 'tax', after: 6, to: TAX_DEFAULT } },
  // one round of tax at the visitor's rate, shown: what a rate means
  { key: 'tax-pay', part: 2, run: 'glow off; fx tax on; taxes on; until done; speed 0.6; levy; until levy pot', controls: { sliders: ['tax'] } },
  { key: 'tax-split', part: 2, run: 'wait 0.4; until levy back; speed 1', controls: { sliders: ['tax'] } },
  // the same yard, the same pairings and coin flips (the dice go by round): only the rate differs
  { key: 'tax-result', part: 2, from: 'tax-what', run: `fx tax off; play 400; until round +${TAX_ROUNDS}; pause`, late: true, controls: { sliders: ['tax'], compare: 'richest' } },
  { key: 'tax-poor', part: 2, run: `glow body under ${POOR}`, count: 'poor', controls: { sliders: ['tax'], compare: 'poor', menu: ['another', 'keep', 'taxwork'] }, end: true },

  // ——— how does the tax work? four people, $400 ———
  { key: 'taxwork-have', part: 3, enter: `${clean}; fx trade piece; fx tax on; n 4; seed ${SEED}; rule beta 0.1; rule tax 0.05; room; finish; give 0 3 0.15; give 1 2 0.05; finish; veil off; tag all` },
  { key: 'taxwork-pay', part: 3, run: 'taxes on; until done; wait 0.6' },
  { key: 'taxwork-paid', part: 3, run: 'speed 0.5; levy; until levy pot' },
  { key: 'taxwork-split', part: 3, run: 'wait 0.6; until levy split' },
  { key: 'taxwork-after', part: 3, run: 'wait 0.4; until levy back; speed 1' },
  { key: 'taxwork-total', part: 3, controls: { menu: ['another', 'keep'] }, end: true },

  // ——— which yard would you live in? three yards, each its own rules ———
  { key: 'veil-yard', part: 4, enter: `${clean}; fx trade piece; fx tax on; ${film('{seed}')}; room; finish`, run: 'veil on; divide on', widget: { name: 'yards', phase: 'show' }, words: 'quarter' },
  { key: 'veil-who', part: 4, widget: { name: 'yards', phase: 'hop' }, words: 'quarter' },
  { key: 'veil-chance', part: 4, widget: { name: 'yards', phase: 'hop' }, words: 'quarter' },
  // the visitor chooses: nobody does it for them
  { key: 'veil-which', part: 4, widget: { name: 'yards', phase: 'pick' }, wait: { kind: 'pick' }, words: 'quarter', must: true, bubble: 'yard' },
  // the chosen yard grows into the yard; chance picks who you are in it
  { key: 'veil-card', part: 4, widget: { name: 'yards', phase: 'grow' }, run: 'divide off; veil off; wait 1.2; room; until done; lottery; until done', late: true, controls: { card: true, menu: ['draw', 'choose', 'own'] }, end: true },
];

/** Run again: the film's yard, everyone equal again, with a new seed (new pairings, new coin flips), ready to fast-forward. */
export function rerunLines(seed: number): string {
  return `${clean}; fx trade off; fx tax off; ${played(0).replace('{seed}', String(seed))}; veil off`;
}

/** Each part's first beat. */
export const PART_STARTS: readonly number[] = BEATS.reduce<number[]>((starts, b, k) => (k === 0 || b.part !== BEATS[k - 1].part ? [...starts, k] : starts), []);

/** The beat with this key. */
export function beatAt(key: BeatKey, beats: readonly Beat[] = BEATS): number {
  return beats.findIndex((b) => b.key === key);
}

/** A beat's lines, one command each. */
export function linesOf(text: string | undefined): string[] {
  return (text ?? '')
    .split(/[;\n]/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}
