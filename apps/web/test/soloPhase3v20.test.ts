import { expect, test, vi } from 'vitest';
import { newGame, SK_S8 } from '@asl/content';
import { reactionTargets, tripleTempo } from '../src/ai/phase3View';
import type { Action, Piece } from '@asl/engine';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase3V20, comparePhase3V20 } from '../src/ai/phase3v20';

type View = Parameters<typeof choosePhase3V20>[3];
const piece = (id: string, defId: string, hex: string, tags: Piece['tags'] = {}): Piece =>
  ({ id, defId, side: defId.split('.')[0]!, loc: { kind: 'hex', hex }, tags });
const action = (side: string, type: string, target?: string): Action => Object.freeze({
  side, type, decisionId: 'test', ...(target ? { decl: { target, units: ['p'], sw: [] } } : {}),
});
const pick = (menu: readonly Action[], v: View) => choosePhase3V20(20, menu, () => 0, v);
const distant = action('am', 'fire', 'yQ3'), near = action('am', 'fire', 'yQ9');
const menu = Object.freeze([action('am', 'endPhase'), distant, near]);
const territory: View = {
  scenarioId: 'X', board: 'y', allHexes: Array.from({ length: 10 }, (_, i) => 'yQ' + (i + 1)),
  side: 'am', phase: 'AFPh', turn: 3, turns: 6, moving: [], control: {},
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ9'], atLeast: 1 }],
  exitHexes: [], exits: {}, expectation: a => a === near ? 0.9 : 1,
  pieces: { p: piece('p', 'am.666', 'yQ8'), r: piece('r', 'ge.467', 'yQ9'),
    q: piece('q', 'ge.467', 'yQ3') },
};
const race: View = {
  ...territory, side: 'ge', exitHexes: ['yQ10'], exits: { am: { hs: 4, smc: 0 } },
  victory: [{ kind: 'exitForce', side: 'am', hsEquivalents: 2, smc: 1, perEnemyHsExit: 1 }],
  pieces: { p: piece('p', 'ge.467', 'yQ8'), h: piece('h', 'am.L80', 'yQ9'),
    q: piece('q', 'am.666', 'yQ3') },
};

test('first side: a marginal contested point matters; changing the goal, not its name, changes the pick', () => {
  expect(choosePhase2V16(16, menu, () => 0, territory)).toBe(distant);
  for (const scenarioId of ['A', 'B']) {
    const v = { ...territory, scenarioId };
    expect(pick(menu, v)).toBe(near);
    expect(pick(menu, { ...v, victory: [
      { kind: 'controlHexes', side: 'am', hexes: ['yQ3'], atLeast: 1 },
    ] })).toBe(distant);
  }
  // An interchangeable replacement diminishes the contribution of either.
  expect(pick(menu, { ...territory, pieces: {
    ...territory.pieces, spare: piece('spare', 'ge.467', 'yQ9'),
  } })).toBe(distant);
});

test('one site per building, irrespective of representative point or repeated cells', () => {
  const v: View = { ...territory, victory: [
    { kind: 'controlHexes', side: 'am', hexes: ['yQ10'], atLeast: 1 },
  ] };
  expect(pick(menu, v)).toBe(distant);
  for (const hexes of [['yQ9', 'yQ10'], ['yQ10', 'yQ9', 'yQ9']])
    expect(pick(menu, { ...v, buildings: {
      side: 'am', sites: [{ id: 'one', owner: 'ge', hexes }], quota: 1, exitedMmc: 0, perEnemyExit: 1,
    } })).toBe(near);
});

test('second side: the last outstanding class has value until its real quota is filled', () => {
  const high = action('ge', 'fire', 'yQ3'), low = action('ge', 'fire', 'yQ9');
  const offers = [action('ge', 'endPhase'), high, low];
  const v = { ...race, expectation: (a: Action) => a === low ? 0.45 : 0.9 };
  expect(choosePhase2V16(16, offers, () => 0, v)).toBe(high);
  expect(pick(offers, v)).toBe(low);
  expect(pick(offers, { ...v, exits: { am: { hs: 4, smc: 1 } } })).toBe(high);
});

