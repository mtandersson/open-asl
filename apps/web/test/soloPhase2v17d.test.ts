import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase2V17D } from '../src/ai/phase2v17d';

type View = Parameters<typeof choosePhase2V17D>[3];
const piece = (id: string, hex: string, defId = 'am.666', broken = false): Piece =>
  ({ id, side: defId.split('.')[0]!, defId, loc: { kind: 'hex', hex }, tags: { broken } });
const action = (type: string, extra: Record<string, unknown> = {}): Action =>
  Object.freeze({ type, side: 'am', decisionId: 'test', ...extra });
const wait = action('move.end'), stop = action('endPhase');
const up = action('move.step', { to: 'yQ6' });
const down = action('move.step', { to: 'yQ8' });
const context: View = {
  scenarioId: 'test', board: 'y', allHexes: ['yQ5', 'yQ6', 'yQ7', 'yQ8', 'yQ9', 'yP8', 'yQ10', 'yR8'],
  side: 'am', phase: 'MPh', turn: 3, turns: 6, moving: ['p'], current: 'yQ7', control: {},
  victory: [], exitHexes: [], exits: {}, pieces: { p: piece('p', 'yQ7') },
};
const points = (hexes: string[], atLeast = 2): View => ({ ...context,
  victory: [{ kind: 'controlHexes', side: 'am', hexes, atLeast }] });
const pick = (menu: readonly Action[], v: View) => choosePhase2V17D(17, menu, () => 0, v);
const menu = Object.freeze([wait, up, down]);

test('equal optimistic routes: prefer the one with a second distinct continuation', () => {
  const v = points(['yQ5', 'yQ9', 'yP8']);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...v, scenarioId })).toBe(down);
  expect(pick(menu, points(['yQ5']))).toBe(up);
  expect(pick(menu, { ...v, control: { yQ9: 'am', yP8: 'am' },
    victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ5', 'yQ9', 'yP8'], atLeast: 3 }] })).toBe(up);
});

test('public blockers, including broken ones, remove projected points', () => {
  const v = points(['yQ5', 'yQ9', 'yP8']);
  expect(pick(menu, { ...v, pieces: { ...v.pieces,
    x: piece('x', 'yQ9', 'ge.467', true), y: piece('y', 'yP8', 'ge.L80', true),
  } })).toBe(up);
  expect(pick(menu, points(['yQ6', 'yQ8', 'yQ9']))).toBe(down);
});

test('waiting preserves an exposed one-point continuation, not a mandatory choice', () => {
  const v = points(['yQ8'], 1);
  const hostile = { ...v, pieces: { ...v.pieces,
    x: piece('x', 'yQ9', 'ge.467'), y: piece('y', 'yP8', 'ge.467'),
  } };
  expect(pick(menu, v)).toBe(down);
  expect(pick(menu, hostile)).toBe(wait);
  expect(pick([down], hostile)).toBe(down);
  expect(() => choosePhase2V17D(16, menu, () => 0, v)).toThrow();
});

const gate: View = { ...context, current: 'yQ9', moving: ['l'], exitHexes: ['yQ10'],
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  pieces: { l: piece('l', 'yQ9', 'am.L81') } };

test('actual conversion outranks a projected one, and reaching the gate now leaves the last advance', () => {
  const gateStep = action('move.step', { to: 'yQ10' });
  expect(pick([wait, down, gateStep], { ...gate, turn: 6 })).toBe(gateStep);
  const convert = action('move.exit', { unit: 'l' });
  expect(pick([wait, convert, down], { ...gate, current: 'yQ10',
    pieces: { l: piece('l', 'yQ10', 'am.L81') } })).toBe(convert);
});

test('reserve the last missing category rather than advance it alone into a contested gate', () => {
  const advance = action('advance', { to: 'yQ10', units: ['l'] });
  const v: View = { ...gate, phase: 'APh', moving: [], current: undefined, pieces: {
    ...gate.pieces, rival: piece('rival', 'yQ10', 'ge.467'),
  } };
  const options = [stop, advance];
  expect(choosePhase2V16(16, options, () => 0, v)).toBe(advance);
  expect(pick(options, v)).toBe(stop);
  expect(pick(options, { ...v, pieces: { ...v.pieces, p: piece('p', 'yQ10') } })).toBe(advance);
  expect(pick(options, { ...v, exits: { am: { hs: 0, smc: 1 } } })).toBe(advance);
  expect(pick([advance], v)).toBe(advance);
});
