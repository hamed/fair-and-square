/**
 * Learn's runner (docs/learn-v2.md): beats (beats.ts) played on a session like a film. Headless: the strip
 * (strip.ts) only shows what it says and forwards what the visitor does.
 *
 * A beat starts by building its yard (`enter`) or taking one back (`from`), saving a checkpoint (the session's
 * share link and its view's state), configuring its widget and starting its lines as a script. It goes on by
 * itself once its lines are done, what it waits for is done, and its caption has been up long enough to read.
 * Nothing the visitor does skips ahead: there is no Next. Pause freezes it; Back plays the beat again from its
 * checkpoint, or, within its first second, the one before. A part's last beat offers its ways on and stays.
 *
 * Only two beats are forced (the guess, which yard). While one waits, a square speaks every few seconds; it does
 * too when Learn has been paused a while, or when taps and keys that do nothing suggest the visitor expects them
 * to move it on.
 *
 * It knows no beat: only the waits, the controls and the widget contract.
 */
import { Session, share, type ViewState } from '../console/session.ts';
import { BEATS, PART_STARTS, POOR, SEED, beatAt, linesOf, rerunLines, type Beat } from './beats.ts';
import { STORY, type BubbleKey, type ChoiceKey, type MenuKey } from './words.en.ts';
import type { Widget, WidgetEvent, Widgets } from './widgets.ts';
import type { Showing } from '../view/panel.ts';
import type { AnalyticsData, AnalyticsEvent } from '../analytics.ts';

/** The page the story plays on. */
export interface StoryHost {
  session(): Session;
  setSession(s: Session): void;
  /** The story is over, or left. */
  ended(): void;
  /** Out of Learn: to Play (Keep playing), or to the rules' blocks (Make your own yard). */
  leave?(to: 'play' | 'rules'): void;
  analytics?(event: AnalyticsEvent, data: AnalyticsData): void;
}

interface Checkpoint {
  readonly hash: string;
  readonly view: ViewState;
}

/** How the visitor last used the page: what a speech bubble's tip says. */
export type Device = 'touch' | 'mouse' | 'key';

/** The speeds the player offers. */
export const SPEEDS = [0.75, 1, 1.5] as const;
/** How long a caption stays up at the least: a second, and a second for every 12 characters. */
export function readingTime(text: string): number {
  return 1 + text.length / 12;
}
/** A forced beat's wait: seconds before a square speaks, and between its tips; how long each stays. */
export const BUBBLE_AFTER = 12;
const BUBBLE_FOR = 5;
/** Paused this long, a square says how to go on (once a pause). */
const PAUSED_AFTER = 20;
/** Taps, clicks or keys that do nothing: this many within this long, and a square says it plays by itself (at most twice a visit). */
const POKES = 2;
const POKE_WINDOW = 3;
const POKE_BUBBLES = 2;
/** Back within this long of a beat's start goes to the beat before; later, it plays this one again. */
const BACK_AGAIN = 1;
/** The script name the story's lines run under. */
const SCRIPT = 'story';
let runSequence = 0;

