// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cwd } from 'node:process';
import { describe, expect, it } from 'vitest';
import { BUTTONS } from '../stage/view/opening.ts';

const read = (path: string) => new DOMParser().parseFromString(readFileSync(resolve(cwd(), path), 'utf8'), 'text/html');

describe('Watch (owner, 2026-12-19: Finds became Watch, a page of the YouTube Shorts)', () => {
  const page = read('watch.html');

  it('embeds the Shorts in the playlist’s order, without cookies, each loaded when near and named for screen readers', () => {
    const frames = [...page.querySelectorAll<HTMLIFrameElement>('#shorts iframe')];
    expect(frames.map((f) => new URL(f.src).pathname.split('/').pop())).toEqual(['4HMmyCwuttk', 'zg5bphmhVoA', '7-A80eoC680', '9kHdDgVN2g4', 'zDjzOBS7UAU', 'xa8AU44Iz7A']);
    for (const f of frames) {
      expect(new URL(f.src).hostname).toBe('www.youtube-nocookie.com');
      expect(f.getAttribute('loading')).toBe('lazy');
      expect(f.title.length).toBeGreaterThan(10);
      // each title is said under its film too
      expect(f.closest('li')?.querySelector('p')?.textContent).toBe(f.title);
    }
  });

  it('is linked from the menu as a live tab that opens in a new tab, as About does', () => {
    const index = read('index.html');
    const watch = index.querySelector<HTMLAnchorElement>('#menu [data-go="watch"]');
    expect(watch?.getAttribute('href')).toBe('./watch.html');
    expect(watch?.getAttribute('target')).toBe('_blank');
    expect(watch?.hasAttribute('aria-disabled')).toBe(false);
    expect(BUTTONS.find((b) => b.id === 'watch')).toMatchObject({ label: 'Watch', live: true });
    expect(index.querySelector('[data-go="finds"]')).toBeNull();
  });

  it('the cover’s hook: four lines, each "fair" under the last (the "un" hangs), then what the game is; no films link', () => {
    const index = read('index.html');
    const hook = [...index.querySelectorAll('#cover-copy .cover-hook .line')].map((s) => s.textContent);
    expect(hook).toEqual(['fair rules,', 'unfair world', 'unfair rules,', 'fair world']);
    expect([...index.querySelectorAll('#cover-copy .cover-hook .hang')].map((s) => s.textContent)).toEqual(['fair rules,', 'fair world']);
    // the "un"s that fade in: the second line's, then the third's
    expect([...index.querySelectorAll('#cover-copy .cover-hook .un')].map((s) => s.parentElement?.textContent)).toEqual(['unfair world', 'unfair rules,']);
    expect(index.querySelector('#cover-copy a')).toBeNull();
    expect([...index.querySelectorAll('#cover-copy > p:not(.cover-hook)')].map((p) => p.textContent)).toEqual([
      'A game about wealth inequality, luck, merit and taxation.',
      'You make the rules.',
    ]);
  });
});
