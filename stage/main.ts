/**
 * The page: canvas, dev console, pointer. Everything that thinks lives in
 * Session (headless); this file forwards keys and pointers and draws.
 *
 *   `  or the ›_ button   toggle the console
 *   /                     focus the console
 *   space                 play / pause trading (in the Story: go on)
 *   → ←                   in the Story: go on, go back
 *   [ ]                   slower / faster (everything: walking, trades, levies)
 *   click                 a square is glad you came (and, in Play, who it is); drag pushes through the crowd;
 *                         in the Story a tap on the empty yard goes on
 *
 * Devtools: window.fns.session is the live session, window.fns.run(line) runs
 * a console line.
 */
import { Session } from './console/session.ts';
import { VOCABULARY } from './console/commands.ts';
import { parseRecipe } from './core/recipe.ts';
import { setFavicon } from './view/favicon.ts';
import { LOCKUP_LABEL, fontsReady } from './view/logo.ts';
import { LockupFace } from './view/lockup.ts';
import { WORDS } from './words.en.ts';
import { awaitFonts } from './view/fonts.ts';
import { keyAction, type KeyTarget, type OpeningState } from './view/keys.ts';
import { BUTTONS, Opening, castOf, drawHeader, headerAt, headerHeight, measureType, type Box } from './view/opening.ts';
import { Panel, sharedLine } from './view/panel.ts';
import { StageView } from './view/render.ts';
import { RulesDrawer } from './view/rules.ts';
import { tip } from './view/tip.ts';
import { HANDLE_GRIP } from './view/render.ts';
import { StoryRunner, money, type Device, type StoryHost } from './story/runner.ts';
import { Strip } from './story/strip.ts';
import { YardsWidget } from './story/yards.ts';
import { SEED } from './story/beats.ts';
import { STORY } from './story/words.en.ts';
import { statsOf } from './core/stats.ts';
import { YARD } from './core/figure.ts';
import { incomingShareSource, initAnalyticsLinks, track, trackOnce } from './analytics.ts';
import { simulationSummary } from './analytics/simulation.ts';
import { KOFI_URL } from './config.ts';
import { supportAppearance } from './view/support.ts';
import { sharePreview } from './view/share-preview.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('stage');
const hud = $<HTMLOutputElement>('hud');
const question = $<HTMLParagraphElement>('question');
const caption = $<HTMLParagraphElement>('caption');
const panel = $<HTMLElement>('console');
const log = $<HTMLPreElement>('log');
const form = $<HTMLFormElement>('prompt');
const input = $<HTMLInputElement>('cmd');
const toggle = $<HTMLButtonElement>('toggle');
const byline = $<HTMLAnchorElement>('byline');
const supportLink = $<HTMLAnchorElement>('support-link');
supportLink.href = KOFI_URL;
const coverCopy = $<HTMLElement>('cover-copy');
/** Over the drawn title: its name in words, for screen readers and on hover (the drawing is "fair &" and a square). */
const lockup = $<HTMLElement>('lockup');
/** Inside the yard, top right: who built it, when a shared link says. */
const credit = $<HTMLAnchorElement>('credit');
lockup.setAttribute('aria-label', LOCKUP_LABEL);
lockup.title = LOCKUP_LABEL;
/** The face in the title's square: it follows the yard's Gini, its eyes the pointer; a click cheers it. */
const lockupFace = new LockupFace();
lockup.addEventListener('click', () => lockupFace.cheer());
/** Where the pointer is over the page, in the canvas's px (the title's eyes follow it), or null. */
let pointerAt: { x: number; y: number } | null = null;
addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  pointerAt = { x: e.clientX - r.left, y: e.clientY - r.top };
});
document.addEventListener('pointerleave', () => (pointerAt = null));
const storyRoot = $<HTMLElement>('story');
const badges = $<HTMLElement>('badges');
/** The controls over the drawn buttons, in BUTTONS' order. */
const menu = BUTTONS.map((b) => document.querySelector<HTMLElement>(`#menu [data-go="${b.id}"]`)!);
// their words (stage/words.en.ts): what a screen reader and a keyboard meet
menu.forEach((el, k) => (el.textContent = BUTTONS[k].label));
// what each does, on mouse-over or keyboard focus: Learn, Play, Build and the name
const tips: Readonly<Record<string, string | undefined>> = WORDS.tips;
menu.forEach((el, k) => {
  const words = tips[BUTTONS[k].id];
  if (words) tip(el, words);
});
tip(byline, WORDS.tips.byline);

