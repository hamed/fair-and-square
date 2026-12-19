/**
 * Learn's screen (docs/learn-v2.md): over the yard's top, one caption at a time, large and centred, and under it
 * what the beat shows (the guess in pictures, your guess beside the result, the two-bets table, before and after,
 * a part's ways on). In the panel, where Play's run controls are, the player: Back, Pause, Speed, and a thin line
 * that shows where the film is (not a control). A square's speech bubble, when the visitor seems stuck. A view: it
 * shows what the runner says and forwards what the visitor does; nothing here moves the film on.
 */
import { FILLS, STROKES } from '../essay/agentStyle.ts';
import { colourOf } from '../view/render.ts';
import { Game } from '../core/game.ts';
import type { Showing } from '../view/panel.ts';
import { N, PICTURE_ROUNDS, PICTURE_SEED } from './beats.ts';
import { SPEEDS, money, type StoryRunner } from './runner.ts';
import { STORY, type ChoiceKey } from './words.en.ts';
import { wear } from '../view/icons.ts';

export class Strip {
  readonly root: HTMLElement;
  /** Over the yard's top: the words, and what the beat shows under them. main.ts keeps the room clear of it. */
  readonly say: HTMLElement;
  /** The player, in the panel where Play's run controls are. */
  readonly lead: HTMLElement;
  /** The panel's last rows: the beat's own (none yet). */
  readonly controls: HTMLDivElement;
  /** A square's words, when the visitor seems stuck: main.ts puts it over a square. */
  readonly bubble: HTMLDivElement;
  readonly words: HTMLParagraphElement;
  private readonly spoken: HTMLParagraphElement;
  private readonly extra: HTMLDivElement;
  private readonly guess: HTMLDivElement;
  private readonly menu: HTMLDivElement;
  private readonly back: HTMLButtonElement;
  private readonly pause: HTMLButtonElement;
  private readonly speed: HTMLButtonElement;
  private readonly fill: HTMLSpanElement;
  private readonly partName: HTMLSpanElement;
  private readonly runner: () => StoryRunner | null;
  private choices: HTMLButtonElement[] = [];
  private seen = -1;
  private at = -1;
  private text = '';
  private extraKey = '';
  private bubbleKey = '';
  private cue = -1;

  constructor(root: HTMLElement, runner: () => StoryRunner | null) {
    this.root = root;
    this.runner = runner;
    root.replaceChildren();
    this.say = el('div', 'say');
    this.words = el('p', 'words');
    this.spoken = el('p', 'sr-only');
    this.spoken.setAttribute('aria-live', 'polite');
    this.extra = el('div', 'extra');
    this.guess = el('div', 'choices');
    this.guess.hidden = true;
    this.menu = el('div', 'ways');
    this.menu.hidden = true;
    this.say.append(this.words, this.extra, this.guess, this.menu);
    this.bubble = el('div', 'bubble');
    this.bubble.hidden = true;
    this.bubble.setAttribute('aria-hidden', 'true');
    this.controls = el('div', 'controls storycontrols');
    // nothing of its own yet: hidden, so an empty Controls box does not show
    this.controls.hidden = true;
    root.append(this.say, this.spoken, this.bubble);

    // the player: Back, Pause, Speed, and where the film is (not a control: no scrubbing, no accidental jump)
    this.lead = el('div', 'storyrow');
    const bar = el('div', 'player');
    this.back = el('button', 'control');
    this.back.type = 'button';
    wear(this.back, 'restart', STORY.ui.back);
    this.back.addEventListener('click', () => this.runner()?.back());
    this.pause = el('button', 'control');
    this.pause.type = 'button';
    wear(this.pause, 'pause', STORY.ui.pause);
    this.pause.addEventListener('click', () => this.runner()?.pause());
    this.speed = el('button', 'control speed');
    this.speed.type = 'button';
    this.speed.addEventListener('click', () => {
      const r = this.runner();
      if (!r) return;
      const k = SPEEDS.indexOf(r.speed as (typeof SPEEDS)[number]);
      r.setSpeed(SPEEDS[(k + 1) % SPEEDS.length]);
    });
    const where = el('div', 'where');
    where.setAttribute('role', 'progressbar');
    where.setAttribute('aria-label', STORY.ui.where);
    where.setAttribute('aria-valuemin', '0');
    where.setAttribute('aria-valuemax', '100');
    this.partName = el('span', 'part');
    const line = el('span', 'line');
    this.fill = el('span', 'fill');
    line.append(this.fill);
    where.append(this.partName, line);
    bar.append(this.pause, this.back, where, this.speed);
    this.lead.append(bar);
  }

  /** A new runner: everything is built again. */
  reset(): void {
    this.seen = this.at = -1;
    this.text = this.extraKey = this.bubbleKey = '';
  }

  /** What the panel shows for the beat. */
  get showing(): Showing | null {
    return this.runner()?.showing ?? null;
  }

