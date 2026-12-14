import { expect, test } from 'vitest';
import { newGame, SK_S7, SK_S8, SK_S19 } from '@asl/content';
import { achieved, controlState, redactState, statics } from '@asl/rules';
import type { Action, Piece } from '@asl/engine';
import { adaptBuildingObjective } from '../src/ai/buildingAdapter';
import { comparePhase3V20 } from '../src/ai/phase3v20';
import { comparePhase3V20B, holdMargin, publicReserve, type Reserve } from '../src/ai/phase3v20b';

type View = Parameters<typeof comparePhase3V20B>[3];
type Rival = Reserve['rivals'][number];
const rival = (near: string[], gates: string[] = []): Rival => ({ near: new Set(near), gates });
const objective = {
  side: 'am', quota: 1, perEnemyExit: 1, exitedMmc: 0,
  sites: [
    { id: 'large', owner: 'am', hexes: ['yQ5', 'yQ6'], blocked: false },
    { id: 'extra', owner: 'ge', hexes: ['yQ8'], blocked: false },
  ],
  original: [{ kind: 'controlBuildings' as const, side: 'am', atLeast: 1, perEnemyExit: 1,
    buildings: ['large', 'extra'] }],
};
const r: Reserve = {
  objective, nextTurn: 7, finalTurn: true,
  allies: [{ id: 'a', cell: 'yQ7', canClaim: true }],
  rivals: [rival(['yQ5', 'yQ4'], ['yQ4'])],
  open: new Map([['yQ7', ['yQ6', 'yQ8']]]),
};
const v: View = {
  scenarioId: 'original', board: 'y', allHexes: ['yQ4', 'yQ5', 'yQ6', 'yQ7', 'yQ8'],
  turn: 7, turns: 7, side: 'am', phase: 'APh', met: true,
  control: { yQ5: 'am', yQ8: 'ge' }, goals: ['yQ5', 'yQ8'],
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ5', 'yQ8'], atLeast: 1 }],
  buildings: objective, moving: [], exits: {}, exitHexes: [],
  pieces: { a: { id: 'a', side: 'am', loc: { kind: 'hex', hex: 'yQ7' }, defId: 'am.747', tags: {} } },
};
const offer = (type: string, extra = {}): Action =>
  Object.freeze({ type, side: 'am', decisionId: 'fixture', ...extra });
const pass = offer('endPhase'), end = offer('move.end');
const step = offer('move.step', { to: 'yQ8' }), start = offer('move.start', { units: ['a'] });
const advance = offer('advance', { to: 'yQ8', units: ['a'] });
const guard = offer('advance', { to: 'yQ6', units: ['a'] });
const noDraw = () => { throw Error('Unexpected random draw'); };

test('one visible scorer is never charged both as an exit and as a site loss', () => {
  expect(holdMargin(r)).toEqual({ held: 1, exits: 1, exposed: 0, margin: -1 });
  const gates = ['yQ4', 'yQ5'];
  const pair = { ...r, rivals: [rival(gates, gates), rival(gates, gates)] };
  expect(holdMargin({ ...pair, objective: { ...objective, perEnemyExit: 2 } }))
    .toEqual({ held: 1, exits: 2, exposed: 0, margin: -4 });
  expect(holdMargin({ ...r, rivals: [rival(gates, ['yQ4'])] }, { ids: ['a'], to: 'yQ4' }))
    .toEqual({ held: 1, exits: 0, exposed: 1, margin: -1 });
});
test('count whole footprints and distinct claimants, allowing reassignment', () => {
  const claimed = { ...objective, sites: objective.sites.map(s => ({ ...s, owner: 'am' })) };
  const b = { ...r, objective: claimed };
  expect(holdMargin({ ...b, rivals: [rival(['yQ5']), rival(['yQ6'])] }).exposed).toBe(1);
  const two = [rival(['yQ6', 'yQ8']), rival(['yQ5'])];
  expect(holdMargin({ ...b, rivals: two })).toEqual({ held: 2, exits: 0, exposed: 2, margin: -1 });
  expect(holdMargin({ ...b, rivals: [...two].reverse() }).exposed).toBe(2);
  const holder = { id: 'b', cell: 'yQ6', canClaim: false };
  const protectedSite = { ...b, rivals: two, allies: [holder, ...b.allies] };
  expect(holdMargin(protectedSite).exposed).toBe(1);
  expect(holdMargin(protectedSite, { ids: ['b'], to: 'yQ7' }).exposed).toBe(2);
});
test('offered advance creates a surplus only with an eligible claimant and clear footprint', () => {
  for (const scenarioId of ['original', 'rename']) {
    const menu = [pass, guard, advance];
    const trial = comparePhase3V20B(20, menu, noDraw, { ...v, scenarioId }, r);
    expect(trial.incumbent).toBe(pass);
    expect(trial.action).toBe(advance);
    expect(trial.reserve).toMatchObject({ actualMet: true, finalTurn: true, changed: true,
      before: { margin: -1 }, prior: { margin: -1 }, selected: { margin: 0 } });
  }
  for (const b of [
    { ...r, allies: r.allies.map(x => ({ ...x, canClaim: false })) },
    { ...r, objective: { ...objective, sites: objective.sites.map(s => ({ ...s, blocked: true })) } },
    { ...r, rivals: [] },
  ]) expect(comparePhase3V20B(20, [pass, advance], noDraw, v, b).action).toBe(pass);
});
test('an offered guard can save a whole site, but a tie leaves the exact original object', () => {
  const threat = { ...r, rivals: [rival(['yQ5'])] };
  expect(comparePhase3V20B(20, [pass, guard], noDraw, v, threat).action).toBe(guard);
  expect(comparePhase3V20B(20, [pass, guard], noDraw, v, r).action).toBe(pass);
});
test('a promising declaration is not a step; choose only from the actual follow-up menu', () => {
  const moving = { ...v, phase: 'MPh' };
  const active = { ...moving, moving: ['a'] };
  expect(comparePhase3V20B(20, [pass, start], noDraw, moving, r).action).toBe(start);
  expect(comparePhase3V20B(20, [end, step], noDraw, active, r).action).toBe(step);
  const other = offer('move.step', { to: 'yQ6' });
  expect(comparePhase3V20B(20, [end, other], noDraw, active, r).action).toBe(end);
  const split = offer('move.step', { to: 'yQ8', units: ['leader'] });
  const board = { ...r, allies: [...r.allies, { id: 'leader', cell: 'yQ7', canClaim: false }] };
  expect(comparePhase3V20B(20, [end, split], noDraw, { ...active, moving: ['a', 'leader'] }, board).action).toBe(end);
});
test('no reserve projection: one unmodified A1 choice and unchanged random stream', () => {
  const menu = [pass, guard, advance];
  const view = { ...v, met: false, turn: 1 };
  let a = 0, b = 0;
  const first = comparePhase3V20(20, menu, () => { a++; return 0.1; }, view);
  const next = comparePhase3V20B(20, menu, () => { b++; return 0.1; }, view);
  expect(next).toEqual(first);
  expect(next.action).toBe(first.action);
  expect(b).toBe(a);
});