const params = new URLSearchParams(location.hash.replace(/^#/, ''));
const search = new URLSearchParams(location.search);
const embed = params.get('embed') === '1' || search.get('embed') === '1';
/** A fresh visit opens with the logo (owner, 2026-10-18); a link, an embed or ?opening=0 goes straight to the stage; ?opening=7.5 starts it 7.5 s in. */
const opens = location.hash.length <= 1 && !embed && search.get('opening') !== '0';
const openAt = Math.max(0, Number(search.get('opening')) || 0);
let entryChosen = false;
function chooseEntry(destination: string): boolean {
  if (!opens || entryChosen) return false;
  entryChosen = true;
  trackOnce('entry_choice', { destination });
  return true;
}
initAnalyticsLinks((destination) => {
  if ((opening || waiting) && ['learn', 'play', 'build', 'about', 'watch'].includes(destination) && chooseEntry(destination)) return true;
  const current = tab() === 'story' ? 'learn' : tab() === 'rules' ? 'build' : 'play';
  return !opening && !waiting && destination === current;
});

let session: Session;
let loadError = '';
if (location.hash.length > 1) {
  try {
    session = Session.load(location.hash);
  } catch (e) {
    loadError = e instanceof Error ? e.message : String(e);
    session = new Session();
  }
} else if (opens) {
  // the opening ends on sixteen equal shares folded into the box, 4 × 4: the stage starts there
  session = new Session({ n: 16, recipe: parseRecipe('fold') });
} else {
  // calm by default: everyone spread out and standing; space starts the trading
  session = new Session();
}
if (embed) {
  session.hud = false;
  document.body.classList.add('embed');
}
session.print('Fair and Square — stage and dev console. Nothing here is for readers yet.');
session.print('try: demo · play · trade 2000 · ccdf · neff · classes · quartiles · room · zoom chart · drag lift · still · fx off · help');
if (loadError) session.print(`error: link not loaded (${loadError}); fresh room instead`);
if (location.hash.length > 1 || search.has('fs_share')) trackOnce('shared_link_open', {
  source: incomingShareSource(location.search), status: loadError || location.hash.length <= 1 ? 'invalid' : 'loaded',
  ...(!loadError && location.hash.length > 1 ? simulationSummary(session) : {}),
});

// ——— a shared yard (review 2026-10-29: a link opened onto a still yard and a panel, nothing said): its line over
// it, in its own numbers; a link the Share button made plays its history again, from everyone equal; and the ways on

const shared = $<HTMLElement>('shared');
const sharedSaid = shared.querySelector<HTMLElement>('.shared-said')!;
shared.setAttribute('aria-label', WORDS.shared.label);
for (const b of shared.querySelectorAll<HTMLButtonElement>('[data-shared]')) {
  const way = b.dataset.shared as 'replay' | 'learn' | 'close';
  b.textContent = way === 'close' ? '×' : WORDS.shared[way];
  if (way === 'close') b.setAttribute('aria-label', WORDS.shared.close);
}
/** The link a yard was opened from (not an embed's): the yard the line over it is about. */
const sharedHash = !embed && !loadError && location.hash.length > 1 ? location.hash : null;
/** The line shows until the reader closes it or goes into Learn. */
let sharedOpen = sharedHash !== null;
/** About how long a replay takes, seconds, however many rounds; and at least this many rounds a second. */
const REPLAY_SECONDS = 6;
const REPLAY_PACE = 4;
/** A shared yard's history playing again: the session playing it from round 0, and the one the link makes (its end). */
let replaying: { from: Session; to: Session } | null = null;
if (sharedHash) sharedSaid.textContent = sharedLine(session, -1, false);
if (sharedHash && search.has('fs_share')) replayShared(session);

/** The link's history again from round 0, a few seconds long, trades at once and the round counted; then `to`. */
function replayShared(to = sharedHash ? Session.load(sharedHash) : null): void {
  if (!sharedHash || !to) return;
  const round = to.game.run.round;
  if (round <= 0) return;
  const p = new URLSearchParams(sharedHash.slice(1));
  p.delete('at');
  p.delete('play');
  const from = Session.load(`#${p.toString()}`);
  const pace = Math.max(REPLAY_PACE, round / REPLAY_SECONDS) * Math.max(1, Math.floor(from.game.n / 2));
  from.run('fx trade off; fx tax off; badge round on');
  from.start('replay', [`play ${Math.min(1e6, pace)}`, `until round ${round}`, 'pause']);
  from.band = session.band;
  from.headroom = session.headroom;
  from.stage.takePlaces(session.stage);
  from.recompile();
  session = from;
  replaying = { from, to };
}

/** The replay over (played to its end, or the reader took over): the yard as the link has it, nobody jumping. */
function finishReplay(): void {
  if (!replaying) return;
  const { from, to } = replaying;
  replaying = null;
  if (session !== from) return;
  if (from.script?.name === 'replay') from.script = null;
  to.band = from.band;
  to.headroom = from.headroom;
  to.stage.takePlaces(from.stage);
  to.recompile();
  session = to;
}
// the reader takes over a replay (a press, a key): the yard as the link has it first, then what they did
for (const type of ['pointerdown', 'keydown'] as const) {
  document.addEventListener(type, (e) => {
    if (replaying && !(e.target instanceof Element && e.target.closest('#shared'))) finishReplay();
  }, true);
}
shared.addEventListener('click', (e) => {
  const way = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-shared]')?.dataset.shared : undefined;
  if (way === 'replay') {
    finishReplay();
    replayShared();
  } else if (way === 'learn') enterStory();
  else if (way === 'close') sharedOpen = false;
});

const view = new StageView(canvas);
setFavicon();
// the reader's setting: faces hold still, glows and coins calm down
const still = matchMedia('(prefers-reduced-motion: reduce)');
view.reduced = still.matches;
lockupFace.reduced = still.matches;
still.addEventListener('change', () => (view.reduced = lockupFace.reduced = still.matches));

// ——— the opening, and the title it leaves outside the yard ———

let opening: Opening | null = null;
/** Waiting for the fonts before the opening can start. */
let waiting = opens;
/** Where the name was drawn last frame: the link to the about page sits over it. */
let named: Box | null = null;
/** Where the small support link was drawn beside the name above the yard. */
let supported: Box | null = null;
/** Visible time in the yard: the cover and time in another tab do not count. */
let supportSeconds = 0;
let supportAt: number | null = null;
document.addEventListener('visibilitychange', () => { supportAt = null; });
/** Where the title (the lockup) was drawn last frame. */
let titled: Box | null = null;
/** Where the buttons on the line above the yard were drawn last frame. */
let buttons: Box[] = [];
// the fonts, or not: failing or late (4 s), the stage goes on without the opening, and a late title still comes in
awaitFonts(fontsReady(), 4000, {
  ready() {
    const type = measureType();
    view.ornament = {
      draw(ctx, frame) {
        const header = headerAt(type, frame);
        ctx.save();
        ctx.font = `400 ${header.name.em}px Gelasio`;
        const metrics = ctx.measureText('Hamed Seyed-Allaei');
        const descent = metrics.fontBoundingBoxDescent + (header.name.em - metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
        ctx.restore();
        const modelSize = `${header.name.em}px`;
        const modelGap = `${frame.top - 3 - header.name.y - descent}px`;
        if (app.style.getPropertyValue('--model-name-size') !== modelSize) app.style.setProperty('--model-name-size', modelSize);
        if (app.style.getPropertyValue('--model-name-gap') !== modelGap) app.style.setProperty('--model-name-gap', modelGap);
        const line = drawHeader(ctx, type, frame, session.playing, tab(), session.glows, lockupFace, supportAppearance(supportSeconds, view.reduced, header.name.em / header.support.em));
        titled = line.title;
        named = line.name;
        supported = line.support;
        buttons = line.buttons;
      },
      height: (frame) => headerHeight(type, frame),
    };
    const who = waiting ? castOf(session) : null;
    if (who) {
      opening = new Opening(canvas, session, view, type, who);
      opening.face = lockupFace;
      // Learn asked for before the fonts were in: the unfolding lands there
      if (storyNext) opening.current = 'story';
      if (openAt > 0) opening.seek(openAt);
    }
    waiting = false;
  },
  failed() {
    if (!waiting) return;
    waiting = false;
    chooseEntry('play');
    session.print('the lettering did not load: no opening, straight to the stage');
    renderLog();
  },
});
/** Straight to the stage: Escape, or a command, during the opening. */
function skipOpening(): void {
  if (opening || waiting) chooseEntry(storyNext ? 'learn' : 'play');
  waiting = false;
  opening?.skip();
}
/** A control over something drawn: the canvas draws it, the control makes it one (focus, screen readers, a click). */
function place(el: HTMLElement, box: Box | null): void {
  el.hidden = !box;
  if (!box) return;
  const r = canvas.getBoundingClientRect();
  el.style.left = `${r.left + box.x0}px`;
  el.style.top = `${r.top + box.y0}px`;
  el.style.width = `${box.x1 - box.x0}px`;
  el.style.height = `${box.y1 - box.y0}px`;
}

/**
 * The cover's words in a square (owner, 2026-10-29): beside the menu, its top on the first row, as tall as the four
 * rows; below the logo and byline when the page is upright or too narrow. The lettering as large as the square holds.
 */
let coverLayout = '';
function placeCover(): void {
  const cover = opening;
  coverCopy.hidden = !cover || cover.started || cover.done;
  if (!cover || coverCopy.hidden || !cover.coverBounds) { coverLayout = ''; return; }
  const first = cover.controls[0];
  const last = cover.controls[3];
  if (!first || !last) return;
  const c = canvas.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const bounds = cover.coverBounds;
  const base = cover.nameBase ?? bounds.y1;
  const geometry = [width, height, c.left, c.top, first.x0, first.x1, first.y0, last.y1, bounds.x0, bounds.x1, bounds.y1, base, document.fonts.status].join(',');
  if (coverLayout === geometry) return;
  coverLayout = geometry;
  const rows = last.y1 - first.y0;
  const gap = Math.max(20, (first.y1 - first.y0) * 0.35);
  const left = c.left + first.x1 + gap;
  const available = Math.max(0, width - left - 24);
  const stacked = height >= width || available < Math.max(200, rows * 0.6);
  // beside the menu: its top on the first row's, its bottom on the logo's (the name's baseline, owner 2026-12-19), as
  // wide as the four rows are tall; below the logo: as wide as it, and as tall as the page leaves (at most half again)
  let x = left;
  let y = c.top + first.y0;
  let across = Math.min(rows, available);
  let down = Math.max(0, c.top + base - y);
  if (stacked) {
    x = c.left + bounds.x0;
    y = c.top + bounds.y1 + (height < 500 ? 12 : 20);
    across = Math.max(0, bounds.x1 - bounds.x0);
    down = Math.max(0, Math.min(1.5 * across, height - y - 40));
  }
  const style = coverCopy.style;
  style.insetInlineStart = `${x}px`;
  style.insetBlockStart = `${y}px`;
  style.inlineSize = `${across}px`;
  style.blockSize = `${down}px`;
  const pad = Math.max(12, Math.min(across, down) * 0.06);
  style.setProperty('--cover-pad', `${pad}px`);
  // the hook: each line on one line, the longest just filling the box's width; never more than two thirds of its
  // height, so the rest has room
  const hook = coverCopy.querySelector<HTMLElement>('.cover-hook');
  let hookFont = Infinity;
  if (hook) {
    style.setProperty('--hook-font', '100px');
    hook.classList.add('measure');
    const natural = Math.max(...Array.from(hook.querySelectorAll('.line'), (line) => line.getBoundingClientRect().width));
    hook.classList.remove('measure');
    const tall = hook.getBoundingClientRect().height;
    const inner = coverCopy.clientWidth - 2 * pad;
    const innerDown = coverCopy.clientHeight - 2 * pad;
    hookFont = natural > 0 && tall > 0 ? Math.floor(Math.min((1000 * 0.985 * inner) / natural, (1000 * 0.67 * innerDown) / tall)) / 10 : 28;
    style.setProperty('--hook-font', `${hookFont}px`);
  }
  // the rest: the largest lettering whose words still fit the box (halving the difference a few times), under the
  // hook's
  let lo = 8;
  let hi = Math.max(lo, 0.6 * hookFont);
  const fits = (font: number) => {
    style.setProperty('--cover-font', `${font}px`);
    return coverCopy.scrollHeight <= coverCopy.clientHeight + 0.5;
  };
  if (fits(hi)) return;
  for (let k = 0; k < 8; k++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  style.setProperty('--cover-font', `${lo}px`);
}
// Play: beside the held logo it starts the game, while the logo unfolds it skips to the end, and on the line
// above the yard it plays and pauses the trading. About opens the about page (owner, 2026-10-22: in a new window,
// as before), and Watch the short films' page (owner, 2026-12-19), the same way.
const play = menu[BUTTONS.findIndex((b) => b.id === 'play')];
play.addEventListener('click', () => {
  if (opening) {
    if (!opening.started) opening.start();
    else skipOpening();
  } else if (drawer.isOpen) drawer.close();
  else if (mode === 'story') leaveStory();
  else { engage('play'); runLine(session.playing ? 'pause' : 'play'); }
});

/** A click, a tap, Space or Enter: the held logo starts unfolding; once it is, straight to the stage. */
function startOrSkip(): void {
  chooseEntry(storyNext ? 'learn' : 'play');
  if (opening && !opening.started) opening.start();
  else skipOpening();
}

// ——— the Story: a runner on the session, its strip over the yard ———

let mode: 'play' | 'story' = 'play';
/** Learn's runner while Learn is open; `learn` keeps it when left, so Learn resumes where it was (owner, 2026-12-19). */
let runner: StoryRunner | null = null;
let learn: StoryRunner | null = null;
/** Story was asked for while the logo still held or unfolded: it starts when the stage does. */
let storyNext = false;
const host: StoryHost = {
  analytics: track,
  session: () => session,
  setSession(s) {
    // the room's band (clear of the strip) goes with the story
    s.band = session.band;
    s.recompile();
    session = s;
  },
  ended: () => leaveStory(),
  // Keep playing: Play with the yard as it is; Make your own yard: the rules' blocks
  leave: (to) => {
    leaveStory();
    if (to === 'rules') rulesTab.click();
  },
};
const strip = new Strip(storyRoot, () => runner);
function enterStory(): void {
  sharedOpen = false;
  finishReplay();
  if (opening || waiting) {
    storyNext = true;
    // the unfolding lands with Learn open, not Play
    if (opening) opening.current = 'story';
    startOrSkip();
    return;
  }
  if (mode === 'story') return;
  mode = 'story';
  app.classList.add('story');
  storyRoot.hidden = false;
  drawer.close();
  learn ??= new StoryRunner(host, { yards: yardsWidget });
  runner = learn;
  strip.reset();
  // the panel lends the story its place: its way about where the run controls are, its own controls last
  panelView.story(strip.lead, strip.controls);
  runner.start();
  // a keyboard starts on Pause (Space pauses anywhere), once the panel holding it is shown
  requestAnimationFrame(() => requestAnimationFrame(() => strip.focus()));
}
function leaveStory(): void {
  if (mode !== 'story') return;
  runner?.leave();
  runner = null;
  canvas.classList.remove('dim');
  strip.bubble.hidden = true;
  mode = 'play';
  app.classList.remove('story');
  storyRoot.hidden = true;
  // the panel is Play's own again
  panelView.story(null, null);
  panelView.showing = null;
}
const storyTab = menu[BUTTONS.findIndex((b) => b.id === 'story')];
// the tab you are in does nothing (the acts are in the strip)
storyTab.addEventListener('click', () => enterStory());
// ——— the reader's panel and the Rules drawer ———

const app = document.querySelector<HTMLElement>('.app')!;
const panelView = new Panel($('panel'), () => session);
panelView.story(strip.lead, null);
panelView.story(null, null);
// a square's card says how it feels, as its face shows it
panelView.mood = (i) => view.mood(i);
const drawer = new RulesDrawer($('rules'), () => session, () => app.classList.toggle('drawing', drawer.isOpen));
panelView.analyticsContext = () => tab() === 'story' ? 'learn' : tab() === 'rules' ? 'build' : 'play';
const rulesTab = menu[BUTTONS.findIndex((b) => b.id === 'rules')];
// Rules is a tab like the others: pressed, it is the one you are in (the story, if you were in it, is left)
rulesTab.addEventListener('click', () => {
  skipOpening();
  finishReplay();
  if (drawer.isOpen) return;
  leaveStory();
  void drawer.open();
});
/** The tab you are in: Rules while its drawer is open, else Play or Story. */
function tab(): 'play' | 'story' | 'rules' {
  return drawer.isOpen ? 'rules' : mode;
}
function engage(action: string): void {
  if (mode === 'play' && !drawer.isOpen && !opening && !waiting) trackOnce('play_engaged', { action });
}
/** Milliseconds of trading in a fresh Play before fast forward glows. */
const FAST_HINT_AFTER = 8000;
document.addEventListener('click', (event) => {
  const control = event.target instanceof Element ? event.target.closest<HTMLElement>('#panel [data-control]') : null;
  const action = control?.dataset.control;
  // a glowing button, pressed: it has been found
  if (action) session.glows.delete(`button:${action}`);
  if (action && !['share', 'card-share', 'embed'].includes(action)) engage(action.startsWith('press:') ? 'program_button' : action);
});
document.addEventListener('change', (event) => {
  if (event.target instanceof HTMLInputElement && event.target.matches('#panel input[type="range"]')) engage('slider');
});
$('rules').querySelector('.close')!.addEventListener('click', () => drawer.close());
/** The yard's floor, page px: where the four yards go, each a scaled copy of it. */
const yardsWidget = new YardsWidget(() => {
  const c = canvas.getBoundingClientRect();
  const f = view.floor;
  return { left: c.left + f.left, top: c.top + f.top, width: f.right - f.left, height: f.bottom - f.top };
}, SEED, (s, name) => panelView.focus(s, name));
panelView.preview = (s) => s === session ? sharePreview(canvas, view.floor) : yardsWidget.preview(s);

(window as unknown as { fns: unknown }).fns = { replaying: () => replaying !== null, session: () => session, run: (line: string) => runLine(line), editor: () => drawer.blocks, story: () => runner, strip: () => strip, floor: () => ({ ...view.floor }) };

// ——— console ———

const typed: string[] = [];
let cursor = 0;
let shown = -1;

// help lays itself out to the console's width: count the characters that fit
const measure = document.createElement('span');
measure.textContent = 'MMMMMMMMMM';
measure.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
log.append(measure);
function fitColumns(): void {
  const char = measure.getBoundingClientRect().width / 10 || 7;
  const inner = log.clientWidth - 24;
  if (inner > 0) session.columns = Math.max(24, Math.floor(inner / char));
}
new ResizeObserver(fitColumns).observe(log);

function renderLog(): void {
  if (session.log.length === shown && log.dataset.n === String(session.log.length)) return;
  shown = session.log.length;
  log.dataset.n = String(shown);
  log.textContent = session.log.join('\n');
  log.append(measure);
  log.scrollTop = log.scrollHeight;
}

function runLine(line: string): string {
  skipOpening();
  const out = session.run(line);
  if (/^share\b/.test(line.trim())) history.replaceState(null, '', session.share());
  shown = -1;
  renderLog();
  return out;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const line = input.value.trim();
  if (!line) return;
  if (typed[typed.length - 1] !== line) typed.push(line);
  cursor = typed.length;
  input.value = '';
  runLine(line);
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    cursor = Math.max(0, Math.min(typed.length, cursor + (e.key === 'ArrowUp' ? -1 : 1)));
    input.value = typed[cursor] ?? '';
  } else if (e.key === 'Tab') {
    e.preventDefault();
    const words = input.value.split(' ');
    const last = words[words.length - 1].toLowerCase();
    const options = [...new Set(VOCABULARY.filter((w) => w.startsWith(last)))];
    if (options.length === 1) {
      words[words.length - 1] = options[0];
      input.value = `${words.join(' ')} `;
    } else if (options.length > 1) {
      session.print(options.join('  '));
      renderLog();
    }
  } else if (e.key === 'Escape') {
    input.blur();
  }
});

function setConsole(open: boolean): void {
  panel.hidden = !open;
  // opened by its key, its button stays to close it
  if (open) toggle.hidden = false;
  toggle.setAttribute('aria-expanded', String(open));
  if (open) input.focus();
}
toggle.addEventListener('click', () => setConsole(panel.hidden));
// a click anywhere on the console types into it (unless text is being selected to copy)
panel.addEventListener('mouseup', () => {
  if (!window.getSelection()?.toString()) input.focus();
});
/** Where a key was pressed, and how far the opening has got, for keyAction. */
function keyTarget(t: EventTarget | null): KeyTarget {
  if (t === input) return 'console';
  // the Rules drawer, the Story's own blocks, and Blockly's pop-ups: their keys are theirs
  if (t instanceof Element && t.closest('#rules, .program, .blocklyWidgetDiv, .blocklyDropDownDiv')) return 'editor';
  if (t instanceof HTMLInputElement && t.type === 'range') return 'slider';
  return t instanceof Element && t.closest('button, a[href], a[aria-disabled], select, textarea, input') ? 'control' : 'page';
}
function openingState(): OpeningState {
  if (waiting) return 'waiting';
  if (!opening) return 'none';
  return opening.started ? 'unfolding' : 'held';
}
window.addEventListener('keydown', (e) => {
  // a key something on the page has already used (Blockly's own navigation) is not the page's too
  if (e.defaultPrevented) return;
  // The dialog keeps its typing, navigation and native Escape; none of them operate the game behind it.
  if (document.querySelector('dialog.share-dialog[open]')) return;
  // Native disclosure activation and reading/scrolling keep their keys, without starting or advancing the game.
  if (e.target instanceof Element && e.target.closest('#game-info')) return;
  const action = keyAction(e.key, keyTarget(e.target), openingState(), mode === 'story', document.documentElement.dir === 'rtl');
  if (mode === 'story' && !e.repeat) runner?.input('key');
  // a focused button or link presses itself (its own click does the rest)
  if (action === 'native' || action === 'none') return;
  e.preventDefault();
  if (action === 'start') startOrSkip();
  else if (action === 'skip') skipOpening();
  else if (action === 'toggle-console') setConsole(panel.hidden);
  else if (action === 'focus-console') setConsole(true);
  else if (action === 'play-pause') { engage('keyboard_play'); runLine(session.playing ? 'pause' : 'play'); }
  else if (action === 'story-pause') runner?.pause();
  else if (action === 'story-back') runner?.back();
  else if (action === 'story-pick') {
    const k = Number(e.key) - 1;
    if (!strip.pick(k) && !(runner?.beat?.wait?.kind === 'pick' && yardsWidget.press(k))) runner?.poke('key');
  } else if (action === 'story-poke') runner?.poke('key');
  else {
    // slow motion, to watch (or teach) the beats one by one
    const next = action === 'slower' ? session.speed / 2 : session.speed * 2;
    runLine(`speed ${Math.min(4, Math.max(1 / 16, next))}`);
  }
});
// the console is a developer's: closed unless asked for (` or the ›_ button, or ?console=1); its button shows only
// on a developer's machine or with ?console (review 2026-10-29: a stray ›_ on the cover)
toggle.hidden = !(search.has('console') || ['localhost', '127.0.0.1'].includes(location.hostname));
setConsole(!embed && search.get('console') === '1');

// ——— pointer ———

let holding = false;
let sliding = false;
/** Taps on each square in a row, for a giggle on the second. */
let tapped = -1;
let tappedAt = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (opening || waiting) {
    startOrSkip();
    return;
  }
  const [x, y] = view.toWorld(e.clientX, e.clientY);
  // a line the reader drags (the Story's): its grip or anywhere along it
  if (session.handleAt(x, (HANDLE_GRIP + 6) / Math.max(1, view.floor.scale))) {
    sliding = true;
    canvas.setPointerCapture(e.pointerId);
    session.dragHandle(x);
    return;
  }
  const i = session.stage.pick(x, y);
  session.selected = i;
  // in Learn, a tap moves nothing on: noted as the visitor's device, and as a poke (taps that do nothing, again and
  // again: a square says the film plays by itself)
  if (mode === 'story' && runner) {
    const device: Device = e.pointerType === 'mouse' ? 'mouse' : 'touch';
    runner.input(device);
    runner.poke(device);
  }
  if (i < 0) return;
  // a square is glad you came; tapped again soon, it giggles
  const again = i === tapped && e.timeStamp - tappedAt < 1500;
  tapped = i;
  tappedAt = e.timeStamp;
  session.ask([i], again ? 'amused' : 'cheer', 1.5);
  if (mode === 'story') return;
  engage('square');
  if (!embed) runLine(`who ${i}`);
  if (session.drag !== 'off' && session.stage.grab(i, session.drag === 'lift')) {
    holding = true;
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener('pointermove', (e) => {
  const [x, y] = view.toWorld(e.clientX, e.clientY);
  view.pointer = { x, y, at: e.timeStamp };
  if (sliding) {
    session.dragHandle(x);
    return;
  }
  if (!holding) {
    canvas.style.cursor = session.handleAt(x, (HANDLE_GRIP + 6) / Math.max(1, view.floor.scale)) ? 'ew-resize' : '';
    return;
  }
  session.stage.drag(x, y);
});
const drop = () => {
  sliding = false;
  if (!holding) return;
  holding = false;
  session.stage.release();
};
// Learn is a film: a tap, a swipe or a scroll never moves it on (owner, 2026-12-19: an accidental click must not
// skip a part)
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('pointerleave', () => (view.pointer = null));

/** The last chart flown to its square (the session's handoff count). */
let flown = 0;
let flownSession: Session | null = null;
/**
 * A chart taught in the yard goes to its square in the panel (owner, 2026-10-21): a picture of it, cut from the
 * canvas, shrinks and flies there; the square, hidden meanwhile, shows as it lands, in Learn and Play.
 */
/** A handoff's print: its white border, CSS px (stage.css .flight.print). */
const PRINT_BORDER = 6;
function flyHandoff(): void {
  if (session !== flownSession) { flownSession = session; flown = 0; }
  const h = session.handoff;
  if (!h || h.id === flown) return;
  const tile = panelView.tile(h.kind);
  if (!tile) {
    flown = h.id;
    return;
  }
  // its square shows on the panel's next frame
  if (tile.hidden) return;
  flown = h.id;
  const r = canvas.getBoundingClientRect();
  const f = view.floor;
  const sx = f.left + h.box.x * f.scale;
  const sy = f.bottom - (h.box.y + h.box.h) * f.scale;
  const sw = h.box.w * f.scale;
  const sh = h.box.h * f.scale;
  if (!(sw > 4 && sh > 4)) return;
  const ratio = canvas.width / Math.max(1, canvas.clientWidth);
  const shot = document.createElement('canvas');
  shot.width = Math.round(sw * ratio);
  shot.height = Math.round(sh * ratio);
  shot.getContext('2d')?.drawImage(canvas, sx * ratio, sy * ratio, sw * ratio, sh * ratio, 0, 0, shot.width, shot.height);
  // a photograph (owner, 2026-10-22): the flash on the yard, the print in its white border, then to its square
  const left = r.left + sx - PRINT_BORDER;
  const top = r.top + sy - PRINT_BORDER;
  const pw = sw + 2 * PRINT_BORDER;
  const ph = sh + 2 * PRINT_BORDER;
  shot.className = 'flight print';
  // border-box (stage.css): the print's size takes its border in
  Object.assign(shot.style, { left: `${left}px`, top: `${top}px`, width: `${pw}px`, height: `${ph}px` });
  if (!view.reduced) {
    const flash = document.createElement('div');
    flash.className = 'flash';
    Object.assign(flash.style, { left: `${left}px`, top: `${top}px`, width: `${pw}px`, height: `${ph}px` });
    document.body.append(flash);
    flash.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 450, easing: 'ease-out', fill: 'forwards' }).onfinish = () => flash.remove();
  }
  document.body.append(shot);
  const to = tile.getBoundingClientRect();
  const k = Math.min(to.width / pw, to.height / ph);
  const dx = to.left + (to.width - pw * k) / 2 - left;
  const dy = to.top + (to.height - ph * k) / 2 - top;
  tile.classList.add('arriving');
  const flight = shot.animate(
    [
      { transform: 'none', opacity: 0, offset: 0 },
      { transform: 'rotate(-2deg)', opacity: 1, offset: 0.25 },
      { transform: 'rotate(-2deg)', opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 0.6, offset: 1 },
    ],
    { duration: view.reduced ? 1 : 1800, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' },
  );
  flight.onfinish = () => {
    shot.remove();
    tile.classList.remove('arriving');
  };
}

/** The yard's corner for whoever built a shared yard: its words, its link, inside the floor's top right. */
function placeCredit(): void {
  const c = session.credit;
  credit.hidden = !c || !!opening;
  if (!c || opening) return;
  const text = WORDS.credit.replace('{by}', c.by);
  if (credit.textContent !== text) credit.textContent = text;
  if (c.url) credit.href = c.url;
  else credit.removeAttribute('href');
  const r = canvas.getBoundingClientRect();
  const f = view.floor;
  credit.style.left = `${r.left + f.right - credit.offsetWidth - 10}px`;
  credit.style.top = `${shared.hidden ? r.top + f.top + 8 : shared.getBoundingClientRect().bottom + 4}px`;
}

// ——— frame ———

let last = performance.now();
let fps = 60;
let hudAt = 0;
/** How far down the canvas the console's toggle reaches, where it lies over it (portrait): the title line keeps below it. */
function toggleOver(): number {
  if (toggle.hidden || getComputedStyle(toggle).display === 'none') return 0;
  const t = toggle.getBoundingClientRect();
  const c = canvas.getBoundingClientRect();
  const over = t.right > c.left && t.left < c.right && t.bottom > c.top && t.top < c.bottom;
  return over ? t.bottom - c.top + 4 : 0;
}

function frame(now: number): void {
  view.clearTop = toggleOver();
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (dt > 0) fps += (1 / dt - fps) * 0.05;
  if (opening || waiting) {
    // the opening has the canvas; the stage waits, folded in the box, and takes over with its faces
    if (opening) {
      lockupFace.update(0, dt, pointerAt);
      opening.frame(dt);
      place(byline, opening.byline);
      place(supportLink, opening.support);
      place(lockup, null);
      menu.forEach((el, k) => place(el, opening?.controls[k] ?? null));
      placeCover();
      if (opening.done) {
        chooseEntry(storyNext ? 'learn' : 'play');
        // its faces go on only in the stage it was made for: a command may have rebuilt it meanwhile
        if (opening.belongsTo(session)) view.adopt(opening.field, session);
        opening = null;
        if (storyNext) {
          storyNext = false;
          enterStory();
        } else if (!drawer.isOpen) {
          // Let the equal squares hold the box for two seconds, then toggle its default formation off and start
          // trading (review 2026-10-29: a Play that opened still looked broken). A while later, if the pace is still
          // the default, fast forward glows: where it is all going.
          const initial = session;
          const recipe = initial.recipe;
          const stage = initial.stage;
          setTimeout(() => {
            if (!(mode === 'play' && !drawer.isOpen && session === initial && initial.stage === stage && initial.recipe === recipe && recipe.pose === 'fold')) return;
            initial.run(initial.playing ? 'room' : 'room; play');
            setTimeout(() => {
              if (mode === 'play' && session === initial && initial.playing && initial.rate === null) initial.run('glow button fast');
            }, FAST_HINT_AFTER);
          }, 2000);
        }
      }
    }
    hud.hidden = question.hidden = caption.hidden = true;
    badges.hidden = true;
    renderLog();
    requestAnimationFrame(frame);
    return;
  }
  // the program paused on the way (`pause`): the replay plays on, as whoever shared it did; it played to its end, or
  // stopped short of it (the program ended, or waits): the yard as its link has it
  if (replaying && session === replaying.from && session.script && !session.playing && session.game.run.status === 'paused') session.playing = true;
  if (replaying && (session !== replaying.from || !session.script || !session.playing)) finishReplay();
  // Learn's speed scales the film (its lines, the animations, the reading time); paused, the yard holds still
  const film = runner ? (runner.paused ? 0 : dt * runner.speed) : dt;
  runner?.frame(film, dt);
  session.frame(film);
  if (!document.hidden) {
    if (supportAt !== null) supportSeconds += Math.max(0, now - supportAt) / 1000;
    supportAt = now;
  } else supportAt = null;
  lockupFace.update(statsOf(session.game.wealth).gini, dt, pointerAt);
  view.render(session, dt, now);
  placeStory(now);
  placeTags();
  // the panel's top lines up with the yard's
  const yardTop = `${Math.round(view.yardTop - 3)}px`; // the wall's outer edge (a 3 px line)
  if (app.style.getPropertyValue('--yard-top') !== yardTop) app.style.setProperty('--yard-top', yardTop);
  // a portrait page: the yard at the top, as tall as it needs, everything else under it (stage.css)
  const yardH = `${Math.ceil(view.natural)}px`;
  if (app.style.getPropertyValue('--yard-h') !== yardH) app.style.setProperty('--yard-h', yardH);
  // the panel's squares end where the yard ends (its walls, 3 px, outside the floor)
  panelView.fit(view.floor.bottom + 3 - (view.yardTop - 3));
  panelView.update(now);
  drawer.update();
  place(byline, named);
  place(supportLink, supported);
  place(lockup, titled);
  placeCredit();
  flyHandoff();
  menu.forEach((el, k) => place(el, buttons[k] ?? null));
  // Play's name says what it will do, as its cue does (in the Story it goes to Play)
  const label = mode === 'play' && session.playing ? WORDS.panel.pause : WORDS.tabs.play;
  if (play.textContent !== label) play.textContent = label;
  for (const el of menu) {
    const current = el.dataset.go === tab();
    if ((el.getAttribute('aria-current') === 'page') !== current) {
      if (current) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    }
  }
  if (session.question) {
    question.hidden = false;
    question.textContent = session.question;
  } else question.hidden = true;
  caption.hidden = !session.caption;
  if (caption.textContent !== session.caption) caption.textContent = session.caption;
  hud.hidden = !session.hud;
  if (session.hud && now - hudAt > 250) {
    hudAt = now;
    const o = session.stage.overlaps();
    const where = session.stage.posing ? (session.stage.done ? 'in place' : 'moving') : 'wandering';
    const script = session.script ? ` · script ${session.script.name}` : '';
    const pace = session.speed !== 1 ? ` · speed ${+session.speed.toFixed(4)} ([ ])` : '';
    hud.textContent = `n ${session.game.n} · trades ${session.game.trades}${session.playing ? ' ▸' : ''} · ${where}${script}${pace} · overlaps ${o.pairs} · ${Math.round(fps)} fps`;
  }
  renderLog();
  requestAnimationFrame(frame);
}
renderLog();
requestAnimationFrame(frame);

/** The shared line has opened the walls up by its height (the session's headroom). */
let sharedRoom = false;
/** The room's squares kept under what lies over the yard's top, `top` px of it (the session's band). */
function keepBand(top: number, scale: number): void {
  const want: [number, number] = [0, Math.round((YARD - top / Math.max(1, scale)) * 50) / 50];
  const band = session.band;
  if (!band || Math.abs(band[0] - want[0]) > 0.03 || Math.abs(band[1] - want[1]) > 0.03) {
    session.band = want;
    session.recompile();
  }
}

/** The square speaking, and for which bubble: it looks glad once as it starts. */
let speaker = -1;
let spoken = '';
/**
 * A square's speech bubble (Learn, when the visitor seems stuck): over the square nearest what to do (the pictures,
 * the pause button); with the yard veiled (the three yards), under the words.
 */
function placeBubble(): void {
  const b = strip.bubble;
  const target = strip.target;
  if (b.hidden || !target) {
    speaker = -1;
    spoken = '';
    return;
  }
  const st = session.stage;
  const aim = [target.left + target.width / 2, target.top + target.height / 2];
  const box = b.getBoundingClientRect();
  const words = strip.say.getBoundingClientRect();
  // over a square whose bubble covers neither what to do nor the words: the nearest such
  const clear = (x: number, y: number) =>
    [target, words].every((r) => y - box.height - 12 > r.bottom || y < r.top || x + box.width / 2 < r.left || x - box.width / 2 > r.right);
  let best = -1;
  let far = Infinity;
  if (session.veil < 0.5) {
    for (let i = 0; i < session.game.n; i++) {
      const [x, y] = view.toClient(st.x[i] + st.w[i] / 2, st.y[i] + st.h[i]);
      const d = Math.hypot(x - aim[0], y - aim[1]);
      if (d < far && clear(x, y)) {
        far = d;
        best = i;
      }
    }
  }
  let x: number;
  let y: number;
  if (best >= 0) {
    [x, y] = view.toClient(st.x[best] + st.w[best] / 2, st.y[best] + st.h[best]);
    y -= box.height + 12;
    if (b.textContent !== spoken || best !== speaker) session.ask([best], 'glad', 2);
    b.classList.remove('under');
  } else {
    x = target.left + target.width / 2;
    y = target.bottom + 12;
    b.classList.add('under');
  }
  speaker = best;
  spoken = b.textContent ?? '';
  const left = Math.min(innerWidth - box.width - 8, Math.max(8, x - box.width / 2));
  b.style.left = `${left}px`;
  b.style.top = `${Math.max(8, y)}px`;
  b.style.setProperty('--tail', `${Math.round(x - left)}px`);
}

/** The squares' money in dollars (`tag`), over each square: Learn's labels. */
const tagLayer = document.createElement('div');
tagLayer.className = 'tags';
tagLayer.setAttribute('aria-hidden', 'true');
document.body.append(tagLayer);
function placeTags(): void {
  const tags = session.tags;
  const who = tags === null || session.veil > 0.5 ? [] : tags === 'all' ? Array.from({ length: session.game.n }, (_, i) => i) : tags;
  while (tagLayer.childElementCount < who.length) tagLayer.append(document.createElement('span'));
  while (tagLayer.childElementCount > who.length) tagLayer.lastElementChild!.remove();
  const st = session.stage;
  who.forEach((i, k) => {
    const span = tagLayer.children[k] as HTMLElement;
    const text = money(session.dollarsOf(i));
    if (span.textContent !== text) span.textContent = text;
    const [x, y] = view.toClient(st.x[i] + st.w[i] / 2, st.y[i] + st.h[i]);
    // inside the square's top, if it is tall enough; else over it
    const inside = st.h[i] * view.floor.scale > 44;
    span.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${inside ? '4px' : '-100%'})`;
  });
}

/**
 * The Story's screen: the words (and the guess) over the yard's top; the rest is in the panel, as in Play (it
 * shows what the story has revealed so far). The room keeps its squares under the words (the session's band).
 * The badges (a console command's, not the story's) in the floor's top-left corner, under the words.
 */
function placeStory(now: number): void {
  const c = canvas.getBoundingClientRect();
  const f = view.floor;
  let top = 0;
  if (mode === 'story' && runner) {
    strip.update(now);
    panelView.showing = strip.showing;
    const say = strip.say.style;
    const quarter = runner.beat?.words === 'quarter';
    // the words in the yard's top-left quarter (the rest is the widget's), or across its top
    say.left = `${c.left + f.left}px`;
    say.top = `${c.top + f.top}px`;
    say.width = `${Math.max(120, (f.right - f.left) / (quarter ? 2 : 1))}px`;
    say.height = quarter ? `${(f.bottom - f.top) / 2}px` : '';
    strip.say.classList.toggle('quarter', quarter);
    const words = strip.say.getBoundingClientRect();
    top = words.height > 0 && !quarter ? words.bottom - (c.top + f.top) + 6 : 0;
    keepBand(top, f.scale);
    shared.hidden = true;
    placeBubble();
    // the guess waits: the yard dims, so the pictures stand out
    canvas.classList.toggle('dim', runner.waited >= 0 && runner.beat?.wait?.kind === 'choose' && !runner.paused);
  } else {
    // a shared yard's line across the yard's top: the walls open up by its height, so neither the room nor a chart
    // stands under it (review 2026-10-29: a band keeps only the room clear)
    shared.hidden = !(sharedOpen && sharedHash !== null && !drawer.isOpen);
    if (!shared.hidden) {
      const style = shared.style;
      style.left = `${c.left + f.left}px`;
      style.top = `${c.top + f.top}px`;
      style.width = `${Math.max(120, f.right - f.left)}px`;
      const line = shared.getBoundingClientRect();
      top = line.height > 0 ? line.bottom - (c.top + f.top) + 6 : 0;
      const want = Math.min(3, Math.round((top / Math.max(1, f.scale)) * 50) / 50);
      if (Math.abs(session.headroom - want) > 0.03) {
        session.headroom = want;
        session.recompile();
      }
      sharedRoom = true;
    } else if (sharedRoom) {
      sharedRoom = false;
      session.headroom = 0;
      session.recompile();
    }
  }
  const b = session.badges;
  badges.hidden = !(b.round || b.gini || b.trades);
  if (!badges.hidden) {
    badges.style.left = `${c.left + f.left + 10}px`;
    badges.style.top = `${c.top + f.top + top + 4}px`;
    const parts: string[] = [];
    if (b.trades) parts.push(`${STORY.ui.trades} ${session.game.trades + session.gifts}`);
    if (b.round) parts.push(`${STORY.ui.round} ${session.game.run.round}`);
    if (b.gini) parts.push(`${STORY.ui.gini} ${statsOf(session.game.wealth).gini.toFixed(2)}`);
    const text = parts.join(' · ');
    if (badges.textContent !== text) badges.textContent = text;
  }
}
