import { describe, expect, it } from 'vitest';
import { Session } from '../stage/console/session.ts';
import { VOCABULARY } from '../stage/console/commands.ts';
import { Game } from '../stage/core/game.ts';
import { statsOf } from '../stage/core/stats.ts';
import { BEATS, PART_STARTS, PICTURE_ROUNDS, PICTURE_SEED, SEED, beatAt, linesOf } from '../stage/story/beats.ts';
import { SPEEDS, StoryRunner, fill, money, richestOf, type StoryHost } from '../stage/story/runner.ts';
import { STORY } from '../stage/story/words.en.ts';
import type { Widget, WidgetContext, Widgets } from '../stage/story/widgets.ts';
import { YARDS, shuffle, yardSession } from '../stage/story/yards.ts';
import { strip, unstrip } from '../stage/story/program.ts';
import { stageProgram } from '../stage/core/game.ts';
import { validate } from '../model/validate.ts';
import { compile, stripOf, BOX } from '../stage/core/figure.ts';
import { prints } from '../stage/acts/prints.ts';
import { parseRecipe, PRESETS } from '../stage/core/recipe.ts';
import { keyAction } from '../stage/view/keys.ts';
import { emptyScene } from '../stage/acts/scene.ts';


/** A page with one session that a story can swap. */
function page(s = new Session({ n: 16 })) {
  const host = {
    s,
    ended: 0,
    session: () => host.s,
    setSession: (n: Session) => {
      host.s = n;
    },
    ended_: () => host.ended++,
  };
  const h: StoryHost = { session: host.session, setSession: host.setSession, ended: host.ended_ };
  return { host, h };
}

/** Stand-ins for the page's widgets: they do what the reader would when asked to show. */
function fakeWidgets(): { widgets: Widgets; log: string[]; pick: () => void } {
  const log: string[] = [];
  let yard: WidgetContext | null = null;
  const make = (name: string, kind: 'picked' | 'edited'): Widget => {
    let ctx: WidgetContext | null = null;
    return {
      mount(c, config) {
        ctx = c;
        if (name === 'yards') yard = c;
        const told = config.told as { index?: number } | undefined;
        log.push(`${name} mount ${String(config.phase ?? '')}${told ? ` told ${told.index}` : ''}`);
      },
      config(config) {
        const told = config.told as { index?: number } | undefined;
        log.push(`${name} config ${String(config.phase ?? '')}${config.showMe ? ' showMe' : ''}${told ? ` told ${told.index}` : ''}`);
        if (config.showMe) ctx!.emit({ kind, index: 2 });
      },
      cleanup() {
        log.push(`${name} cleanup`);
      },
    };
  };
  return { widgets: { yards: make('yards', 'picked'), blocks: make('blocks', 'edited') }, log,
    pick: () => yard!.emit({ kind: 'picked', index: 2 }) };
}


