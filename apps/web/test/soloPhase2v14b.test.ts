import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V13 } from '../src/ai/phase2v13';
import { choosePhase2V14B } from '../src/ai/phase2v14b';

type View = Parameters<typeof choosePhase2V14B>[3];
const piece = (id: string, hex: string, defId = 'ge.467', broken = false): Piece =>
  ({ id, side: defId.split('.')[0]!, defId, loc: { kind: 'hex', hex }, tags: { broken } });
const action = (type: string, extra: Record<string, unknown> = {}, side = 'ge'): Action =>
  Object.freeze({ type, side, decisionId: 'test', ...extra });
const pick = (menu: readonly Action[], v: View) => choosePhase2V14B(14, menu, () => 0, v);
const end = action('endPhase');
const wait = action('move.end');
const step = action('move.step', { to: 'yQ10' });
const onto = action('advance', { to: 'yQ10', units: ['q'] });
const gate: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ8', 'yQ9', 'yQ10', 'yR9', 'yR10'],
  side: 'ge', phase: 'APh', turn: 3, turns: 6, moving: [], control: {},
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  exitHexes: ['yQ10'], exits: {}, pieces: { p: piece('p', 'yQ10'), q: piece('q', 'yQ9') },
};

test('reserve separate slots near the gate but refill it when empty or broken', () => {
  const menu = Object.freeze([end, onto]);
  expect(choosePhase2V13(13, menu, () => 0, gate)).toBe(onto);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...gate, scenarioId })).toBe(end);
  expect(pick(menu, { ...gate, pieces: { q: piece('q', 'yQ9') } })).toBe(onto);
  expect(pick(menu, { ...gate, pieces: { ...gate.pieces, p: piece('p', 'yQ10', 'ge.467', true) } })).toBe(onto);
  expect(pick(menu, { ...gate, exitHexes: ['yR9'] })).toBe(end);
});

test('same cap on crowding during ordinary movement; pair the missing category first', () => {
  const ctx = { ...gate, phase: 'MPh', current: 'yQ9', moving: ['q'] };
  expect(pick([wait, step], ctx)).toBe(wait);
  const pair = { ...ctx, pieces: { ...gate.pieces, q: piece('q', 'yQ9', 'ge.L80') } };
  expect(pick([wait, step], pair)).toBe(step);
  expect(pick([wait, step], { ...pair, pieces: { ...pair.pieces, l: piece('l', 'yQ10', 'ge.L81') } })).toBe(wait);
});

test('restore a lost lead before the last turn, not while a required category is missing', () => {
  const exit = action('move.exit', { unit: 'p' });
  const ctx = { ...gate, phase: 'MPh', current: 'yQ10', moving: ['p'], exits: { am: { hs: 2, smc: 1 } } };
  expect(choosePhase2V13(13, [wait, exit], () => 0, ctx)).toBe(wait);
  expect(pick([wait, exit], ctx)).toBe(exit);
  expect(pick([wait, exit], { ...ctx, pieces: { p: piece('p', 'yQ10', 'ge.L80') } })).toBe(wait);
  expect(pick([wait, exit], { ...ctx, exits: { am: { hs: 2, smc: 0 } } })).toBe(wait);
  const restored = { ...ctx, exits: { ...ctx.exits, ge: { hs: 2, smc: 0 } } };
  expect(pick([wait, exit], restored)).toBe(wait);
  const convert = action('advance', { units: ['p'], to: 'virtual' });
  expect(pick([end, convert], { ...gate, exits: ctx.exits })).toBe(convert);
});

test('the claimant still converts and a compulsory option is preserved', () => {
  const claim = action('move.exit', { unit: 'p' }, 'am');
  const stop = action('move.end', {}, 'am');
  const ctx = { ...gate, phase: 'MPh', side: 'am', moving: ['p'], current: 'yQ10',
    pieces: { p: piece('p', 'yQ10', 'am.666') } };
  expect(pick([stop, claim], ctx)).toBe(claim);
  expect(pick([onto], gate)).toBe(onto);
  expect(() => choosePhase2V14B(15, [end], () => 0, gate)).toThrow();
});

test('activate the constrained claimant before another with a second unblocked choice', () => {
  const p = action('move.start', { units: ['p'] }, 'am');
  const q = action('move.start', { units: ['q'] }, 'am');
  const menu = [p, q, action('endPhase', {}, 'am')];
  const ctx: View = { ...gate, phase: 'MPh', side: 'am', exitHexes: [],
    victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ9', 'yQ10'], atLeast: 2 }],
    pieces: { p: piece('p', 'yR9', 'am.666'), q: piece('q', 'yQ8', 'am.666') } };
  expect(choosePhase2V13(13, menu, () => 0, ctx)).toBe(p);
  expect(pick(menu, ctx)).toBe(q);
  expect(pick(menu, { ...ctx, control: { yQ10: 'am' } })).toBe(p);
  expect(pick(menu, { ...ctx, pieces: { ...ctx.pieces, b: piece('b', 'yQ10', 'ge.467', true) } })).toBe(p);
});