export class StoryRunner {
  readonly beats: readonly Beat[];
  /** The beat on stage, -1 before the first (or after leaving). */
  at = -1;
  /** Frozen: nothing plays, nothing goes on. */
  paused = false;
  /** The player's speed: the lines, the animations and the reading time go this much faster. */
  speed = 1;
  /** How the visitor last used the page. */
  device: Device = 'mouse';
  /** The visitor's guess. */
  chosen: ChoiceKey | null = null;
  /** What a square is saying, and for how much longer (s). */
  bubble: { readonly key: BubbleKey; left: number } | null = null;
  /** Seconds a forced beat has waited for the visitor (−1: none waits); the strip's cues follow it. */
  waited = -1;
  /** The film's luck: 2026, or Run again's. */
  seed = SEED;
  /** Before and after, for a beat that compares (the yard as `from` left it). */
  before: { readonly richest: number; readonly poor: number } | null = null;
  /** Bumps whenever what the strip shows changes. */
  revision = 0;
  private met = false;
  private sinceMet = 0;
  /** Seconds since the beat began, and since its words have shown (both at the film's speed). */
  private since = 0;
  private read = 0;
  /** Seconds a slider wait has gone untouched. */
  private untouched = 0;
  private startValues = new Map<string, number>();
  private readonly checkpoints: (Checkpoint | undefined)[] = [];
  /** Where Learn was left: it resumes there. */
  private resumeAt = -1;
  private pausedFor = 0;
  private pausedSaid = false;
  private pokes: number[] = [];
  private pokeBubbles = 0;
  private clock = 0;
  private mounted: { name: string; widget: Widget } | null = null;
  private readonly told = new Map<string, WidgetEvent>();
  private readonly host: StoryHost;
  private readonly widgets: Widgets;
  private analyticsRun = 0;
  private readonly partsSeen = new Set<number>();
  private readonly questionsSeen = new Set<string>();
  private readonly answers = new Map<string, { answer: string; attempt: number }>();
  private completed = false;
  /** The trading rate as the beat began: given back if its lines are cut short. */
  private rateAt: number | null = null;

  constructor(host: StoryHost, widgets: Widgets = {}, beats: readonly Beat[] = BEATS) {
    this.host = host;
    this.widgets = widgets;
    this.beats = beats;
  }

  get session(): Session {
    return this.host.session();
  }

  get beat(): Beat | null {
    return this.beats[this.at] ?? null;
  }

  get part(): number {
    return this.beat?.part ?? 0;
  }

  /** The beat's lines are still playing. */
  get playing(): boolean {
    return this.host.session().script?.name === SCRIPT;
  }

  /** What the beat waits for has been done (or it waits for nothing). */
  get done(): boolean {
    return this.met || !this.beat?.wait;
  }

  /** Its caption shows: a `late` beat's once its lines are done. */
  get wordsShown(): boolean {
    return !this.beat?.late || !this.playing;
  }

  /** A forced beat waits for the visitor now. */
  get forcing(): boolean {
    return !!this.beat?.must && !this.met;
  }

  /** Where the film is in its part, 0 to 1. */
  get progress(): number {
    const b = this.beat;
    if (!b) return 0;
    const from = PART_STARTS[b.part];
    const to = PART_STARTS[b.part + 1] ?? this.beats.length;
    return (this.at - from + (this.done && !this.playing ? 1 : 0.5)) / (to - from);
  }

  /** From the start, or where Learn was left (its checkpoint: the yard as it was then). */
  start(): void {
    this.paused = false;
    const k = this.resumeAt;
    this.resumeAt = -1;
    if (k >= 0 && this.checkpoints[k]) {
      this.restore(this.checkpoints[k]!);
      this.go(k);
      return;
    }
    this.analyticsRun = 0;
    this.partsSeen.clear();
    this.questionsSeen.clear();
    this.answers.clear();
    this.completed = false;
    this.chosen = null;
    this.seed = SEED;
    this.go(0);
  }

  /** A part's first beat (a chapter): its yard is built at once. */
  enterPart(p: number): void {
    const k = PART_STARTS[Math.max(0, Math.min(PART_STARTS.length - 1, p))];
    this.go(k);
  }

  /** The story is over (or left): what it put on top comes off; the yard stays as it is. */
  end(): void {
    this.leave();
    this.host.ended();
  }

  /** Leaving: the widget goes, the beat's lines stop, the overlays come off. The yard stays; Learn resumes here. */
  leave(): void {
    if (this.at >= 0) this.resumeAt = this.at;
    this.unmount();
    const s = this.host.session();
    this.cut(s);
    s.transit.holdAt = null;
    if (s.goal?.kind === 'levy') s.goal = null;
    s.run(`veil off; fx chart off; guide off; stakes off; taxes off; divide off; glow off; badge off; money off; tag off; dollars off; speed 1${s.transit.trade === 'toss' ? '; fx trade piece' : ''}`);
    if (s.partners !== null) s.cancelMeeting();
    s.standing = false;
    s.band = null;
    s.recompile();
    this.at = -1;
    this.paused = false;
    this.bubble = null;
    this.waited = -1;
    this.touch();
  }