describe('the stage learns to teach', () => {
  it('until round and until gini stop play exactly there, whatever the frame rate', () => {
    for (const dt of [1 / 60, 1 / 7]) {
      const s = new Session({ n: 16, seed: 3 });
      s.run('fx off; play 4000; until round 40');
      for (let t = 0; t < 5 && s.script; t += dt) s.frame(dt);
      expect(s.game.run.round).toBe(40);
      expect(s.playing).toBe(false);
      s.run('play; until gini 0.4');
      for (let t = 0; t < 20 && s.script; t += dt) s.frame(dt);
      const g = statsOf(s.game.wealth).gini;
      expect(g).toBeGreaterThanOrEqual(0.4);
      // the round before it was still under
      const before = new Session({ n: 16, seed: 3 });
      before.run(`fx off; round ${s.game.run.round - 1}`);
      expect(statsOf(before.game.wealth).gini).toBeLessThan(0.4);
    }
  });

  it('hurry lands everything at once; what plays on with no goal goes on', () => {
    const s = new Session({ n: 16 });
    s.start('t', linesOf('veil on; until done; money fill; until done; fx trade toss; meet; until done; round; until done; play 64; until round +10; play'));
    s.hurry();
    expect(s.script).toBeNull();
    expect(s.veil).toBe(1);
    expect(s.game.run.round).toBe(11);
    expect(s.playing).toBe(true);
    expect(s.transit.busy).toBe(false);
  });

  it('teaching commands are atomic and checked', () => {
    const s = new Session({ n: 4 });
    for (const bad of ['glow nose 1', 'glow body 9', 'guide line 2', 'badge cake', 'face all dance', 'be 9', 'money pour', 'headroom 9', 'meet']) {
      expect(s.run(bad), bad).toMatch(/^error/);
    }
    expect(s.run('glow stake poorer; glow tab play; badge gini on; guide lorenz gap; be 2')).not.toMatch(/error/);
    expect([...s.glows]).toEqual(['stake:poorer', 'tab:play']);
    expect(s.badges.gini).toBe(true);
    expect(s.you?.i).toBe(2);
    expect(s.youText()).toBe('#1 of 4 · 25%');
  });

  it('a checkpoint is a share link and the view: loaded, the same yard', () => {
    const s = new Session({ n: 16 });
    s.run('fx trade toss; rule tax 0.01; fx off; round 30; glow tab rules; badge round on; guide line 0.3; headroom 0.5; stakes on');
    const t = Session.load(s.share());
    t.applyViewState(s.viewState());
    expect(Array.from(t.game.wealth)).toEqual(Array.from(s.game.wealth));
    expect(t.viewState()).toEqual(s.viewState());
  });

  it('keys: in Learn Space pauses, ← goes back (mirrored right to left), 1 2 3 choose; nothing skips ahead; a focused slider keeps its arrows', () => {
    expect(keyAction(' ', 'page', 'none', true)).toBe('story-pause');
    expect(keyAction('Enter', 'page', 'none', true)).toBe('story-poke');
    expect(keyAction('ArrowRight', 'page', 'none', true)).toBe('story-poke');
    expect(keyAction('ArrowLeft', 'page', 'none', true)).toBe('story-back');
    expect(keyAction('ArrowLeft', 'page', 'none', true, true)).toBe('story-poke');
    expect(keyAction('ArrowRight', 'page', 'none', true, true)).toBe('story-back');
    expect(keyAction('2', 'page', 'none', true)).toBe('story-pick');
    expect(keyAction('ArrowRight', 'slider', 'none', true)).toBe('native');
    expect(keyAction('PageDown', 'slider', 'none', true)).toBe('native');
    expect(keyAction('Enter', 'slider', 'none', true)).toBe('story-poke');
    expect(keyAction(' ', 'control', 'none', true)).toBe('native');
    expect(keyAction(' ', 'slider', 'none', false)).toBe('play-pause');
    // in Play, Space still plays and pauses
    expect(keyAction(' ', 'page', 'none', false)).toBe('play-pause');
  });

  it('the program shown is the core: its sliders as numbers, no watched numbers or plots; put back, the same program', () => {
    const p = stageProgram(4);
    const st = strip(p, (name) => (name === 'stake' ? 0.15 : name === 'tax' ? 0.05 : undefined));
    const text = JSON.stringify(st.program);
    expect(text).not.toMatch(/panel\./);
    expect(text).toMatch(/"v":0\.15/);
    expect(st.sliders.size).toBe(2);
    // the Gini and effective number, and the three charts (Gini, Lorenz, CCDF)
    expect(st.removed).toHaveLength(5);
    const back = unstrip(st.program, st);
    // the same program, its sliders starting at what they held
    expect(JSON.stringify(back).replace(/"start":\{"op":"pct","v":[\d.]+\}/g, 'S')).toBe(JSON.stringify(p).replace(/"start":\{"op":"pct","v":[\d.]+\}/g, 'S'));
    expect(validate(back)).toEqual([]);
  });

  it('the three yards: the extremes and one between, from equal, their places shuffled the same for everyone', () => {
    expect(YARDS).toHaveLength(3);
    expect(YARDS[0].tax).toBe(0);
    expect(YARDS[2].tax).toBeGreaterThan(YARDS[1].tax);
    expect(shuffle(YARDS, SEED)).toEqual(shuffle(YARDS, SEED));
  });

  it('owner 2026-10-21: the three yards, 16 squares each, show what they are within seconds: very unequal, between, very equal', () => {
    const ginis = YARDS.map((_, k) => {
      const s = yardSession(k);
      expect(s.game.n).toBe(16);
      for (let f = 0; f < 60 * 6; f++) s.frame(1 / 60);
      return statsOf(s.game.wealth).gini;
    });
    expect(ginis[0]).toBeGreaterThan(0.35);
    expect(ginis[1]).toBeGreaterThan(ginis[2] + 0.08);
    expect(ginis[0]).toBeGreaterThan(ginis[1] + 0.15);
    expect(ginis[2]).toBeLessThan(0.15);
  });

  it('owner 2026-10-21: the photo for any small N_eff, copies side by side; over the box, the overflow is cut off and thrown; short, one more copy is cut to fill the gap', () => {
    expect([2.9, 2.5, 3, 3.3, 1.2, 6.4, 7].map(stripOf)).toEqual([3, 3, 3, 3, 1, 6, 0]);
    const neffOf = (w: number[]) => 1 / w.reduce((s, x) => s + x * x, 0);
    // what the photo ends as: the box exactly, the copies, the cut, the fraction counted
    const end = (w: number[]) => {
      const f = compile(parseRecipe(PRESETS.neff), w);
      const scene = emptyScene();
      prints(f, 60, scene);
      return { f, scene };
    };
    // N_eff 2.89: three copies, 0.11 over the box: cut off and thrown away
    const over = [0.48, 0.27, 0.2, 0.05];
    const a = end(over);
    expect(a.f.prints).toHaveLength(2);
    expect(a.f.photo!.cut).toBeCloseTo(1 - 3 / neffOf(over), 12);
    expect(a.scene.clip!.x + a.scene.clip!.w).toBeCloseTo(BOX + 1, 12);
    expect(a.scene.ghosts.filter((g) => g.free).every((g) => g.alpha === 0)).toBe(true);
    expect(a.scene.labels.at(-1)!.text).toBe(neffOf(over).toFixed(1));
    // N_eff 3.33: three copies leave a gap; one more, cut, its piece fills the gap exactly
    const short = [0.4, 0.3, 0.15, 0.15];
    const b = end(short);
    const gap = b.f.photo!.cut!;
    expect(gap).toBeCloseTo(1 - 3 / neffOf(short), 12);
    expect(gap).toBeGreaterThan(0);
    const piece = b.scene.ghosts.find((g) => g.free && g.alpha > 0 && g.cut)!;
    expect(piece.cut!.x0).toBeCloseTo(BOX + 1 - gap, 9);
    expect(piece.cut!.x1).toBeCloseTo(BOX + 1, 9);
    expect(b.scene.labels.at(-1)!.text).toBe(neffOf(short).toFixed(1));
  });

  it('owner 2026-10-22: the players’ money shared another way (1·6), and their duels, leave them the same height, each as wide as its money; a link replays them so', () => {
    const s = new Session({ n: 4 });
    s.run('meet 0 1; split 0.3');
    const [a, b] = s.players()!;
    const w = s.game.wealth;
    expect(w[a] / (w[a] + w[b])).toBeCloseTo(0.3, 9);
    expect(s.aspect[a]).toBeCloseTo(0.6, 9);
    expect(s.aspect[b]).toBeCloseTo(1.4, 9);
    s.run('fx trade off; duel 0 1 3');
    s.stage.finish();
    s.frame(1);
    expect(s.stage.h[a]).toBeCloseTo(s.stage.h[b], 9);
    // a gift that is neither still cuts across the longer side (the trades' own shapes)
    s.run('give 2 3 0.05');
    expect(s.aspect[2]).not.toBe(1);
    const t = Session.load(s.share());
    expect(Array.from(t.aspect)).toEqual(Array.from(s.aspect));
  });

  it('partners named stand a table apart: their stakes meet in the middle, each well off its own; the others watch from below', () => {
    const s = new Session({ n: 4 });
    s.run('fx trade toss; rule beta 0.3; meet 0 1; stakes on');
    s.stage.finish();
    s.frame(1);
    const scene = emptyScene();
    s.extras(scene);
    const [p, q] = scene.pieces.map((x) => x.box).sort((a, b) => a.x - b.x);
    // touching in the middle, the same height (owner, 2026-10-22: no gap between)
    expect(q.x - (p.x + p.w)).toBeCloseTo(0, 9);
    expect(q.h).toBeCloseTo(p.h, 12);
    // each off its own by the rest of the table
    const left = s.stage.x[0] < s.stage.x[1] ? 0 : 1;
    const rest = scene.display.get(left)!;
    expect(p.x - (rest.x + rest.w)).toBeGreaterThan(0.08);
    // owner, 2026-10-22: a stake only comes apart, its owner's slice, nothing reshaped: the strip and what is left
    // are its owner as it stood, cut in two (so moving the stake shows the share)
    const own = { x: s.stage.x[left], y: s.stage.y[left], w: s.stage.w[left], h: s.stage.h[left] };
    expect(p.h).toBeCloseTo(own.h, 12);
    expect(rest.h).toBeCloseTo(own.h, 12);
    expect(rest.x).toBeCloseTo(own.x, 12);
    expect(p.w + rest.w).toBeCloseTo(own.w, 12);
    for (const i of [2, 3]) expect(s.stage.y[i] + s.stage.h[i]).toBeLessThan(Math.min(s.stage.y[0], s.stage.y[1]));
    // a duel is a gift in the log, so a link replays it
    s.run('fx trade off; duel 0 1 5');
    const t = Session.load(s.share());
    expect(Array.from(t.game.wealth)).toEqual(Array.from(s.game.wealth));
    // and its shapes, the trades' own (review 2026-10-21, 5)
    expect(Array.from(t.aspect)).toEqual(Array.from(s.aspect));
  });

  it('the room keeps its squares in its band; charts stay in the box', () => {
    const s = new Session({ n: 16 });
    s.run('band 0.4 1.5; finish');
    s.stage.finish();
    for (let i = 0; i < 16; i++) {
      expect(s.stage.y[i]).toBeGreaterThanOrEqual(0.4 - 1e-9);
      expect(s.stage.y[i] + s.stage.h[i]).toBeLessThanOrEqual(1.5 + 1e-9);
    }
    s.run('pose fold; finish');
    expect(Math.min(...Array.from({ length: 16 }, (_, i) => s.stage.y[i]))).toBeCloseTo(0.5, 9);
  });

  it('side = wealth: true squares whose sides add up to the box, side by side, however trades shaped them', () => {
    const s = new Session({ n: 4, seed: SEED });
    // trades leave people oblong
    s.run('fx trade piece; play 8; until round 40');
    for (let t = 0; t < 60 && s.script; t += 1 / 30) s.frame(1 / 30);
    s.finishTransit();
    expect(Math.max(...Array.from(s.aspect))).toBeGreaterThan(1.05);
    s.run('pose squared desc row; finish');
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      expect(s.stage.w[i]).toBeCloseTo(s.stage.h[i], 12);
      sum += s.stage.w[i];
    }
    expect(sum).toBeCloseTo(1, 9);
  });

  it('the running total, made of the squares: a tower of blocks 1/N wide, pulled into stairs on the Lorenz curve', () => {
    const s = new Session({ n: 4, seed: SEED });
    s.run('fx off; round 60; pose stairs; finish');
    const order = [0, 1, 2, 3].sort((p, q) => s.game.wealth[p] - s.game.wealth[q]);
    let c = 0;
    order.forEach((i, k) => {
      expect(s.stage.w[i]).toBeCloseTo(1 / 4, 9);
      expect(s.stage.x[i]).toBeCloseTo(0.5 + k / 4, 9);
      expect(s.stage.y[i]).toBeCloseTo(0.5 + c, 9);
      c += s.game.wealth[i];
      expect(s.stage.y[i] + s.stage.h[i]).toBeCloseTo(0.5 + c, 9);
    });
    s.run('pose tower; finish');
    for (const i of order) expect(s.stage.x[i]).toBeCloseTo(0.5, 9);
  });
});

