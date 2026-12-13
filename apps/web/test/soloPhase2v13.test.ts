import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V12 } from '../src/ai/phase2v12';
import { choosePhase2V13 } from '../src/ai/phase2v13';

type View = Parameters<typeof choosePhase2V13>[3];
const piece = (id: string, hex: string, tags: Piece['tags'] = {}, defId = 'ge.467'): Piece =>
  ({ id, side: 'ge', defId, loc: { kind: 'hex', hex }, tags });
const action = (type: string, extra: Record<string, unknown> = {}): Action =>
  Object.freeze({ type, side: 'ge', decisionId: 'test', ...extra });
const pass = action('endPhase');
const base: View = {
  scenarioId: 'renamed', board: 'y', allHexes: ['yQ8', 'yQ9', 'yQ10'],
  side: 'ge', phase: 'RPh', turn: 4, turns: 6, moving: [], control: {},
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  exitHexes: ['yQ10'], exits: {}, pieces: { p: piece('p', 'yQ10') },
};
const pick = (menu: readonly Action[], v: View) => choosePhase2V13(13, menu, () => 0, v);
const attempt = (unit: string) => action('rally.selfRally', { unit });

test('rank the scarce slot by expected capacity and actual scoring sites', () => {
  const a = attempt('a'), b = attempt('b');
  const menu = Object.freeze([a, b, pass]);
  const ctx = { ...base, pieces: {
    a: piece('a', 'yQ8', { broken: true }), b: piece('b', 'yQ10', { broken: true }),
  } };
  expect(choosePhase2V12(12, menu, () => 0, ctx)).toBe(a);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...ctx, scenarioId })).toBe(b);
  expect(pick(menu, { ...ctx, exitHexes: ['yQ8'] })).toBe(a);
  expect(pick(menu, { ...ctx, pieces: {
    ...ctx.pieces, b: piece('b', 'yQ10', { broken: true, dm: true }),
  } })).toBe(a);
});

test('a leader may unlock assisted recovery, but only where co-located', () => {
  const a = attempt('a'), leader = attempt('l');
  const ctx = { ...base, pieces: {
    a: piece('a', 'yQ8', { broken: true }), l: piece('l', 'yQ8', { broken: true }, 'ge.L81'),
  } };
  const menu = [a, leader, pass];
  expect(pick(menu, ctx)).toBe(leader);
  expect(pick(menu, { ...ctx, pieces: {
    ...ctx.pieces, l: piece('l', 'yQ9', { broken: true }, 'ge.L81'),
  } })).toBe(a);
});

test('choose a real simultaneous declaration over a random pass', () => {
  const ctx = { ...base, phase: 'CCPh' };
  const skip = action('cc.declare', { attacks: [] });
  const one = action('cc.declare', { attacks: [{ attackers: ['a'], targets: ['x'] }] });
  const two = action('cc.declare', { attacks: [{ attackers: ['a', 'b'], targets: ['x'] }] });
  expect(pick([skip, one, two], ctx)).toBe(two);
  expect(pick([skip], ctx)).toBe(skip);
  expect(() => choosePhase2V13(14, [skip], () => 0, ctx)).toThrow();
});

const offer = (target: string) =>
  action('fire', { decl: { units: ['p'], target, sw: [] } });
test('preserve mobility for a needed counter-score; take idle options at a held site', () => {
  const option = offer('yQ8');
  const menu = [pass, option];
  const ctx = { ...base, phase: 'PFPh', expectation: () => 0.6 };
  expect(choosePhase2V12(12, menu, () => 0, ctx)).toBe(pass);
  expect(pick(menu, ctx)).toBe(option);
  expect(pick(menu, { ...ctx, exits: { am: { hs: 2, smc: 1 } } })).toBe(pass);
  expect(pick(menu, { ...ctx, exits: {
    am: { hs: 2, smc: 1 }, ge: { hs: 2, smc: 0 },
  } })).toBe(option);
  expect(pick([pass, offer('yQ10')], ctx)).toBe(pass);
  expect(pick(menu, { ...ctx, exitHexes: ['yQ9'] })).toBe(pass);
});

test('same opportunity logic for controlled sites and no expansion of the odds budget', () => {
  const options = Array.from({ length: 28 }, () => offer('yQ8'));
  const visited = new Set<Action>();
  const ctx: View = { ...base, phase: 'PFPh', exitHexes: [],
    control: { yQ8: 'am', yQ9: 'am', yQ10: 'ge' },
    victory: [{ kind: 'controlHexes', side: 'am', hexes: base.allHexes.slice(), atLeast: 3 }],
    expectation: a => {
      expect(visited.has(a)).toBe(false);
      visited.add(a);
      return a === options[23] ? 0.6 : 0.1;
    } };
  expect(pick([pass, ...options], ctx)).toBe(options[23]);
  expect([...visited]).toEqual(options.slice(0, 24));
});