  /** Each frame: what the runner says, shown. */
  update(_now: number): void {
    const r = this.runner();
    if (!r || !r.beat) return;
    if (r.at !== this.at) {
      this.at = r.at;
      this.build(r);
    }
    // the words: a late beat's once its lines are done; values as the yard has them
    const text = r.wordsShown ? r.text : '';
    if (text !== this.text) {
      this.text = text;
      this.words.innerHTML = text ? text.replace(/(^|<\/strong>)([^<]+)/g, '$1<span class="ink">$2</span>').replace(/<strong>/g, '<strong class="ink">') : '';
      if (text) this.spoken.textContent = r.plain;
    }
    this.showExtra(r);
    if (r.revision !== this.seen) {
      this.seen = r.revision;
      this.state(r);
    }
    // the forced beat's cues: the choices breathe; every 6 s, a pulse runs over them
    const waiting = r.waited >= 0 && !r.paused;
    this.guess.classList.toggle('hint', waiting);
    const cue = waiting ? Math.floor(r.waited / 6) : -1;
    if (cue !== this.cue) {
      this.cue = cue;
      if (cue > 0) {
        this.guess.classList.remove('pulse');
        void this.guess.offsetWidth;
        this.guess.classList.add('pulse');
      }
    }
    const p = Math.round(100 * r.progress);
    this.fill.style.inlineSize = `${p}%`;
    this.fill.parentElement?.parentElement?.setAttribute('aria-valuenow', String(p));
  }

  /** Focus for a keyboard: the pause button (Space pauses anywhere). */
  focus(): void {
    this.pause.focus({ preventScroll: true });
  }

  private build(r: StoryRunner): void {
    const b = r.beat!;
    const c = b.controls;
    this.partName.textContent = STORY.parts[b.part];
    // the guess, as pictures: what the yard might look like after 4,000 rounds
    this.choices = [];
    this.guess.replaceChildren();
    this.guess.hidden = !c?.choices;
    for (const [k, key] of (c?.choices ?? []).entries()) {
      const button = el('button', 'choice');
      button.type = 'button';
      button.append(picture(key));
      const label = el('span', 'label');
      label.textContent = STORY.choices[key];
      const number = el('span', 'key');
      number.textContent = String(k + 1);
      number.setAttribute('aria-hidden', 'true');
      button.append(label, number);
      button.setAttribute('aria-label', `${STORY.choices[key]}. ${STORY.pictures[key]}`);
      button.addEventListener('click', () => {
        r.input('mouse');
        r.choose(key);
      });
      this.choices.push(button);
      this.guess.append(button);
    }
    // a part's ways on: the main one first
    this.menu.replaceChildren();
    this.menu.hidden = true;
    for (const [k, way] of (c?.menu ?? []).entries()) {
      const button = el('button', k === 0 ? 'way main' : 'way');
      button.type = 'button';
      button.textContent = STORY.menu[way];
      button.addEventListener('click', () => r.follow(way));
      this.menu.append(button);
    }
    this.extraKey = '';
  }

  /** What shows under the words besides the guess: your guess, before and after, the two-bets table. */
  private showExtra(r: StoryRunner): void {
    const c = r.beat?.controls;
    const compare = r.compare;
    const done = !r.playing;
    const key = `${r.at}|${c?.guessed ? r.chosen : ''}|${c?.table ?? ''}|${compare ? `${compare.before}>${compare.after}` : ''}|${done && r.beat?.end ? 'end' : ''}`;
    if (key === this.extraKey) return;
    this.extraKey = key;
    const parts: HTMLElement[] = [];
    if (c?.guessed && r.chosen) {
      const p = el('p', 'note');
      p.textContent = `${STORY.ui.yourGuess}: ${STORY.choices[r.chosen]}`;
      parts.push(p);
    }
    if (compare) {
      const p = el('p', 'note compare');
      p.textContent = `${STORY.ui.before}: ${compare.before} · ${STORY.ui.after}: ${compare.after}`;
      parts.push(p);
    }
    if (c?.table) parts.push(table(c.table));
    this.extra.replaceChildren(...parts);
    // a part's ways on show once its last lines are done
    this.menu.hidden = !(r.beat?.end && done && this.menu.childElementCount > 0);
  }

  private state(r: StoryRunner): void {
    for (const [k, button] of this.choices.entries()) button.setAttribute('aria-pressed', String(r.beat?.controls?.choices?.[k] === r.chosen));
    wear(this.pause, r.paused ? 'play' : 'pause', r.paused ? STORY.ui.play : STORY.ui.pause);
    this.pause.classList.toggle('glow', r.paused);
    const name = r.speed < 1 ? STORY.ui.slow : r.speed > 1 ? STORY.ui.fast : STORY.ui.normal;
    this.speed.textContent = `${STORY.ui.speed}: ${name}`;
    // a square's words: by how the visitor last used the page
    const said = r.bubble ? STORY.bubbles[r.bubble.key][r.device] : '';
    if (said !== this.bubbleKey) {
      this.bubbleKey = said;
      this.bubble.textContent = said;
      this.bubble.hidden = !said;
      // a screen reader hears it once
      if (said) this.spoken.textContent = said;
    }
  }

