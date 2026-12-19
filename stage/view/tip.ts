/**
 * What a control does, in a word or two, on mouse-over or keyboard focus (owner, 2026-12-19: the tabs and the name).
 * One tip on the page at a time, drawn in the house style (stage.css `.tip`), below the control, or above it when
 * there is no room. Touch shows none: there is no hover there, and a tap does what the control does.
 *
 * The drawn tip is for the eye only. Screen readers get the same words as the control's description, from a hidden
 * element that is always there.
 */

/** How long the pointer rests on a control before its tip shows (ms): passing over it shows nothing. */
const DELAY = 250;
/** The gap between a control and its tip, and the least room kept from the window's edge (px). */
const GAP = 6;
const MARGIN = 8;

let bubble: HTMLDivElement | null = null;
let owner: HTMLElement | null = null;
let timer = 0;
let count = 0;

function bubbleOf(): HTMLDivElement {
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.className = 'tip';
    bubble.setAttribute('aria-hidden', 'true');
    bubble.hidden = true;
    document.body.append(bubble);
  }
  return bubble;
}

function show(el: HTMLElement, words: string): void {
  const b = bubbleOf();
  owner = el;
  b.textContent = words;
  b.hidden = false;
  b.classList.remove('shown');
  const r = el.getBoundingClientRect();
  const t = b.getBoundingClientRect();
  const left = Math.min(Math.max(MARGIN, r.left + r.width / 2 - t.width / 2), innerWidth - t.width - MARGIN);
  const below = r.bottom + GAP;
  const top = below + t.height + MARGIN <= innerHeight ? below : Math.max(MARGIN, r.top - GAP - t.height);
  b.style.left = `${Math.round(left)}px`;
  b.style.top = `${Math.round(top)}px`;
  // the next frame, so the fade starts from nothing
  requestAnimationFrame(() => owner === el && b.classList.add('shown'));
}

function hide(el?: HTMLElement): void {
  clearTimeout(timer);
  if (el && owner !== el) return;
  owner = null;
  if (bubble) {
    bubble.classList.remove('shown');
    bubble.hidden = true;
  }
}

/** Gives `el` a tip that says `words`. */
export function tip(el: HTMLElement, words: string): void {
  const said = document.createElement('span');
  said.id = `tip-${++count}`;
  said.className = 'sr-only';
  said.textContent = words;
  document.body.append(said);
  el.setAttribute('aria-describedby', said.id);

  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    clearTimeout(timer);
    timer = window.setTimeout(() => show(el, words), DELAY);
  });
  el.addEventListener('pointerleave', () => hide(el));
  // a press does what the control does: the tip has said its piece
  el.addEventListener('pointerdown', () => hide(el));
  el.addEventListener('focus', () => {
    if (el.matches(':focus-visible')) show(el, words);
  });
  el.addEventListener('blur', () => hide(el));
}

// Escape, a scroll or a resize puts any tip away
addEventListener('keydown', (e) => e.key === 'Escape' && hide());
addEventListener('scroll', () => hide(), true);
addEventListener('resize', () => hide());
