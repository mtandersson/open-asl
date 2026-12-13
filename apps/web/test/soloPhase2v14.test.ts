import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V13 } from '../src/ai/phase2v13';
import { choosePhase2V14 } from '../src/ai/phase2v14';

type View = Parameters<typeof choosePhase2V14>[3];
const piece = (id: string, hex: string, side = 'am', defId = 'am.666',
  tags: Piece['tags'] = {}): Piece => ({ id, side, defId, loc: { kind: 'hex', hex }, tags });
const action = (type: string, extra: Record<string, unknown> = {}, side = 'am'): Action =>
  Object.freeze({ type, side, decisionId: 'test', ...extra });
const pick = (menu: readonly Action[], v: View) => choosePhase2V14(14, menu, () => 0, v);
const claim: View = {
  scenarioId: 'any', board: 'y', allHexes: ['yQ7', 'yQ8', 'yQ9', 'yQ10', 'yR10'],
  side: 'am', phase: 'MPh', turn: 5, turns: 6, moving: ['p'], current: 'yQ9', control: {},
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ7', 'yQ8', 'yQ10'], atLeast: 3 }],
  exitHexes: [], exits: {}, pieces: { p: piece('p', 'yQ9'), q: piece('q', 'yR10') },
};
const end = action('move.end');
const a = action('move.step', { to: 'yQ10' });
const b = action('move.step', { to: 'yQ8' });
const steps = Object.freeze([end, a, b]);

test('one claim opens a follow-up and leaves a distinct point for the second counter', () => {
  expect(choosePhase2V13(13, steps, () => 0, claim)).toBe(a);
  for (const scenarioId of ['first', 'second']) expect(pick(steps, { ...claim, scenarioId })).toBe(b);
  expect(pick(steps, { ...claim, turn: 2 })).toBe(a);
  expect(pick(steps, { ...claim, control: { yQ7: 'am' } })).toBe(a);
});

test('blocked future cells and multiple tokens sharing one option do not create extra points', () => {
  const block = piece('block', 'yQ7', 'ge', 'ge.467', { broken: true });
  const blocked = { ...claim, pieces: { ...claim.pieces, block } };
  expect(pick(steps, blocked)).toBe(a);
  // A second token next to both Q7 and Q8 can take only one. In particular
  // both tokens adjacent to Q7 after moving to Q8 cannot both score it.
  const overlap = { ...claim, pieces: { p: piece('p', 'yQ9'), q: piece('q', 'yR7') } };
  expect(pick(steps, overlap)).toBe(choosePhase2V13(13, steps, () => 0, overlap));
});

const response = action('defFire', { decl: { units: ['q'], sw: [], target: 'yQ9' } }, 'ge');
const pass = action('defPass', {}, 'ge');
const defend = [pass, response];
const gate: View = { ...claim, side: 'ge', moving: ['l'], exitHexes: ['yQ10'],
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  pieces: { l: piece('l', 'yQ9', 'am', 'am.L80'), p: piece('p', 'yQ9'), q: piece('q', 'yQ10', 'ge', 'ge.467') },
  expectation: () => 0.22 };

test('missing category raises opportunity value only for the public active stack', () => {
  expect(choosePhase2V13(13, defend, () => 0, gate)).toBe(pass);
  expect(pick(defend, gate)).toBe(response);
  expect(pick(defend, { ...gate, moving: ['p'] })).toBe(pass);
  expect(pick(defend, { ...gate, exits: { am: { hs: 0, smc: 1 } } })).toBe(pass);
  expect(pick(defend, { ...gate, exitHexes: ['yQ1'] })).toBe(pass);
});

test('later deadlines and fewer available substitutes increase priority', () => {
  const ctx = { ...gate, expectation: () => 0.13 };
  expect(pick(defend, ctx)).toBe(response);
  expect(pick(defend, { ...ctx, turn: 1 })).toBe(pass);
  expect(pick(defend, { ...ctx, pieces: {
    ...ctx.pieces, second: piece('second', 'yQ8', 'am', 'am.L80'),
  } })).toBe(pass);
});

test('preserve mandatory actions and reject unknown versions', () => {
  expect(pick([end], claim)).toBe(end);
  expect(() => choosePhase2V14(15, [end], () => 0, claim)).toThrow();
});