// Static redacted snapshots only; no action is submitted to the engine.
function fixture(sc = SK_S19, turn = sc.turns, held = 6, exited = false) {
  const { engine, state } = newGame(sc, 'reserve-fixture');
  const g = sc.victory[0]!;
  const pieces = structuredClone(state.pieces);
  const locate = (def: string, loc: Piece['loc']) => {
    Object.values(pieces).find(p => p.defId === def)!.loc = loc;
  };
  if (g.kind === 'controlBuildings') {
    locate('ge.548', { kind: 'hex', hex: 'yL5' });
    locate('ge.L80', { kind: 'hex', hex: 'yL5' });
    if (exited) locate('ge.238h', { kind: 'offboard', edge: 'exited' });
  }
  const buildings = g.kind === 'controlBuildings'
    ? Object.fromEntries(g.buildings.map((id, i) => [id, i < held ? 'am' : 'ge'])) : {};
  const view = redactState(engine, { ...state, turn, attacker: 'am', phase: 'APh', pieces,
    ext: { ...state.ext, 'sk1.control': { hexes: {}, buildings } } }, 'am');
  const env = engine.env(view);
  const menu = [pass, advance];
  const context = { ...v, scenarioId: sc.id, victory: sc.victory, control: controlState(env).hexes,
    turn, turns: sc.turns, met: turn === sc.turns && achieved(env, g), pieces: view.pieces,
    allHexes: [...statics(env).map.hexes()].map(h => h.id) };
  const adapted = adaptBuildingObjective(env, context, menu);
  return publicReserve(env, adapted.context, adapted.options);
}
test('real objective only: exited counters affect quota once, not again as on-board liabilities', () => {
  expect(fixture(SK_S7)).toBeUndefined();
  expect(fixture(SK_S8)).toBeUndefined();
  expect(fixture(SK_S19, 6, 5)).toBeUndefined();
  expect(fixture(SK_S19, 6, 6, true)).toBeUndefined();
  const actual = fixture(SK_S19, 6, 7, true)!;
  expect(actual.objective.quota).toBe(7);
  expect(holdMargin(actual)).toMatchObject({ held: 7, exits: 1, exposed: 0, margin: -1 });
  expect(fixture({ ...SK_S19, id: 'alias' }, 6, 7, true)).toEqual(actual);
});
test('the calendar governs the next opportunity, not a fixed turn number', () => {
  const sc = { ...SK_S19, turns: 9, exits: SK_S19.exits!.map(e => ({ ...e, fromTurn: 8 })) };
  expect(holdMargin(fixture(sc, 7)!).exits).toBe(0);
  expect(holdMargin(fixture(sc, 8)!).exits).toBe(1);
  expect(fixture({ ...sc, halfFinalTurn: true })).toBeUndefined();
  expect(fixture({ ...sc, firstSide: 'ge' })).toBeUndefined();
  const next = fixture({ ...sc, firstSide: 'ge' }, 7)!;
  expect(next.nextTurn).toBe(8);
  expect(holdMargin(next).exits).toBe(1);
});