const pass = action('ge', 'defPass'), response = action('ge', 'defFire', 'yQ9');
const reaction = [pass, response];
const moving = { ...race, phase: 'MPh', moving: ['h'], expectation: () => 0.16 };
test('a moving scarce piece counts, a stationary spectator cannot dilute it', () => {
  const v = { ...moving, pieces: { ...moving.pieces, q: piece('q', 'am.666', 'yQ9') } };
  expect(comparePhase3V20(20, reaction, () => 0, v)).toEqual({ incumbent: pass, action: response, priced: true });
  expect(pick(reaction, { ...v, moving: ['q'] })).toBe(pass);
  expect(pick(reaction, { ...v, moving: [] })).toBe(pass);
});

test('a repeat check can reverse the chosen response, never a compulsory choice', () => {
  const v = { ...moving, expectation: () => 0.8, exits: { am: { hs: 4, smc: 1 } } };
  expect(pick(reaction, v)).toBe(response);
  const repeat = { ...v, pieces: { ...v.pieces, p: piece('p', 'ge.467', 'yQ8', { fire: 'final' }) } };
  expect(choosePhase2V16(16, reaction, () => 0, repeat)).toBe(response);
  expect(pick(reaction, repeat)).toBe(pass);
  expect(pick([response], repeat)).toBe(response);
});

test('one L16 choice, original offer window and draw count, unaffected unrelated menus', () => {
  const options = Array.from({ length: 30 }, () => action('ge', 'defFire', 'yQ9'));
  const seen: Action[] = [];
  let draws = 0;
  const result = comparePhase3V20(20, [pass, ...options], () => { draws++; return 0; },
    { ...moving, expectation: a => { seen.push(a); return a === options[24] ? 10 : 0.01; } });
  expect(result.action).toBe(pass);
  expect(draws).toBe(1);
  expect(seen).toHaveLength(24);
  seen.forEach((a, i) => expect(a).toBe(options[i]));
  const forced = action('ge', 'endPhase');
  expect(comparePhase3V20(20, [forced], () => 0, race)).toEqual({
    incumbent: forced, action: forced, priced: false,
  });
  expect(() => comparePhase3V20(19, menu, () => 0, territory)).toThrow();
});

test('use the same redacted partial and fully halted sets as the quoted response', () => {
  const { engine, state } = newGame(SK_S8, 'stopped-fixture');
  const pieces = {
    ...moving.pieces,
    h: piece('h', 'am.L80', 'yQ9', { pinned: true }),
    q: piece('q', 'am.666', 'yQ9'),
  };
  for (const units of [[], ['q']]) {
    const current = { ...state, pieces, ext: {
      ...state.ext, 'sk1.move': { units, stopped: ['h', 'gone'], hex: 'yQ9' },
    } };
    const targets = reactionTargets(engine.env(current));
    expect(targets).toEqual([...units, 'h']);
    const v = { ...moving, pieces, moving: units, expectation: () => 0.3 };
    expect(pick(reaction, v)).toBe(pass);
    expect(pick(reaction, { ...v, reactionTargets: targets })).toBe(response);
    expect(v.moving).toEqual(units);
  }
  expect(reactionTargets(engine.env(state))).toEqual([]);
});

test('a building objective never inherits a legacy seat or turn checkbox', () => {
  const { engine, state } = newGame(SK_S8, 'tempo-fixture');
  const move = action('am', 'move.start');
  const validation = vi.spyOn(engine, 'validate').mockReturnValue(null);
  for (const turn of [1, 6]) {
    expect(tripleTempo(16, engine, { ...state, turn }, 'am', move, true)).toBe(move);
    expect(tripleTempo(20, engine, { ...state, turn }, 'am', move, true)).toBe(move);
    expect(tripleTempo(16, engine, { ...state, turn }, 'am', move, false)).toEqual({ ...move, doubleTime: true });
  }
  expect(validation).toHaveBeenCalledTimes(2);
  validation.mockRestore();
});