  // ——— the player ———

  pause(on = !this.paused): void {
    if (on === this.paused) return;
    this.paused = on;
    this.pausedFor = 0;
    this.pausedSaid = false;
    if (this.bubble?.key === 'paused') this.bubble = null;
    this.emit('learn_action', { action: 'pause', paused: on, beat: this.beat?.key ?? '' });
    this.touch();
  }

  setSpeed(x: number): void {
    if (x === this.speed) return;
    this.speed = x;
    this.emit('learn_action', { action: 'speed', speed: x, beat: this.beat?.key ?? '' });
    this.touch();
  }

  /** Back: this beat again from its start; within its first second, the one before (never past its part's start). */
  back(): void {
    const b = this.beat;
    if (!b) return;
    const first = PART_STARTS[b.part];
    const k = this.since > BACK_AGAIN || this.at === first ? this.at : this.at - 1;
    this.emit('learn_action', { action: 'back', beat: b.key });
    const cp = this.checkpoints[k];
    if (cp && !this.beats[k].enter) this.restore(cp);
    this.paused = false;
    this.go(k);
  }

  // ——— what the visitor does ———

  /** Any input: the visitor's device noted, a square's tip put away. */
  input(device: Device): void {
    this.device = device;
    if (this.bubble) {
      this.bubble = null;
      this.touch();
    }
  }

  /** A tap, click or key that does nothing (the visitor may expect it to move the film on). */
  poke(device: Device): void {
    this.device = device;
    const b = this.beat;
    if (!b) return;
    if (this.paused) return this.say('paused');
    if (this.forcing && b.bubble) return this.say(b.bubble);
    this.pokes = this.pokes.filter((t) => this.clock - t < POKE_WINDOW);
    this.pokes.push(this.clock);
    if (this.pokes.length >= POKES && this.pokeBubbles < POKE_BUBBLES) {
      this.pokeBubbles++;
      this.pokes = [];
      this.say('plays');
    }
  }

  /** A slider in the panel moved: by the visitor, or by the film for them. */
  slide(name: string, value: number, by: 'visitor' | 'film' = 'visitor'): void {
    const s = this.host.session();
    s.slide(name, value);
    const w = this.beat?.wait;
    if (w?.kind === 'slide' && w.name === name) {
      if (by === 'visitor') this.answer('tax_rate', String(+value.toFixed(4)), { method: 'manual', tax: value });
      this.satisfy();
    }
    this.touch();
  }

  /** The visitor's guess. */
  choose(key: ChoiceKey): void {
    if (!this.beat?.controls?.choices?.includes(key)) return;
    this.chosen = key;
    this.answer('prediction', key, { method: 'manual' });
    this.host.session().run('face all curious; face all camera 2');
    if (this.beat.wait?.kind === 'choose') this.satisfy();
    this.touch();
  }

  /** One of a part's ways on. */
  follow(way: MenuKey): void {
    this.ensureAnalytics();
    const chapter = (p: number) => {
      this.emit('learn_chapter', { chapter: STORY.parts[p], source: this.beat?.key ?? '' });
      this.enterPart(p);
    };
    this.paused = false;
    switch (way) {
      case 'why':
        return chapter(1);
      case 'rule':
        return chapter(2);
      case 'taxwork':
        return chapter(3);
      case 'yard':
        return chapter(4);
      case 'again':
        return this.again();
      case 'another':
        return this.go(beatAt('tax-choose', this.beats));
      case 'choose':
        return this.go(beatAt('veil-which', this.beats));
      case 'draw': {
        // chance picks again, in the same yard
        const s = this.host.session();
        if (s.script?.name === SCRIPT) s.script = null;
        s.start(SCRIPT, ['be off', 'lottery', 'until done']);
        this.read = 0;
        this.touch();
        return;
      }
      case 'keep':
      case 'own':
        this.emit('learn_action', { action: way, beat: this.beat?.key ?? '' });
        if (this.host.leave) this.host.leave(way === 'own' ? 'rules' : 'play');
        else this.end();
        return;
    }
  }