describe('owner, 2026-10-21: the box, the edges', () => {
  it('in the box, trades are shown when asked (fx chart on); otherwise they happen at once', () => {
    for (const chart of [false, true]) {
      const s = new Session({ n: 4, seed: 7 });
      s.run(`fold; fx trade piece; fx chart ${chart ? 'on' : 'off'}; round`);
      expect(s.transit.busy, `chart ${chart}`).toBe(chart);
    }
  });

  it('glow edge bottom lights every square’s bottom edge, its side', () => {
    const s = new Session({ n: 4, seed: 7 });
    s.run('squared still; finish; glow edge bottom');
    const scene = emptyScene();
    s.extras(scene);
    expect(scene.edges).toHaveLength(4);
    for (const e of scene.edges) expect(e.y0).toBe(e.y1);
    s.run('glow edge off');
    const none = emptyScene();
    s.extras(none);
    expect(none.edges).toHaveLength(0);
  });
});


/** Frames, the film's and the stage's, for `seconds` (or until `stop`). Returns the seconds played. */
function roll(r: StoryRunner, host: { s: Session }, seconds: number, stop?: () => boolean, dt = 1 / 30): number {
  let t = 0;
  while (t < seconds && !stop?.()) {
    const film = r.paused ? 0 : dt * r.speed;
    r.frame(film, dt);
    host.s.frame(film);
    t += dt;
  }
  return t;
}

