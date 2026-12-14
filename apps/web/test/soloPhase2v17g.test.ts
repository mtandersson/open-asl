import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase2V17G } from '../src/ai/phase2v17g';

type View = Parameters<typeof choosePhase2V17G>[3];
const piece = (id: string, defId = 'ge.467', tags: Piece['tags'] = {}): Piece =>
  ({ id, side: defId.split('.')[0]!, defId, loc: { kind: 'hex', hex: id === 'r' ? 'yQ8' : 'yQ9' }, tags });
const action = (type: string, extra: Record<string, unknown> = {}): Action =>
  Object.freeze({ type, side: 'ge', decisionId: 'test', ...extra });
const pass = action('defPass');
const offer = (extra: Record<string, unknown> = {}) =>
  action('defFire', { decl: { target: 'yQ8', units: ['p'], sw: [], ...extra } });
const pick = (menu: readonly Action[], v: View) => choosePhase2V17G(17, menu, () => 0, v);
const option = offer();
const menu = Object.freeze([pass, option]);
const gate: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ6', 'yQ7', 'yQ8', 'yQ9', 'yQ10', 'yR9', 'yP9'],
  side: 'ge', phase: 'MPh', turn: 3, turns: 6, moving: ['r'], control: {},
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  exitHexes: ['yQ10'], exits: {}, expectation: () => 1.10,
  pieces: { p: piece('p', 'ge.467', { fire: 'final' }), r: piece('r', 'am.666') },
};

test('subtract one same-roll cost from the public quote, independently of scenario name', () => {
  // 14 ordinary fails, six ties, one natural 12: (14*1.5 + 6*0.25 + 3)/36, plus 0.4 threshold.
  expect(choosePhase2V16(16, menu, () => 0, gate)).toBe(option);
  for (const scenarioId of ['first', 'second']) {
    expect(pick(menu, { ...gate, scenarioId })).toBe(pass);
    expect(pick(menu, { ...gate, scenarioId, expectation: () => 1.11 })).toBe(option);
  }
  expect(pick(menu, { ...gate, expectation: () => 0.41,
    pieces: { ...gate.pieces, p: piece('p', 'ge.467', { fire: 'first' }) } })).toBe(option);
});

test('compare net rewards, not just gross; charge each marked participant only once', () => {
  const alt = offer({ units: ['q'] });
  const held: Piece = { id: 'tool', defId: 'ge.LMG', side: 'ge',
    loc: { kind: 'held', by: 'p' }, tags: { fire: 'final' } };
  const v: View = { ...gate, pieces: { ...gate.pieces, q: piece('q'), tool: held },
    expectation: a => a === alt ? 0.72 : 1.18 };
  expect(choosePhase2V16(16, [...menu, alt], () => 0, v)).toBe(option);
  expect(pick([...menu, alt], v)).toBe(alt);
  const two = offer({ units: ['p', 'q'], sw: ['tool'] });
  expect(pick([pass, two], v)).toBe(two);
  const only = offer({ units: [], sw: ['tool'] });
  expect(pick([pass, only], { ...v, expectation: () => 1.1 })).toBe(pass);
});

test('a director pays on a repeat, loses its bonus on a tied roll and cannot trigger alone', () => {
  const linked = offer({ directors: ['h'] });
  const opts = [pass, linked];
  const helper = (defId: string): View => ({ ...gate, pieces: { ...gate.pieces, h: piece('h', defId) },
    expectation: () => 1.25 });
  expect(pick(opts, helper('ge.L91'))).toBe(linked);
  expect(pick(opts, helper('ge.L80'))).toBe(pass);
  // On 8 the second helper ties and cannot improve the other participant's result.
  expect(pick(opts, { ...helper('ge.L81'), expectation: () => 1.45 })).toBe(pass);
  expect(pick(opts, { ...gate, expectation: () => 0.5, pieces: {
    ...gate.pieces, p: piece('p'), h: piece('h', 'ge.L80', { fire: 'final' }) } })).toBe(linked);
});

test('the last required counter costs more, unless replaced or its quota was met', () => {
  const area: View = { ...gate, exitHexes: [], expectation: () => 1.25, victory: [
    { kind: 'controlHexes', side: 'am', hexes: ['yQ9'], atLeast: 1 },
    { kind: 'noGoodOrderEnemyIn', side: 'am', hexes: ['yQ9'], unbroken: true, mmcOnly: true },
  ] };
  expect(pick(menu, { ...gate, expectation: area.expectation })).toBe(option);
  expect(pick(menu, area)).toBe(pass);
  expect(pick(menu, { ...area, pieces: { ...area.pieces, q: piece('q', 'ge.467', { pinned: true }) } })).toBe(option);
  const linked = offer({ directors: ['h'] });
  const race: View = { ...gate, expectation: () => 1.8, pieces: { ...gate.pieces, h: piece('h', 'ge.L80') },
    victory: [{ kind: 'exitForce', side: 'ge', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }] };
  expect(pick([pass, linked], race)).toBe(pass);
  expect(pick([pass, linked], { ...race, exits: { ge: { hs: 0, smc: 1 } } })).toBe(linked);
});

test('preserve the first 24 identities, compulsory choices and other phases', () => {
  const offers = Array.from({ length: 28 }, () => offer());
  const seen: Action[] = [];
  expect(pick([pass, ...offers], { ...gate, expectation: a => {
    seen.push(a);
    return a === offers[24] ? 4 : 0;
  } })).toBe(pass);
  expect(seen).toHaveLength(24);
  seen.forEach((a, i) => expect(a).toBe(offers[i]));
  expect(pick([option], gate)).toBe(option);
  const other = { ...gate, phase: 'AFPh' };
  expect(pick(menu, other)).toBe(choosePhase2V16(16, menu, () => 0, other));
  expect(() => choosePhase2V17G(16, menu, () => 0, gate)).toThrow();
});
