import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase2V17B } from '../src/ai/phase2v17b';

type View = Parameters<typeof choosePhase2V17B>[3];
const piece = (id: string, hex: string, defId = 'am.666', tags: Piece['tags'] = {}): Piece =>
  ({ id, side: defId.split('.')[0]!, defId, loc: { kind: 'hex', hex }, tags });
const action = (type: string, extra: Record<string, unknown> = {}, side = 'am'): Action =>
  Object.freeze({ type, side, decisionId: 'test', ...extra });
const start = (id: string) => action('move.start', { units: [id] });
const pick = (menu: readonly Action[], v: View) => choosePhase2V17B(17, menu, () => 0, v);
const end = action('endPhase');
const p = start('p'), l = start('l');
const gate: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ7', 'yQ8', 'yQ9', 'yQ10'],
  side: 'am', phase: 'MPh', turn: 3, turns: 6, moving: [], control: {},
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  exitHexes: ['yQ10'], exits: {}, pieces: {
    p: piece('p', 'yQ8'), q: piece('q', 'yQ7'), l: piece('l', 'yQ9', 'am.L81'),
  },
};
const territory: View = { ...gate, exitHexes: [],
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ10', 'yQ9'], atLeast: 2 }] };

test('reserve the scarce start until after ordinary scoring starts', () => {
  const menu = Object.freeze([end, l, p]);
  expect(choosePhase2V16(16, menu, () => 0, gate)).toBe(l);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...gate, scenarioId })).toBe(p);
  expect(pick([end, l], gate)).toBe(l);
  expect(pick(menu, { ...gate, pieces: { ...gate.pieces, l: piece('l', 'yQ10', 'am.L81') } })).toBe(l);
  expect(pick([l], gate)).toBe(l);
  expect(() => choosePhase2V17B(18, menu, () => 0, gate)).toThrow();
});

test('both category supply and a rival surcharge can reverse the order', () => {
  const menu = [end, l, p];
  const v = { ...gate, pieces: { ...gate.pieces, k: piece('k', 'yQ7', 'am.L80') } };
  expect(pick(menu, v)).toBe(p);
  expect(pick(menu, { ...v, exits: { ge: { hs: 2, smc: 0 } } })).toBe(l);
  expect(pick(menu, { ...v, pieces: { ...v.pieces, q: piece('q', 'yQ7', 'am.666', { broken: true }) } })).toBe(l);
  expect(pick(menu, territory)).toBe(p);
  expect(pick(menu, { ...territory, control: { yQ9: 'am', yQ10: 'am' } })).toBe(end);
});

const pass = action('defPass', {}, 'ge');
const response = () => action('defFire', { decl: { units: ['r'], target: 'yQ9', sw: [] } }, 'ge');
const option = response();
const defending = (v: View, moving: string[], value: number): View => ({
  ...v, side: 'ge', moving, expectation: () => value,
  pieces: { ...v.pieces, r: piece('r', 'yQ10', 'ge.467') },
});

test('only actual movers affect the response, not co-located spectators', () => {
  const menu = [pass, option];
  const v = defending({ ...gate, pieces: { ...gate.pieces, p: piece('p', 'yQ9') } }, ['l'], 0.14);
  expect(choosePhase2V16(16, menu, () => 0, v)).toBe(pass);
  expect(pick(menu, v)).toBe(option);
  expect(pick(menu, { ...v, moving: ['p'] })).toBe(pass);
  expect(pick(menu, { ...v, exits: { am: { hs: 0, smc: 1 } } })).toBe(pass);
  expect(pick(menu, { ...v, pieces: {
    ...v.pieces, k: piece('k', 'yQ7', 'am.L80'), j: piece('j', 'yQ7', 'am.L80'),
  } })).toBe(pass);
});

test('reserve ordinary responses only if a scarcer class may still move', () => {
  const v = defending(gate, ['p'], 0.45);
  expect(pick([pass, option], v)).toBe(pass);
  expect(pick([pass, option], { ...v, pieces: {
    ...v.pieces, l: piece('l', 'yQ9', 'am.L81', { moved: true }),
  } })).toBe(option);
  expect(pick([pass, option], defending(territory, ['p'], 0.36))).toBe(option);
  expect(pick([pass, option], defending(territory, ['l'], 0.36))).toBe(pass);
});

test('reweighting retains the original bounded public estimates', () => {
  const offers = Array.from({ length: 28 }, response);
  const seen: Action[] = [];
  const v = defending(gate, ['l'], 0);
  expect(pick([pass, ...offers], { ...v, expectation: a => {
    seen.push(a);
    return a === offers[23] ? 0.14 : undefined;
  } })).toBe(offers[23]);
  expect(seen).toEqual(offers.slice(0, 24));
});