/** The engine's own game, as the film plays it: everyone equal, the demo trade between 0 and 1, then the rounds. */
function filmGame(seed: number, rounds: number): Session {
  const s = new Session();
  s.runAtOnce('film', ['n 16', `seed ${seed}`, 'rule beta 0.1', 'rule tax 0', 'room', 'finish', 'meet 0 1', 'duel 0 1', 'meet off', `round ${rounds}`, 'finish']);
  return s;
}

describe('Learn v2, as data (docs/learn-v2.md)', () => {
  it('every beat has its words; every line is a command the console knows', () => {
    for (const b of BEATS) {
      expect(STORY.beats[b.key], b.key).toBeTruthy();
      for (const text of [b.enter, b.run]) {
        for (const line of linesOf(text)) {
          const word = line.split(/\s+/)[0];
          expect(VOCABULARY.includes(word), `${b.key}: ${line}`).toBe(true);
        }
      }
    }
  });

  it('a film with chapters: the parts start where the film, Why, a rule, the tax and the yards begin', () => {
    expect(PART_STARTS.map((k) => BEATS[k].key)).toEqual(['yard', 'why-start', 'tax-what', 'taxwork-have', 'veil-yard']);
    expect(STORY.parts).toHaveLength(PART_STARTS.length);
  });

  it('owner 2026-12-19: only two places force the visitor, the guess and which yard; nothing else waits for them', () => {
    expect(BEATS.filter((b) => b.must).map((b) => b.key)).toEqual(['guess', 'veil-which']);
    // the tax slider is not forced: left alone, the film sets it
    const choose = BEATS[beatAt('tax-choose')];
    expect(choose.wait).toMatchObject({ kind: 'slide', after: 6, to: 0.02 });
    // each part ends with its ways on
    for (const k of PART_STARTS.slice(1).map((k) => k - 1).concat(BEATS.length - 1)) {
      expect(BEATS[k].end, BEATS[k].key).toBe(true);
      expect(BEATS[k].controls?.menu?.length, BEATS[k].key).toBeGreaterThan(0);
    }
  });

  it('amounts as Learn says them: whole dollars, a thousands comma, under a dollar in words', () => {
    expect(money(1070.95)).toBe('$1,071');
    expect(money(9.4)).toBe('$9');
    expect(money(0.4)).toBe('less than $1');
    const s = new Session({ n: 16 });
    expect(fill('The richest has {richest} of the $1,600.', s)).toBe('The richest has $100 of the $1,600.');
    expect(fill('Sixteen people live in this **yard**.', s)).toBe('Sixteen people live in this <strong>yard</strong>.');
  });

  it('the guess’s pictures: seed 2027 at the round its richest reaches each answer', () => {
    for (const key of ['100', '400', '1200'] as const) {
      const g = new Game(16, PICTURE_SEED, { beta: 0.1, tax: 0 });
      if (PICTURE_ROUNDS[key]) g.round(PICTURE_ROUNDS[key]);
      const richest = Math.max(...g.wealth) * 1600;
      expect(Math.abs(richest - Number(key)) / Number(key), key).toBeLessThan(0.03);
    }
  });
});