  /** Run again: everyone equal again, a new seed (new pairings, new coin flips), straight to the fast-forward. */
  again(): void {
    this.seed = 1 + Math.floor(Math.random() * 2 ** 31);
    const s = new Session();
    s.band = this.host.session().band;
    s.runAtOnce('enter', linesOf(rerunLines(this.seed)));
    this.host.setSession(s);
    this.emit('learn_rerun', { seed: this.seed });
    this.go(beatAt('see', this.beats));
  }

  /** Each frame: `dt` at the film's speed (0 when paused), `real` as the clock goes. */
  frame(dt: number, real = dt): void {
    const b = this.beat;
    if (!b) return;
    this.clock += real;
    if (this.bubble) {
      this.bubble.left -= real;
      if (this.bubble.left <= 0) {
        this.bubble = null;
        this.touch();
      }
    }
    if (this.paused) {
      this.pausedFor += real;
      if (this.pausedFor >= PAUSED_AFTER && !this.pausedSaid) {
        this.pausedSaid = true;
        this.say('paused');
      }
      return;
    }
    const s = this.host.session();
    this.mounted?.widget.frame?.(dt);
    this.since += dt;
    if (this.met) this.sinceMet += dt;
    if (this.wordsShown) this.read += dt;
    // a forced beat: a square speaks every BUBBLE_AFTER seconds until the visitor acts
    if (this.forcing) {
      const was = this.waited;
      this.waited = Math.max(0, this.waited) + real;
      if (b.bubble && Math.floor(this.waited / BUBBLE_AFTER) > Math.floor(Math.max(0, was) / BUBBLE_AFTER)) this.say(b.bubble);
    } else if (this.waited >= 0) {
      this.waited = -1;
      this.touch();
    }
    if (!this.met) this.watch(b, s);
    // a slider left alone: the film sets it (not forced)
    const w = b.wait;
    if (w?.kind === 'slide' && !this.met && w.after !== undefined && w.to !== undefined) {
      this.untouched += dt;
      if (this.untouched >= w.after) this.slide(w.name, w.to, 'film');
    }
    if (this.playing || !this.done) return;
    if (this.met && this.sinceMet < (b.linger ?? 0)) return;
    if (this.read < readingTime(this.plain)) return;
    if (b.end) {
      if (b.part === 0 && !this.completed) {
        this.completed = true;
        this.emit('learn_complete', { seed: this.seed });
      }
      return;
    }
    this.go(this.at + 1);
  }

  /** The beat's words, its {values} filled in from the yard (HTML: **new words** in <strong>). */
  get text(): string {
    const b = this.beat;
    if (!b) return '';
    const s = this.host.session();
    let words: string = STORY.beats[b.key];
    const forms = STORY.forms[b.key];
    if (forms && b.count === 'poor') {
      const c = poorOf(s);
      words = (c === 0 ? forms.zero : c === 1 ? forms.one : c === s.game.n ? forms.all : undefined) ?? words;
    }
    return fill(words, s);
  }

  /** The beat's words as plain text (for screen readers, the reading time and tests). */
  get plain(): string {
    return this.text.replace(/<\/?strong>/g, '').replace(/&amp;/g, '&');
  }

  /** What the panel shows: the beat's own sliders, and the card when it asks. */
  get showing(): Showing {
    const c = this.beat?.controls;
    return { sliders: [...(c?.sliders ?? [])], controls: [], charts: false, marks: [], ...(c?.card ? { card: true } : {}) };
  }

