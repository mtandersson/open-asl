import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2 } from '../src/ai/phase2';
import { choosePhase2V12 } from '../src/ai/phase2v12';

type View = Parameters<typeof choosePhase2V12>[3];
const piece = (id: string, hex: string, side = 'ge', defId = 'ge.467', broken = false): Piece =>
  ({ id, side, defId, loc: { kind: 'hex', hex }, tags: { broken } });
const action = (type: string, extra: Record<string, unknown> = {}, side = 'ge'): Action =>
  Object.freeze({ type, side, decisionId: 'test', ...extra });
const pick = (menu: Action[], ctx: View) => choosePhase2V12(12, menu, () => 0, ctx);
const wait = action('move.end');
const sell = action('move.exit', { unit: 'p' });
const leave = action('move.step', { to: 'virtual' });
const end = action('endPhase');
const gate: View = {
  scenarioId: 'renamed', board: 'y', allHexes: ['yQ8', 'yQ9', 'yQ10'],
  side: 'ge', phase: 'MPh', turn: 1, turns: 6, current: 'yQ10', moving: ['p'], control: {},
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  exitHexes: ['yQ10'], exits: { am: { hs: 2, smc: 1 } }, pieces: { p: piece('p', 'yQ10') },
};

test('a shared terminal has option value until the last response, regardless of scenario label', () => {
  for (const id of ['one', 'another']) {
    const ctx = { ...gate, scenarioId: id };
    for (const move of [sell, leave]) {
      expect(choosePhase2(11, [wait, move], () => 0, ctx)).toBe(move);
      expect(pick([wait, move], ctx)).toBe(wait);
      expect(pick([wait, move], { ...ctx, turn: 6 })).toBe(move);
      expect(pick([wait, move], { ...ctx, turn: 6, exits: { am: { hs: 2, smc: 0 } } })).toBe(wait);
    }
    const ap = { ...ctx, phase: 'APh', current: undefined, moving: [] };
    const convert = action('advance', { to: 'virtual', units: ['p'] });
    expect(pick([end, convert], ap)).toBe(end);
    expect(pick([end, convert], { ...ap, turn: 6 })).toBe(convert);
  }
});

test('excess capacity can score and mandatory actions are never suppressed', () => {
  const others = Object.fromEntries(Array.from({ length: 6 }, (_, i) =>
    [String(i), piece(String(i), i < 3 ? 'yQ8' : 'yQ9')]));
  expect(pick([wait, sell], { ...gate, pieces: { ...gate.pieces, ...others } })).toBe(sell);
  expect(pick([sell], gate)).toBe(sell);
  expect([sell, leave]).toContain(pick([sell, leave], gate));
  expect(() => choosePhase2V12(13, [wait], () => 0.3, gate)).toThrow();
});

test('do not vacate the final marker if that would concede an alternative goal', () => {
  const ctx: View = { ...gate, phase: 'APh', current: undefined, moving: [],
    control: { yQ9: 'am' }, victory: [{ kind: 'any', side: 'am', of: [
      { kind: 'controlHexes', side: 'am', hexes: ['yQ9'], atLeast: 1 },
      { kind: 'noGoodOrderEnemyIn', side: 'am', mmcOnly: true, unbroken: true, hexes: ['yQ10'] },
    ] }] };
  const gain = action('advance', { to: 'yQ9', units: ['p'] });
  expect(pick([end, gain], ctx)).toBe(end);
  expect(pick([end, gain], { ...ctx, pieces: { ...ctx.pieces, spare: piece('spare', 'yQ10') } })).toBe(gain);
});

test('prefer the available last point over a blocked square, even if its blocker is broken', () => {
  const ctx: View = { ...gate, side: 'am', phase: 'APh', current: undefined, moving: [],
    pieces: { p: piece('p', 'yQ9', 'am', 'am.747'), b: piece('b', 'yQ8', 'ge', 'ge.467', true) },
    victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ8', 'yQ10'], atLeast: 1 }] };
  const blocked = action('advance', { to: 'yQ8', units: ['p'] }, 'am');
  const free = action('advance', { to: 'yQ10', units: ['p'] }, 'am');
  const choices = [blocked, free, action('endPhase', {}, 'am')];
  expect(pick(choices, ctx)).toBe(free);
  expect(pick(choices, { ...ctx, pieces: { ...ctx.pieces, b: piece('b', 'yQ10', 'ge', 'ge.467', true) } })).toBe(blocked);
});