describe('Learn v2: the film', () => {
  it('plays by itself to the guess, waits there however long, and a square speaks every 12 s', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    const t = roll(r, host, 120, () => r.beat?.key === 'guess');
    expect(r.beat?.key).toBe('guess');
    // the yard, the money, the demo trade, a round: under a minute
    expect(t).toBeLessThan(60);
    expect(host.s.game.run.round).toBe(2);
    expect(host.s.gifts).toBe(1);
    roll(r, host, 11);
    expect(r.bubble).toBeNull();
    roll(r, host, 1.5);
    expect(r.bubble?.key).toBe('guess');
    roll(r, host, 60);
    expect(r.beat?.key).toBe('guess');
  });

  it('the result is the engine’s: its richest and its count under $10 are the game’s own, at round 4,000', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    roll(r, host, 120, () => r.beat?.key === 'guess');
    r.choose('1200');
    roll(r, host, 60, () => r.beat?.key === 'richest' && r.wordsShown);
    const engine = filmGame(SEED, 4000);
    expect(host.s.game.run.round).toBe(4000);
    expect(Array.from(host.s.game.wealth)).toEqual(Array.from(engine.game.wealth));
    expect(r.plain).toBe(`The richest has ${money(richestOf(engine))} of the $1,600.`);
    expect(r.plain).toBe('The richest has $1,071 of the $1,600.');
    roll(r, host, 30, () => r.beat?.key === 'poor');
    expect(r.plain).toBe('12 of the 16 have less than $10.');
    // the film stops at its end, its ways on offered
    roll(r, host, 60);
    expect(r.beat?.key).toBe('fair');
    expect(r.beat?.controls?.menu?.[0]).toBe('why');
  });

  it('Run again: everyone equal again, new coin flips and pairings, straight to the fast-forward', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    roll(r, host, 120, () => r.beat?.key === 'guess');
    r.choose('400');
    roll(r, host, 120, () => r.beat?.key === 'fair' && !r.playing);
    const first = Array.from(host.s.game.wealth);
    r.follow('again');
    expect(r.beat?.key).toBe('see');
    expect(r.seed).not.toBe(SEED);
    expect(host.s.game.seed).toBe(r.seed);
    expect(host.s.game.run.round).toBe(0);
    roll(r, host, 60, () => r.beat?.key === 'richest');
    expect(host.s.game.run.round).toBe(4000);
    expect(Array.from(host.s.game.wealth)).not.toEqual(first);
    // the new game is the engine's own, with the new seed
    expect(Array.from(host.s.game.wealth)).toEqual(Array.from(filmGame(r.seed, 4000).game.wealth));
  });

  it('owner 2026-12-19: nothing skips ahead by accident; pokes make a square say it plays by itself (twice at most)', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    roll(r, host, 1);
    const at = r.at;
    r.poke('touch');
    expect(r.at).toBe(at);
    expect(r.bubble).toBeNull();
    r.poke('touch');
    expect(r.at).toBe(at);
    expect(r.bubble?.key).toBe('plays');
    expect(STORY.bubbles[r.bubble!.key][r.device]).toBe('It plays by itself. No need to tap.');
    r.input('key');
    expect(r.bubble).toBeNull();
    for (let k = 0; k < 6; k++) {
      roll(r, host, 4);
      r.poke('key');
      r.poke('key');
    }
    // said twice in all, then the film lets the visitor be
    expect(r.bubble).toBeNull();
  });

  it('Pause holds everything: the beat, its lines, the yard; paused 20 s, a square says how to go on', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    roll(r, host, 120, () => r.beat?.key === 'round');
    roll(r, host, 2);
    r.pause();
    const at = r.at;
    const round = host.s.game.run.round;
    const x = Array.from(host.s.stage.x);
    roll(r, host, 19);
    expect(r.at).toBe(at);
    expect(host.s.game.run.round).toBe(round);
    expect(Array.from(host.s.stage.x)).toEqual(x);
    expect(r.bubble).toBeNull();
    roll(r, host, 1.5);
    expect(r.bubble?.key).toBe('paused');
    r.pause();
    roll(r, host, 60, () => r.beat?.key === 'guess');
    expect(r.beat?.key).toBe('guess');
  });

  it('Back plays this beat again from its start; within its first second, the beat before; never out of its part', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    roll(r, host, 120, () => r.beat?.key === 'coin');
    roll(r, host, 0.5);
    r.back();
    expect(r.beat?.key).toBe('bet');
    roll(r, host, 120, () => r.beat?.key === 'coin');
    roll(r, host, 3);
    r.back();
    expect(r.beat?.key).toBe('coin');
    // the coin is tossed again from where it was: the same toss
    roll(r, host, 120, () => r.beat?.key === 'area');
    expect(host.s.gifts).toBe(1);
    r.enterPart(1);
    r.back();
    expect(r.beat?.key).toBe('why-start');
  });

  it('Speed: faster, the film reaches the guess sooner; the game is the same', () => {
    const times = SPEEDS.map((speed) => {
      const { host, h } = page();
      const r = new StoryRunner(h, fakeWidgets().widgets);
      r.setSpeed(speed);
      r.start();
      const t = roll(r, host, 200, () => r.beat?.key === 'guess');
      expect(host.s.game.run.round).toBe(2);
      return t;
    });
    expect(times[0]).toBeGreaterThan(times[1]);
    expect(times[1]).toBeGreaterThan(times[2]);
  });

  it('left and opened again, Learn goes on where it was', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    roll(r, host, 120, () => r.beat?.key === 'area');
    r.leave();
    expect(r.at).toBe(-1);
    r.start();
    expect(r.beat?.key).toBe('area');
    expect(host.s.gifts).toBe(1);
  });
});