  /** Before and after, for a beat that compares: in words ready to show. */
  get compare(): { readonly before: string; readonly after: string } | null {
    const kind = this.beat?.controls?.compare;
    if (!kind || !this.before || this.playing) return null;
    const s = this.host.session();
    if (kind === 'richest') return { before: money(this.before.richest), after: money(richestOf(s)) };
    return { before: String(this.before.poor), after: String(poorOf(s)) };
  }

  // ——— internals ———

  /** The visitor acts on the panel's own sliders too: one moved past where the beat began meets its wait. */
  private watch(b: Beat, s: Session): void {
    const w = b.wait;
    if (w?.kind !== 'slide') return;
    const v = s.game.run.sliders.get(w.name);
    if (v !== undefined && Math.abs(v - (this.startValues.get(w.name) ?? v)) > 1e-9) {
      this.answer('tax_rate', String(+v.toFixed(4)), { method: 'manual', tax: v });
      this.satisfy();
    }
  }

  private say(key: BubbleKey): void {
    this.bubble = { key, left: BUBBLE_FOR };
    this.touch();
  }

  private go(k: number): void {
    const b = this.beats[k];
    if (!b) return;
    this.cut(this.host.session());
    // the yard this beat starts from: built at once, or taken back as an earlier beat left it
    if (b.enter) {
      const s = new Session();
      s.band = this.host.session().band;
      s.runAtOnce('enter', linesOf(b.enter.replaceAll('{seed}', String(this.seed))));
      this.host.setSession(s);
    } else if (b.from) {
      const cp = this.checkpoints[beatAt(b.from, this.beats)];
      if (cp) {
        const was = this.host.session();
        const keep = (b.controls?.sliders ?? []).map((name) => [name, was.game.run.sliders.get(name)] as const);
        this.restore(cp);
        const s = this.host.session();
        for (const [name, v] of keep) if (v !== undefined) s.slide(name, v);
      }
    }
    const s = this.host.session();
    // before: the yard as `from` left it (a later beat that compares keeps it)
    if (b.controls?.compare && b.from) this.before = { richest: richestOf(s), poor: poorOf(s) };
    // the beat starts here: kept, so Back (and a later beat's `from`) can take it back exactly
    this.checkpoints[k] = { hash: s.share(), view: s.viewState() };
    this.at = k;
    this.since = this.read = this.sinceMet = this.untouched = 0;
    this.met = false;
    this.waited = b.must ? 0 : -1;
    this.bubble = null;
    this.startValues = new Map([...s.game.run.sliders.entries()]);
    this.rateAt = s.rate;
    this.ensureAnalytics();
    if (!this.partsSeen.has(b.part)) {
      this.partsSeen.add(b.part);
      this.emit('learn_progress', { part: b.part, chapter: STORY.parts[b.part] });
    }
    const question = b.wait?.kind === 'choose' ? 'prediction' : b.wait?.kind === 'pick' ? 'yard' : b.wait?.kind === 'slide' ? 'tax_rate' : '';
    if (question && !this.questionsSeen.has(question)) {
      this.questionsSeen.add(question);
      this.emit('learn_choice_shown', { question });
    }
    if (b.key === 'richest') this.emit('learn_reveal', { seed: this.seed, prediction: this.chosen ?? '', richest: Math.round(richestOf(s)), poor: poorOf(s) });
    // the widget first: it may hand the story another session, which the lines then play on
    if (b.widget) this.mountOrConfig(b.widget);
    else this.unmount();
    const lines = linesOf(b.run);
    const now = this.host.session();
    if (now.script?.name === SCRIPT) now.script = null;
    if (lines.length) now.start(SCRIPT, lines);
    this.touch();
  }

  /** The beat's lines, if still playing, stop here; a trading rate they set for a while goes back to the beat's start. */
  private cut(s: Session): void {
    if (s.script?.name !== SCRIPT) return;
    s.script = null;
    s.rate = this.rateAt;
  }

