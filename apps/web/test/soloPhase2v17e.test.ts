import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase2V17E } from '../src/ai/phase2v17e';

type View = Parameters<typeof choosePhase2V17E>[3];
const piece = (id: string, hex: string, defId = 'ge.467', broken = false): Piece =>
  ({ id, side: defId.split('.')[0]!, defId, loc: { kind: 'hex', hex }, tags: { broken } });
const action = (type: string, extra: Record<string, unknown> = {}): Action =>
  Object.freeze({ type, side: 'ge', decisionId: 'test', ...extra });
const pass = action('endPhase');
const offer = (target: string, units = ['p'], extra: Record<string, unknown> = {}) =>
  action('fire', { decl: { target, units, sw: [], ...extra } });
const pick = (menu: readonly Action[], v: View) => choosePhase2V17E(17, menu, () => 0, v);
const option = offer('yQ8');
const gate: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ6', 'yQ7', 'yQ8', 'yQ9', 'yQ10', 'yR9', 'yP9'],
  side: 'ge', phase: 'PFPh', turn: 3, turns: 6, moving: [], control: {},
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  exitHexes: ['yQ10'], exits: {}, expectation: () => 0.3,
  pieces: { p: piece('p', 'yQ9'), a: piece('a', 'yQ10'), r: piece('r', 'yQ8', 'am.666') },
};

test('a nearby idle slot becomes expensive if the main one needs refilling', () => {
  const menu = Object.freeze([pass, option]);
  expect(choosePhase2V16(16, menu, () => 0, gate)).toBe(pass);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...gate, scenarioId })).toBe(option);
  expect(pick(menu, { ...gate, pieces: { ...gate.pieces, a: piece('a', 'yQ10', 'ge.467', true) } })).toBe(pass);
  expect(pick(menu, { ...gate, exits: { am: { hs: 2, smc: 1 } } })).toBe(pass);
  expect(pick(menu, { ...gate, exits: { am: { hs: 2, smc: 1 }, ge: { hs: 2, smc: 0 } } })).toBe(option);
});

test('same board, new scoring opportunity: preserve the counter for an open reclaim', () => {
  const v: View = { ...gate, exitHexes: [], control: { yQ8: 'am', yR9: 'am', yQ10: 'ge' },
    victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ8', 'yR9', 'yQ10'], atLeast: 3 }] };
  expect(pick([pass, option], v)).toBe(pass);
  expect(pick([pass, option], { ...v, pieces: { ...v.pieces, x: piece('x', 'yR9', 'am.666') } })).toBe(option);
  expect(pick([option], v)).toBe(option);
  expect(() => choosePhase2V17E(16, [option], () => 0, v)).toThrow();
});

test('the third compatible opportunity changes the preferred root; reused roles do not', () => {
  const all = offer('yQ8', ['p', 'q', 's']), second = offer('yQ7', ['q']);
  const third = offer('yQ6', ['s']), linked = offer('yQ6', ['s'], { directors: ['h'] });
  const held: Piece = { id: 'tool', defId: 'ge.LMG', side: 'ge', loc: { kind: 'held', by: 'q' }, tags: {} };
  const shared = offer('yQ6', ['s'], { sw: ['tool'] });
  const v: View = { ...gate, pieces: { ...gate.pieces, q: piece('q', 'yR9'), s: piece('s', 'yP9'),
    x: piece('x', 'yQ7', 'am.666'), y: piece('y', 'yQ6', 'am.666'), tool: held, h: piece('h', 'yP9', 'ge.L80') },
    expectation: a => a === all ? 1.63 : a === option ? 0.8 : a === second ? 0.75 : 0.69 };
  expect(pick([pass, option, all, second], v)).toBe(all);
  expect(pick([pass, option, all, second, third], v)).toBe(option);
  expect(pick([pass, option, all, second, shared], v)).toBe(all);
  expect(pick([pass, option, all, second, linked], v)).toBe(option);
});

test('price only active opportunities and never count a mixed location as profit', () => {
  const scarce = { ...gate, expectation: () => 0.1, pieces: { ...gate.pieces, r: piece('r', 'yQ8', 'am.L81') } };
  expect(pick([pass, option], scarce)).toBe(option);
  expect(pick([pass, option], { ...scarce, exits: { am: { smc: 1, hs: 0 } } })).toBe(pass);
  for (const id of ['r', 'ally']) {
    const p = piece(id, 'yQ8', id === 'r' ? 'am.L81' : 'ge.467', true);
    expect(pick([pass, option], { ...scarce, pieces: { ...scarce.pieces, [id]: p } })).toBe(pass);
  }
});

test('bounded quotes and untouched non-preparation choices', () => {
  const offers = Array.from({ length: 28 }, () => offer('yQ8'));
  const seen: Action[] = [];
  expect(pick([pass, ...offers], { ...gate, expectation: a => {
    seen.push(a);
    return a === offers[24] ? 2 : 0;
  } })).toBe(pass);
  expect(seen).toEqual(offers.slice(0, 24));
  const other = { ...gate, phase: 'AFPh' };
  expect(pick([pass, option], other)).toBe(choosePhase2V16(16, [pass, option], () => 0, other));
});