describe('Learn v2: the chapters', () => {
  it('Why: you lose $10, then win $9; won first, you win $10 then lose $11: $99 both ways', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.enterPart(1);
    const at = (key: string) => {
      roll(r, host, 60, () => r.beat?.key === key && !r.playing);
      return [Math.round(100 * host.s.dollarsOf(0)) / 100, Math.round(100 * host.s.dollarsOf(1)) / 100];
    };
    expect(at('why-start')).toEqual([100, 200]);
    expect(at('why-lose')).toEqual([90, 210]);
    expect(at('why-nine')).toEqual([99, 201]);
    expect(at('why-first')).toEqual([100, 200]);
    expect(at('why-first-99')).toEqual([99, 201]);
    // the table's rows are the four ways two bets go, from $100 and $200
    const ways = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => {
      let you = 100;
      let them = 200;
      for (const won of [a, b]) {
        const stake = 0.1 * Math.min(you, them);
        you += won ? stake : -stake;
        them -= won ? stake : -stake;
      }
      return [Math.round(you), Math.round(them)];
    });
    expect(ways).toEqual([[81, 219], [99, 201], [99, 201], [121, 179]]);
    roll(r, host, 120, () => r.beat?.key === 'why-end' && !r.playing);
    expect(host.s.game.run.round).toBe(4000);
    expect(Array.from(host.s.game.wealth)).toEqual(Array.from(filmGame(SEED, 4000).game.wealth));
  });

  it('a tax: the same yard, the same flips, only the rate differs; left alone, the film sets 2%', () => {
    const result = (tax: number | null) => {
      const { host, h } = page();
      const r = new StoryRunner(h, fakeWidgets().widgets);
      r.enterPart(2);
      expect(host.s.game.run.round).toBe(4000);
      roll(r, host, 30, () => r.beat?.key === 'tax-choose');
      if (tax !== null) r.slide('tax', tax);
      roll(r, host, 120, () => r.beat?.key === 'tax-poor' && !r.playing);
      expect(host.s.game.run.round).toBe(4100);
      return { s: host.s, r };
    };
    const untouched = result(null);
    expect(untouched.s.game.rules.tax).toBe(0.02);
    const none = result(0);
    // no tax: the game just goes on, as the engine plays it
    expect(Array.from(none.s.game.wealth)).toEqual(Array.from(filmGame(SEED, 4100).game.wealth));
    expect(none.r.plain).toBe('12 of the 16 have less than $10.');
    const one = result(0.01);
    expect(one.r.plain).toBe('Nobody has less than $10.');
    expect(one.r.compare).toEqual({ before: '12', after: '0' });
    expect(richestOf(one.s)).toBeLessThan(richestOf(none.s));
  });

  it('how the tax works: $40, $80, $120, $160; 5% each; $5 back each: $43, $81, $119, $157', () => {
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.enterPart(3);
    const dollars = () => Array.from({ length: 4 }, (_, i) => Math.round(100 * host.s.dollarsOf(i)) / 100);
    expect(dollars()).toEqual([40, 80, 120, 160]);
    roll(r, host, 120, () => !!r.beat?.end && !r.playing);
    expect(dollars()).toEqual([43, 81, 119, 157]);
  });

  it('which yard: the visitor must choose; choosing goes on to who you are', () => {
    const { host, h } = page();
    const { widgets, pick } = fakeWidgets();
    const r = new StoryRunner(h, widgets);
    r.enterPart(4);
    roll(r, host, 60, () => r.beat?.key === 'veil-which');
    roll(r, host, 13);
    expect(r.beat?.key).toBe('veil-which');
    expect(r.bubble?.key).toBe('yard');
    pick();
    roll(r, host, 30, () => r.beat?.key === 'veil-card');
    expect(r.beat?.key).toBe('veil-card');
  });

  it('leaving Learn mid-levy, Play trades on; the coin flips stay in Learn (trades as pieces in Play)', () => {
    for (const held of ['taxwork-paid', 'taxwork-split']) {
      const { host, h } = page();
      const r = new StoryRunner(h, fakeWidgets().widgets);
      r.enterPart(3);
      roll(r, host, 60, () => r.beat?.key === held && !r.playing);
      r.leave();
      const s = host.s;
      expect(s.transit.holdAt).toBeNull();
      const round = s.game.run.round;
      s.run('play');
      for (let t = 0; t < 20; t += 1 / 30) s.frame(1 / 30);
      expect(s.game.run.round, held).toBeGreaterThan(round + 2);
    }
    const { host, h } = page();
    const r = new StoryRunner(h, fakeWidgets().widgets);
    r.start();
    roll(r, host, 5);
    expect(host.s.transit.trade).toBe('toss');
    r.leave();
    expect(host.s.transit.trade).toBe('piece');
  });

  it('through every beat, back now and then: no errors, and every part reaches its end', () => {
    const { host, h } = page();
    const { widgets, pick } = fakeWidgets();
    const r = new StoryRunner(h, widgets);
    for (let p = 0; p < PART_STARTS.length; p++) {
      r.enterPart(p);
      let backs = 0;
      roll(r, host, 400, () => {
        if (r.beat?.wait?.kind === 'choose' && !r.done) r.choose('400');
        if (r.beat?.wait?.kind === 'pick' && !r.done) pick();
        if (backs < 3 && r.at % 3 === 0 && !r.playing) {
          backs++;
          r.back();
        }
        return !!r.beat?.end && !r.playing && r.done;
      });
      expect(r.beat?.end, `part ${p}: ${r.beat?.key}`).toBe(true);
    }
  });
});
