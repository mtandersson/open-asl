import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V15 } from '../src/ai/phase2v15';
import { choosePhase2V16 } from '../src/ai/phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];
const piece = (id: string, hex: string, defId = 'am.666', broken = true): Piece =>
  ({ id, side: defId.split('.')[0]!, defId, loc: { kind: 'hex', hex }, tags: { broken } });
const leader = (id: string, hex: string) => piece(id, hex, 'am.L81', false);
const action = (type: string, extra: Record<string, unknown> = {}): Action =>
  Object.freeze({ type, side: 'am', decisionId: 'test', ...extra });
const pick = (menu: readonly Action[], v: View) => choosePhase2V16(16, menu, () => 0, v);
const end = action('endPhase');
const wait = action('move.end');
const base: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ6', 'yQ7', 'yQ8', 'yQ9', 'yQ10'],
  side: 'am', phase: 'RtPh', turn: 3, turns: 6, moving: [], control: {},
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ9'], atLeast: 1 }],
  exitHexes: [], exits: {}, pieces: { p: piece('p', 'yQ7'), l: leader('l', 'yQ8') },
};

test('a legal recovery partner can outweigh a shelter; a broken partner cannot', () => {
  const shelter = action('rout.step', { unit: 'p', to: 'yQ6' });
  const aid = action('rout.step', { unit: 'p', to: 'yQ8' });
  const menu = Object.freeze([end, shelter, aid]);
  expect(choosePhase2V15(15, menu, () => 0, base)).toBe(end);
  for (const scenarioId of ['first', 'second']) expect(pick(menu, { ...base, scenarioId })).toBe(aid);
  expect(pick(menu, { ...base, pieces: { ...base.pieces, l: piece('l', 'yQ8', 'am.L81') } })).toBe(shelter);
  expect(pick(menu, { ...base, pieces: { ...base.pieces, b: piece('b', 'yQ8', 'ge.467') } })).toBe(shelter);
});

test('finish in a useful cell unless the menu actually requires a step', () => {
  const stop = action('rout.stop', { unit: 'p' });
  const step = action('rout.step', { unit: 'p', to: 'yQ7' });
  const short = action('rout.step', { unit: 'p', to: 'yQ7', lowCrawl: true });
  const v = { ...base, pieces: { p: piece('p', 'yQ6') } };
  expect(pick([step, stop], v)).toBe(stop);
  expect(pick([step, short], v)).toBe(short);
  expect(pick([step], v)).toBe(step);
});

test('a lone leader helps a waiting piece but not one already paired or mixed', () => {
  const join = action('advance', { units: ['l'], to: 'yQ7' });
  const go = action('advance', { units: ['l'], to: 'yQ9' });
  const v = { ...base, phase: 'APh' };
  const menu = [end, go, join];
  expect(choosePhase2V15(15, menu, () => 0, v)).toBe(go);
  expect(pick(menu, v)).toBe(join);
  expect(pick(menu, { ...v, turn: 6 })).toBe(go);
  expect(pick(menu, { ...v, pieces: { ...v.pieces, other: leader('other', 'yQ7') } })).toBe(go);
  expect(pick(menu, { ...v, pieces: { ...v.pieces, other: piece('other', 'yQ7', 'ge.467') } })).toBe(go);
});

test('preserve the only partner, except when an exit category is still needed', () => {
  const step = action('move.step', { to: 'yQ9' });
  const menu = [wait, step];
  const v: View = { ...base, phase: 'MPh', moving: ['l'], current: 'yQ8',
    pieces: { p: piece('p', 'yQ8'), l: leader('l', 'yQ8') },
    victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
    exitHexes: ['yQ9'], exits: { am: { hs: 0, smc: 1 } } };
  expect(pick(menu, v)).toBe(wait);
  expect(pick(menu, { ...v, exits: {} })).toBe(step);
  expect(pick(menu, { ...v, pieces: { ...v.pieces, extra: leader('extra', 'yQ8') } })).toBe(step);
  expect(pick([step], v)).toBe(step);
});

test('use the optional DM removal before passing without displacing recovery attempts', () => {
  const remove = action('rally.dmRemove', { unit: 'p' });
  const recover = action('rally.selfRally', { unit: 'p' });
  const v = { ...base, phase: 'RPh' };
  expect(pick([end, remove, recover], v)).toBe(recover);
  expect(pick([end, remove], v)).toBe(remove);
  expect(pick([end], v)).toBe(end);
  expect(() => choosePhase2V16(17, [end], () => 0, v)).toThrow();
});
