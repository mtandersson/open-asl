import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase2V17 } from '../src/ai/phase2v17';

type View = Parameters<typeof choosePhase2V17>[3];
const piece = (id: string, hex: string, defId = 'ge.467', broken = false): Piece =>
  ({ id, side: defId.split('.')[0]!, defId, loc: { kind: 'hex', hex }, tags: { broken } });
const action = (type: string, extra: Record<string, unknown> = {}): Action =>
  Object.freeze({ type, side: 'ge', decisionId: 'test', ...extra });
const advance = (id: string, to: string) => action('advance', { units: [id], to });
const pick = (menu: readonly Action[], v: View) => choosePhase2V17(17, menu, () => 0, v);
const end = action('endPhase');
const onto = advance('p', 'yQ10');
const gate: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ7', 'yQ8', 'yQ9', 'yQ10', 'yR10'],
  side: 'ge', phase: 'APh', turn: 3, turns: 6, moving: [], control: {},
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  exitHexes: ['yQ10'], exits: {}, pieces: {
    p: piece('p', 'yQ9'), q: piece('q', 'yQ10'), r: piece('r', 'yQ10', 'am.666'),
  },
};
const territory: View = { ...gate, exitHexes: [], control: { yQ10: 'am' },
  pieces: { p: piece('p', 'yQ9'), q: piece('q', 'yQ7') },
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ7', 'yQ8', 'yQ9', 'yQ10'], atLeast: 3 }] };

test('reinforce real scoring congestion, not a mere map name', () => {
  const menu = Object.freeze([end, onto]);
  expect(choosePhase2V16(16, menu, () => 0, gate)).toBe(end);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...gate, scenarioId })).toBe(onto);
  expect(pick(menu, { ...gate, pieces: { ...gate.pieces, r: piece('r', 'yQ8', 'am.666') } })).toBe(end);
  expect(pick(menu, { ...gate, pieces: { ...gate.pieces, r: piece('r', 'yQ10', 'am.666', true) } })).toBe(end);
});

test('prefer taking a duplicate while leaving the other scoring slot occupied', () => {
  const v = { ...gate, pieces: { ...gate.pieces,
    a: piece('a', 'yR10'), b: piece('b', 'yR10') } };
  const duplicate = advance('a', 'yQ10');
  expect(pick([end, onto, duplicate], v)).toBe(duplicate);
  expect(pick([end, onto, duplicate], { ...v, pieces: {
    ...v.pieces, b: piece('b', 'yR10', 'ge.467', true),
  } })).toBe(onto);
});

test('do not displace scoring conversions or mandatory choices', () => {
  const exit = advance('q', 'outside');
  const v = { ...gate, exits: { am: { hs: 2, smc: 1 } }, pieces: {
    ...gate.pieces, r: piece('r', 'yR10', 'am.666'),
  } };
  expect(pick([end, onto, exit], v)).toBe(exit);
  expect(pick([end], gate)).toBe(end);
  expect(pick([onto], gate)).toBe(onto);
  expect(() => choosePhase2V17(18, [end], () => 0, gate)).toThrow();
});

test('reclaim an empty rival point, respecting every blocker and the alternate area', () => {
  const menu = [end, onto];
  expect(choosePhase2V16(16, menu, () => 0, territory)).toBe(end);
  expect(pick(menu, territory)).toBe(onto);
  expect(pick(menu, { ...territory, control: {} })).toBe(end);
  expect(pick(menu, { ...territory, pieces: {
    ...territory.pieces, r: piece('r', 'yQ10', 'am.L81', true),
  } })).toBe(end);
  expect(pick(menu, { ...territory, victory: [{ kind: 'any', side: 'am', of: [
    ...territory.victory,
    { kind: 'noGoodOrderEnemyIn', side: 'am', hexes: ['yQ9'], mmcOnly: true, unbroken: true },
  ] }] })).toBe(end);
});

test('do not allocate the only reclaim twice when a second assignment exists', () => {
  const conflict = advance('p', 'yQ8');
  const sole = advance('q', 'yQ8');
  const v = { ...territory, control: { yQ8: 'am', yQ10: 'am' } };
  const choice = pick([conflict, end, onto, sole], v);
  expect(choice === sole || choice === onto).toBe(true);
});
