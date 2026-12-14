import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V14B } from '../src/ai/phase2v14b';
import { choosePhase2V15 } from '../src/ai/phase2v15';

type View = Parameters<typeof choosePhase2V15>[3];
const piece = (id: string, hex: string, side = 'am', broken = false): Piece =>
  ({ id, side, defId: side === 'am' ? 'am.666' : 'ge.467', loc: { kind: 'hex', hex }, tags: { broken } });
const action = (type: string, extra: Record<string, unknown> = {}): Action =>
  Object.freeze({ type, side: 'am', decisionId: 'test', ...extra });
const offer = (target: string, units = ['p'], sw: string[] = []) => action('fire', { decl: { units, target, sw } });
const pick = (menu: readonly Action[], v: View) => choosePhase2V15(15, menu, () => 0, v);
const end = action('endPhase');
const behind = offer('yQ10');
const territory: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ6', 'yQ7', 'yQ8', 'yQ9', 'yQ10'],
  side: 'am', phase: 'PFPh', turn: 3, turns: 6, moving: [], control: {},
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ9', 'yQ10'], atLeast: 2 }],
  exitHexes: [], exits: {}, expectation: () => 0.6,
  pieces: { p: piece('p', 'yQ7'), q: piece('q', 'yQ8'), r: piece('r', 'yQ10', 'ge') },
};

test('a roll on a blocked goal is worth more than a generic pass, regardless of board label', () => {
  const menu = Object.freeze([end, behind]);
  expect(choosePhase2V14B(14, menu, () => 0, territory)).toBe(end);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...territory, scenarioId })).toBe(behind);
  expect(pick(menu, { ...territory, turn: 6 })).toBe(end);
  expect(pick(menu, { ...territory, victory: [
    { kind: 'controlHexes', side: 'am', hexes: ['yQ6', 'yQ7'], atLeast: 1 },
  ] })).toBe(end);
  expect(pick(menu, { ...territory, pieces: {
    ...territory.pieces, r: piece('r', 'yQ10', 'ge', true),
  } })).toBe(end);
});

test('preserve the adjacent collector instead of simply maximizing a raw estimate', () => {
  const near = offer('yQ10', ['q']);
  const both = offer('yQ10', ['p', 'q']);
  const ctx = { ...territory, expectation: (a: Action) => a === near ? 0.7 : a === both ? 1.1 : 0.6 };
  expect(pick([end, near, both, behind], ctx)).toBe(behind);
  expect(pick([end, near, both], ctx)).toBe(end);
  expect(pick([end, near], { ...ctx, control: { yQ9: 'am' } })).toBe(near);
});

test('the same pricing works for a gate and counts each holder only once', () => {
  const sw: Piece = { id: 's', side: 'am', defId: 'am.MMG', loc: { kind: 'held', by: 'p' }, tags: {} };
  const ctx: View = { ...territory, exitHexes: ['yQ10'], pieces: { ...territory.pieces, s: sw },
    victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }] };
  const duplicate = offer('yQ10', ['p'], ['s']);
  const shared = offer('yQ10', ['q'], ['s']);
  expect(pick([end, duplicate], ctx)).toBe(duplicate);
  expect(pick([end, shared], ctx)).toBe(end);
});

test('do not count friendly impacts as gains in ordinary rolls, even for broken friendly pieces', () => {
  const safe = offer('yQ9');
  const ctx: View = { ...territory, phase: 'AFPh', expectation: a => a === behind ? 4 : 0.5,
    pieces: { ...territory.pieces, mixed: piece('mixed', 'yQ10', 'am', true), t: piece('t', 'yQ9', 'ge') } };
  expect(choosePhase2V14B(14, [end, behind, safe], () => 0, ctx)).toBe(behind);
  expect(pick([end, behind, safe], ctx)).toBe(safe);
  expect(pick([end, behind], ctx)).toBe(end);
  expect(pick([behind], ctx)).toBe(behind);
  const response = action('defFire', { decl: behind.decl });
  expect(pick([action('defPass'), response], { ...ctx, phase: 'MPh', moving: ['r'] })).toBe(response);
  expect(() => choosePhase2V15(16, [end], () => 0, ctx)).toThrow();
});

test('a filtered mixed location does not expand the original first 24, including fallback', () => {
  const mixed = offer('yQ8');
  const rolls = Array.from({ length: 28 }, () => offer('yQ10'));
  const visited = new Set<Action>();
  expect(pick([end, mixed, ...rolls], { ...territory, expectation: a => {
    expect(visited.has(a)).toBe(false);
    visited.add(a);
    return 0.1;
  } })).toBe(end);
  expect([...visited]).toEqual(rolls.slice(0, 23));
});
