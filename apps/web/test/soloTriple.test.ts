import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { checkParity, checkRow } from '../../../scripts/solo-triple-parity';
import { cap, contrast, parse, prefix, protocol, references, schedule } from '../../../scripts/solo-triple-plan';

test('references are the actual latest accepted three; no candidate number arithmetic', () => {
  expect(references).toEqual([16, 15, 14]);
  for (const bad of [17, 18, 19, 20, 13, 0]) {
    expect(() => schedule('x', 1, bad)).toThrow();
    expect(() => parse(['gate', '20', String(bad), '1'])).toThrow();
  }
  expect(() => parse(['gate', '20', '16', '1', 'user-salt'])).toThrow();
  expect(() => parse(['gate', '20', '16', '0'])).toThrow();
  expect(() => parse(['train', '20', '16', '1'], 'a'.repeat(32))).toThrow();
  expect(() => parse(['gate', '20', '16', '1'], '')).toThrow();
  expect(parse(['gate', '20', '16', '1'], 'f'.repeat(32))).toMatchObject({ replayOnly: true });
});

test('each block rotates both seats on every map, with distinct seeds and a controlled counterpart', () => {
  for (const ref of references) {
    const label = prefix('paired', ref, 0, 'unit');
    const jobs = schedule(label, 1, ref);
    expect(jobs.map(x => x.job.map + '/' + x.as)).toEqual([
      's7/am', 's7/ge', 's8/am', 's8/ge', 's19/am', 's19/ge',
    ]);
    const seeds = new Set(jobs.map(x => x.job.seed));
    expect(seeds.size).toBe(3);
    for (const { job, as, control } of jobs) {
      expect(job[as]).toBe(20);
      expect(job[as === 'ge' ? 'am' : 'ge']).toBe(ref);
      expect(control).toEqual({ ...job, [as]: 16 });
    }
    for (const others of [schedule(label, 2, ref), schedule(prefix('train', ref, 0, 'unit'), 1, ref),
      schedule(prefix('gate', ref, 1, 'unit'), 1, ref)])
      expect(others.some(x => seeds.has(x.job.seed))).toBe(false);
  }
});

const win = [1, 1, 1, 1, 1, 1], loss = win.map(x => -x), neutral = [1, -1, 1, -1, 0, 0];
test('six-game arithmetic, no incomplete block, no veto from individual maps or seats', () => {
  expect(contrast(1)(win).evidence).toBe(1.625);
  expect(contrast(1)(loss).evidence).toBe(0.375);
  expect(contrast(1)(neutral).evidence).toBe(1);
  const next = contrast(1);
  expect(() => next(win.slice(1))).toThrow();
  expect(() => next([...win, 0])).toThrow();
  expect(() => next([2, 0, 0, 0, 0, 0])).toThrow();
  // Losing both seats on one board does not veto the aggregate.
  const skew = [1, 1, -1, -1, 1, 1];
  let final = next(skew);
  while (!final.stopped) final = next(skew);
  expect(final.passes).toBe(true);
  expect(final.net).toBe(final.blocks * 2);
  expect(() => next(skew)).toThrow();
});

test('first crossing scales with attempt; replays and screens never qualify', () => {
  for (const k of [1, 2, 3]) {
    const gate = contrast(k), replay = contrast(k, true), train = contrast(0);
    for (let i = 1; i < 30; i++) {
      const expected = [1.25, 1.5, 1.75, 2].reduce((s, f) => s + f ** i, 0) / 4 >= 200 * k * (k + 1);
      const result = gate(win);
      expect(result.passes).toBe(expected);
      expect(replay(win)).toMatchObject({ crossed: expected, passes: false });
      expect(train(win).passes).toBe(false);
      if (expected) break;
    }
  }
});

test('pre-registered futility and hard cap retain the old default', () => {
  const never = contrast(1), tied = contrast(1), narrow = contrast(1);
  for (let i = 1; i <= cap; i++) {
    if (i <= 48) expect(never(neutral).futile).toBe(i === 48);
    if (i <= 96) expect(tied(i === 1 ? win : i === 2 ? loss : neutral).futile).toBe(i === 96);
    const r = narrow(i === 1 ? win : neutral);
    expect([r.stopped, r.passes]).toEqual([i === cap, false]);
  }
});

test('archived parity must match ordered jobs, trajectory hashes, outcomes and the exact bundle', () => {
  // Read only existing, committed logs. Do not initialize a match.
  const archived = ['routes606/routes606-parity.jsonl.gz', 'dual-16-14-k1.0001.jsonl.gz'].flatMap(file => {
    const path = fileURLToPath(new URL('../../../docs/solo-eval/' + file, import.meta.url));
    return gunzipSync(readFileSync(path)).toString().trim().split('\n')
      .map(line => JSON.parse(line)).filter(row => row.job).slice(0, 12);
  });
  const head = { protocol, mode: 'parity', bundle: 'valid' };
  const last = { summary: { mode: 'parity', matched: 24, verified: true } };
  const text = (rows = archived) => [head, ...rows, last].map(r => JSON.stringify(r)).join('\n');
  expect(checkParity(text(), 'valid', archived)).toMatch(/^[a-f0-9]{64}$/);
  expect(() => checkParity(text(), 'stale', archived)).toThrow();
  expect(() => checkParity(text(archived.slice(1)), 'valid', archived)).toThrow();
  expect(() => checkParity(text(archived.slice().reverse()), 'valid', archived)).toThrow();
  for (const damage of [{ hash: 'changed' }, { steps: -1 }, { winner: 'unknown' }, { status: 'error' }])
    expect(() => checkRow({ ...archived[0], ...damage }, archived[0])).toThrow();
});
