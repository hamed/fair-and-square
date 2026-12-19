import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createEventClient, incomingShareSource, sharedUrl, type AnalyticsData } from '../stage/analytics.ts';
import { simulationSummary } from '../stage/analytics/simulation.ts';
import { Session } from '../stage/console/session.ts';
import { num } from '../model/ast.ts';
import { options, preset, program, taxOf, tradeOf } from '../model/presets.ts';
import { StoryRunner, type StoryHost } from '../stage/story/runner.ts';

describe('optional analytics delivery', () => {
  it('buffers the first 100 events, copies their properties, and flushes in order when the script loads', () => {
    const sent: number[] = [];
    let tracker: { track: (_name: string, data: AnalyticsData) => void } | undefined;
    const client = createEventClient(() => tracker);
    const data = { attempt: 0 };
    for (let k = 0; k < 105; k++) { data.attempt = k; client.track('learn_choice', data); }
    tracker = { track: (_name, props) => { sent.push(props.attempt as number); } };
    client.flush();
    client.flush();
    client.track('learn_choice', { attempt: 105 });
    expect(sent).toEqual([...Array.from({ length: 100 }, (_, k) => k), 105]);
  });

  it('ignores blocked, throwing, and rejected trackers', async () => {
    const send = vi.fn(() => { throw new Error('blocked'); });
    const client = createEventClient(() => ({ track: send }));
    expect(() => client.track('share', {})).not.toThrow();
    const rejected = createEventClient(() => ({ track: () => Promise.reject(new Error('offline')) }));
    rejected.track('share', {});
    await Promise.resolve();
    client.stop();
    client.track('share', {});
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('drops pending events after a script error', () => {
    const send = vi.fn();
    let ready = false;
    const client = createEventClient(() => ready ? { track: send } : undefined);
    client.track('share', {});
    client.stop();
    ready = true;
    client.flush();
    client.track('share', {});
    expect(send).not.toHaveBeenCalled();
  });
});

describe('share attribution and page URLs', () => {
  it('places source outside the untouched simulation fragment, without carrying unrelated query state', () => {
    const hash = '#n=16&seed=5&in=%5B%5D&at=20';
    for (const source of ['yard', 'square', 'embed'] as const) {
      const url = new URL(sharedUrl('https://example.com/fair/?opening=0', hash, source));
      expect(url.search).toBe(`?fs_share=${source}`);
      expect(url.hash).toBe(hash);
      expect(incomingShareSource(url.search)).toBe(source);
    }
    expect(incomingShareSource('')).toBe('unknown');
    expect(incomingShareSource('?fs_share=arbitrary-text')).toBe('unknown');
  });

  it('normalises analytics URLs and referrers while preserving unrelated campaign queries', () => {
    const window: { fsUmamiBeforeSend?: (type: string, payload: Record<string, unknown>) => Record<string, unknown> } = {};
    const location = new URL('https://example.com/fair/?fs_share=yard#n=10');
    runInNewContext(readFileSync('public/analytics-init.js', 'utf8'), { window, location, URL });
    const clean = window.fsUmamiBeforeSend!('event', {
      url: '/fair/?fs_share=yard&utm_source=news#p=private',
      referrer: 'https://other.com/?fs_share=square#p=private', name: 'share',
    });
    expect(clean).toEqual({ url: '/fair/?utm_source=news', referrer: 'https://other.com/', name: 'share' });
    for (const page of ['index.html', 'about.html', 'making-of.html']) {
      const html = readFileSync(page, 'utf8');
      expect(html).toContain('data-exclude-hash="true"');
      expect(html).toContain('data-domains="hamed.github.io"');
      expect(html.indexOf('analytics-init.js')).toBeLessThan(html.indexOf('cloud.umami.is/script.js'));
    }
  });
});

describe('simulation summaries', () => {
  it('uses actual live sliders and statistics without changing replay state', () => {
    const s = new Session({ n: 16, seed: 12 });
    s.run('fx off; rule beta 0.3; rule tax 0.01; round 7; give 1 2 0.01');
    const before = s.share();
    const data = simulationSummary(s);
    expect(data).toMatchObject({ sim_model: 'stage', sim_custom: false, sim_n: 16, sim_seed: 12,
      sim_stake_rule: 'poorer_share', sim_stake: 0.3, sim_tax_rule: 'wealth', sim_tax: 0.01,
      sim_coin_rule: 'fair', sim_round: 7, sim_step: s.game.run.steps, sim_input_count: s.game.run.inputs.length });
    expect(data.sim_gini).toBe(s.game.run.outputs().gini);
    expect(data.sim_richest_share).toBe(s.game.run.outputs().topOne);
    expect(s.share()).toBe(before);
    expect(Object.keys(data).length).toBeLessThanOrEqual(50);
  });

  it('identifies exact presets and reads their literal rates instead of the convenience getter defaults', () => {
    const s = new Session();
    s.setProgram(preset('wealth-tax').program);
    expect(s.game.rules.tax).toBe(0); // no tax slider exists in this preset
    expect(simulationSummary(s)).toMatchObject({ sim_model: 'wealth-tax', sim_custom: false, sim_stake: 0.1, sim_tax: 0.01 });
    s.setProgram(program({ stake: options.fixed(0.2) }));
    expect(simulationSummary(s)).toMatchObject({ sim_model: 'custom', sim_custom: true, sim_stake_rule: 'fixed', sim_stake: 0.2 });
  });

  it('categorises expressions and multiple rules without inventing scalar parameters', () => {
    const s = new Session();
    const expression = { op: 'op.arith', f: { op: 'mul' }, args: { a: num(0.1), b: num(2) } };
    s.setProgram(program({ stake: { op: 'stake.share', f: { of: 'poorer' }, args: { beta: expression } },
      then: [taxOf({ op: 'take.wealth', args: { rate: expression, from: { op: 'group.all' } } })] }));
    const dynamic = simulationSummary(s);
    expect(dynamic).toMatchObject({ sim_stake_rule: 'poorer_share_expression', sim_tax_rule: 'wealth_expression' });
    expect(dynamic).not.toHaveProperty('sim_stake');
    expect(dynamic).not.toHaveProperty('sim_tax');
    s.setProgram(program({ then: [tradeOf(), taxOf(options.wealthTax(0.01)), taxOf(options.gainsTax(0.3))] }));
    const multiple = simulationSummary(s);
    expect(multiple).toMatchObject({ sim_stake_rule: 'multiple', sim_tax_rule: 'multiple', sim_coin_rule: 'multiple' });
    expect(multiple).not.toHaveProperty('sim_stake');
    expect(multiple).not.toHaveProperty('sim_tax');
  });

  it('describes saving and growth without numeric stake/tax guesses or user-authored text', () => {
    const s = new Session();
    s.setProgram(preset('saving').program);
    expect(simulationSummary(s)).toMatchObject({ sim_stake_rule: 'split', sim_tax_rule: 'none' });
    s.setProgram(preset('growth').program);
    s.run('ask private question; by private author');
    const data = simulationSummary(s);
    expect(data).toMatchObject({ sim_model: 'growth', sim_stake_rule: 'none', sim_tax_rule: 'none', sim_coin_rule: 'none' });
    expect(data).not.toHaveProperty('sim_stake');
    expect(data).not.toHaveProperty('sim_tax');
    expect(JSON.stringify(data)).not.toMatch(/private|#|scripts|inputs/);
  });
});

describe('Learn event counting', () => {
  function reader() {
    let s = new Session({ n: 16 });
    const events: { name: string; data: AnalyticsData }[] = [];
    const host: StoryHost = { session: () => s, setSession: (next) => { s = next; }, ended() {},
      analytics: (name, data) => { events.push({ name, data }); } };
    const r = new StoryRunner(host, {});
    /** The film's frames until `stop` (at most two minutes). */
    const roll = (stop: () => boolean) => {
      for (let t = 0; t < 120 && !stop(); t += 1 / 30) {
        r.frame(1 / 30);
        s.frame(1 / 30);
      }
    };
    return { r, events, roll };
  }

  it('counts first answers and revisions, not duplicate clicks or checkpoint restoration', () => {
    const { r, events, roll } = reader();
    r.start();
    roll(() => r.beat?.key === 'guess');
    r.choose('400');
    r.choose('400');
    r.choose('1200');
    r.back();
    r.choose('1200');
    const choices = events.filter((e) => e.name === 'learn_choice');
    expect(choices.map((e) => [e.data.answer, e.data.attempt, e.data.method])).toEqual([['400', 1, 'manual'], ['1200', 2, 'manual']]);
    expect(events.filter((e) => e.name === 'learn_start')).toHaveLength(1);
    expect(events.filter((e) => e.name === 'learn_choice_shown')).toHaveLength(1);
    expect(events.filter((e) => e.name === 'learn_progress' && e.data.part === 0)).toHaveLength(1);
  });

  it('the reveal carries the guess and the result; the film’s end is counted once, Run again and chapters each as theirs', () => {
    const { r, events, roll } = reader();
    r.start();
    roll(() => r.beat?.key === 'guess');
    r.choose('1200');
    roll(() => r.beat?.key === 'fair' && !r.playing && r.beat.end === true && events.some((e) => e.name === 'learn_complete'));
    expect(events.find((e) => e.name === 'learn_reveal')?.data).toMatchObject({ seed: 2026, prediction: '1200', richest: 1071, poor: 12 });
    r.follow('again');
    expect(events.find((e) => e.name === 'learn_rerun')?.data.seed).not.toBe(2026);
    roll(() => r.beat?.key === 'fair' && !r.playing);
    roll(() => false);
    expect(events.filter((e) => e.name === 'learn_complete')).toHaveLength(1);
    r.follow('why');
    expect(events.find((e) => e.name === 'learn_chapter')?.data).toMatchObject({ chapter: 'Why did this happen?', source: 'fair' });
    r.end();
    expect(events.filter((e) => e.name === 'learn_complete')).toHaveLength(1);
  });

  it('counts the player: pause, back and speed', () => {
    const { r, events, roll } = reader();
    r.start();
    roll(() => r.beat?.key === 'meet');
    r.pause();
    r.pause();
    r.back();
    r.setSpeed(1.5);
    expect(events.filter((e) => e.name === 'learn_action').map((e) => e.data.action)).toEqual(['pause', 'pause', 'back', 'speed']);
  });

  it('which yard is shown as a question, and nothing answers it for the visitor', () => {
    const { r, events, roll } = reader();
    r.enterPart(4);
    roll(() => r.beat?.key === 'veil-which');
    roll(() => false);
    expect(r.beat?.key).toBe('veil-which');
    expect(r.done).toBe(false);
    expect(events.filter((e) => e.name === 'learn_choice')).toHaveLength(0);
    expect(events.find((e) => e.name === 'learn_choice_shown')?.data.question).toBe('yard');
  });
});