  private restore(cp: Checkpoint): void {
    const s = Session.load(cp.hash);
    s.applyViewState(cp.view);
    // the yard as it was a moment ago: everyone goes from where they stand to the beat's places, nobody jumps
    if (s.game.n === this.host.session().game.n) s.stage.takePlaces(this.host.session().stage);
    this.host.setSession(s);
  }

  private mountOrConfig(beat: NonNullable<Beat['widget']>): void {
    const { name } = beat;
    const told = this.told.get(name);
    const spec = told ? { ...beat, told } : beat;
    if (this.mounted?.name === name) {
      this.mounted.widget.config(spec);
      return;
    }
    this.unmount();
    const widget = this.widgets[name];
    if (!widget) return;
    this.mounted = { name, widget };
    widget.mount(
      {
        session: () => this.host.session(),
        setSession: (s) => this.host.setSession(s),
        emit: (e) => this.event(e),
      },
      spec,
    );
  }

  private unmount(): void {
    this.mounted?.widget.cleanup();
    this.mounted = null;
  }

  private event(e: WidgetEvent): void {
    if (this.mounted) this.told.set(this.mounted.name, e);
    const w = this.beat?.wait;
    if (e.kind === 'picked' && w?.kind === 'pick') {
      this.answer('yard', String(e.analytics?.yard_id ?? `position_${e.index}`), { ...e.analytics, method: 'manual' });
      this.satisfy();
    }
    this.touch();
  }

  private satisfy(): void {
    if (this.met) return;
    this.met = true;
    this.sinceMet = 0;
    this.waited = -1;
    this.bubble = null;
    this.touch();
  }

  private ensureAnalytics(): void {
    if (this.analyticsRun) return;
    this.analyticsRun = ++runSequence;
    this.clock = 0;
    this.emit('learn_start');
  }

  private emit(event: AnalyticsEvent, data: AnalyticsData = {}): void {
    if (!this.analyticsRun && event !== 'learn_start') return;
    this.host.analytics?.(event, { ...data, run: this.analyticsRun, seconds: Math.round(this.clock) });
  }

  private answer(question: string, answer: string, data: AnalyticsData): void {
    const previous = this.answers.get(question);
    if (previous?.answer === answer) return;
    const attempt = (previous?.attempt ?? 0) + 1;
    this.answers.set(question, { answer, attempt });
    this.emit('learn_choice', { ...data, question, answer, attempt });
  }

  private touch(): void {
    this.revision++;
  }
}

/** An amount in dollars as Learn says it: whole dollars, a thousands comma; under a dollar, in words. */
export function money(x: number): string {
  return x < 1 ? STORY.ui.lessThan1 : `$${Math.round(x).toLocaleString('en-US')}`;
}

/** The richest person's money, in dollars. */
export function richestOf(s: Session): number {
  let top = 0;
  for (let i = 0; i < s.game.n; i++) top = Math.max(top, s.dollarsOf(i));
  return top;
}

/** How many have less than $10. */
export function poorOf(s: Session): number {
  let k = 0;
  for (let i = 0; i < s.game.n; i++) if (s.dollarsOf(i) < POOR * 1600) k++;
  return k;
}

/** Words with their {values} from the yard; **bold** as <strong>; anything else escaped. */
export function fill(words: string, s: Session): string {
  const you = s.you?.i ?? -1;
  let rank = 1;
  if (you >= 0) for (let i = 0; i < s.game.n; i++) if (s.game.wealth[i] > s.game.wealth[you]) rank++;
  const values: Record<string, string> = {
    richest: money(richestOf(s)),
    poor: String(poorOf(s)),
    n: String(s.game.n),
    tax: share(s.game.rules.tax),
    stake: share(s.game.rules.beta),
    money: you >= 0 ? money(s.dollarsOf(you)) : '',
    rank: String(rank),
  };
  const escaped = words.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  return escaped.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}