  /** Where the bubble points: the thing to do (the choices, the pause button), or null (nothing to point at). */
  get target(): DOMRect | null {
    const r = this.runner();
    if (!r?.bubble) return null;
    if (r.bubble.key === 'paused') return this.pause.getBoundingClientRect();
    if (r.bubble.key === 'guess' && !this.guess.hidden) return this.guess.getBoundingClientRect();
    return this.words.getBoundingClientRect();
  }

  /** The guess by its number (keys 1, 2, 3). */
  pick(k: number): boolean {
    const r = this.runner();
    const key = r?.beat?.controls?.choices?.[k];
    if (!r || !key) return false;
    r.input('key');
    r.choose(key);
    return true;
  }
}

/** The two bets, four ways (Why): each row a way, then the averages; what the caption names is lit. */
function table(lit: 'rows' | 'less' | 'more' | 'average'): HTMLElement {
  const T = STORY.table;
  const rows: [string, string, number, number][] = [
    [T.lose, T.lose, 81, 219],
    [T.lose, T.win, 99, 201],
    [T.win, T.lose, 99, 201],
    [T.win, T.win, 121, 179],
  ];
  const t = el('table', `bets lit-${lit}`);
  const head = el('tr', '');
  for (const h of [T.first, T.second, T.you, T.partner]) {
    const th = el('th', '');
    th.textContent = h;
    th.scope = 'col';
    head.append(th);
  }
  t.append(head);
  for (const [first, second, you, partner] of rows) {
    const tr = el('tr', '');
    const cells: [string, string][] = [
      [first, ''],
      [second, ''],
      [`$${you}`, you < 100 ? 'you less' : 'you'],
      [`$${partner}`, partner > 200 ? 'partner more' : 'partner'],
    ];
    for (const [text, cls] of cells) {
      const td = el('td', cls);
      td.textContent = text;
      tr.append(td);
    }
    t.append(tr);
  }
  const avg = el('tr', 'average');
  for (const [text, cls] of [
    [T.average, ''],
    ['', ''],
    ['$100', 'you'],
    ['$200', 'partner'],
  ] as const) {
    const td = el('td', cls);
    td.textContent = text;
    avg.append(td);
  }
  t.append(avg);
  const wrap = el('div', 'betsbox');
  const note = el('p', 'note');
  note.textContent = T.chance;
  wrap.append(t, note);
  return wrap;
}

/** The yards the pictures show (seed 2027, 16 people, a 10% stake), each by its rounds: worked out once. */
const shown = new Map<ChoiceKey, Float64Array>();
function wealthAt(key: ChoiceKey): Float64Array {
  let w = shown.get(key);
  if (!w) {
    const g = new Game(N, PICTURE_SEED, { beta: 0.1, tax: 0 });
    if (PICTURE_ROUNDS[key] > 0) g.round(PICTURE_ROUNDS[key]);
    w = Float64Array.from(g.wealth);
    shown.set(key, w);
  }
  return w;
}

/** A guess as a picture: the 16 squares, richest first, each as big as its money (one scale for all three). */
function picture(key: ChoiceKey): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 34');
  svg.setAttribute('aria-hidden', 'true');
  const w = wealthAt(key);
  const order = Array.from(w.keys()).sort((a, b) => w[b] - w[a]);
  // an equal square ($100) is 5.4 wide: sixteen of them fill the row
  const unit = 5.4 / Math.sqrt(1 / N);
  let x = (100 - order.reduce((sum, i) => sum + Math.max(0.7, unit * Math.sqrt(w[i])) + 0.8, -0.8)) / 2;
  for (const i of order) {
    const side = Math.max(0.7, unit * Math.sqrt(w[i]));
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x.toFixed(2));
    r.setAttribute('y', (32 - side).toFixed(2));
    r.setAttribute('width', side.toFixed(2));
    r.setAttribute('height', side.toFixed(2));
    r.setAttribute('fill', FILLS[colourOf(i)]);
    r.setAttribute('stroke', STROKES[colourOf(i)]);
    r.setAttribute('stroke-width', '0.6');
    svg.append(r);
    x += side + 0.8;
  }
  const floor = document.createElementNS(NS, 'path');
  floor.setAttribute('d', 'M2 32.4H98');
  floor.setAttribute('stroke', '#b9b09c');
  floor.setAttribute('stroke-width', '0.5');
  svg.append(floor);
  return svg;
}

/** The richest's money in a picture, as the guess says it (tests: the pictures match their labels). */
export function pictureRichest(key: ChoiceKey): string {
  return money(Math.max(...wealthAt(key)) * 100 * N);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}
