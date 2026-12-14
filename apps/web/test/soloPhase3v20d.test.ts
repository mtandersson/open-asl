import { expect, test, vi } from 'vitest';
import { newGame, SK_S7, SK_S8, SK_S19 } from '@asl/content';
import type { Action, Piece } from '@asl/engine';
import { controlState, redactState, statics, type ScenarioDef } from '@asl/rules';
import { chooseArm, parseArm } from '../../../scripts/solo-triple-arm';
import { adaptBuildingObjective } from '../src/ai/buildingAdapter';
import { comparePhase3V20 } from '../src/ai/phase3v20';
import { allocateExits, allocateSites, goalAllocation, strictlyImproves } from '../src/ai/phase3v20d';

const infantry = (id: string, defId: string, hex: string, tags: Piece['tags'] = {}): Piece =>
  ({ id, defId, side: defId.split('.')[0]!, loc: { kind: 'hex', hex }, tags });
const exited = (id: string, defId: string): Piece => ({
  ...infantry(id, defId, 'unused'), loc: { kind: 'offboard', edge: 'exited' },
});
// Synthetic single-decision snapshots. Never submit; no games, replays or RNG beyond the inherited chooser unit check.
function fixture(sc: ScenarioDef, lineup: readonly Piece[], turn = 2,
  hexMarkers: Parameters<ReturnType<typeof newGame>['engine']['env']>[0]['hexMarkers'] = {}) {
  const { engine, state } = newGame(sc, 'allocation-static', { los: 'pixel' });
  const view = redactState(engine, { ...state, turn, attacker: 'am', phase: 'APh', hexMarkers,
    pieces: Object.fromEntries(lineup.map(p => [p.id, p])),
    ext: { ...state.ext, 'sk1.control': { hexes: {}, buildings: {} } },
    decisions: [{ kind: 'phase', owner: 'am', id: 'fixture', deadlineClass: 'turn' }] }, 'am');
  const env = engine.env(view);
  const c = { scenarioId: sc.id, board: sc.boards[0]!.board, allHexes: [...statics(env).map.hexes()].map(h => h.id),
    turn, turns: sc.turns, phase: 'APh', met: false, side: 'am', control: controlState(env).hexes,
    victory: sc.victory, pieces: view.pieces, goals: [], moving: [], exitHexes: [],
    exits: { am: { hs: 0, smc: 0 }, ge: { hs: 0, smc: 0 } } };
  const raw = engine.legalActions(view, 'am', ['advance', 'endPhase']);
  const { context: v, options: menu } = adaptBuildingObjective(env, c, raw);
  const end = menu.find(a => a.type === 'endPhase')!;
  return { engine, view, env, v, menu, end, bid: (a: Action = end) => goalAllocation(engine, env, menu, v, a) };
}

test('global optimum reserves the versatile counter for the second site, no double credit', () => {
  expect(allocateSites([[1, 2], [1, Infinity]], 2)).toEqual({ covered: 2, cost: 3 });
  expect(allocateSites([[1, Infinity], [1, Infinity]], 2)).toEqual({ covered: 1, cost: 1 });
  expect(allocateSites([[2, 1], [1, 1], [2, 1]], 1)).toEqual({ covered: 1, cost: 1 });
  expect(allocateSites([[1, 2], [1, 2], [1, 2]], 4)).toEqual({ covered: 2, cost: 3 });
  expect(allocateSites([[Infinity], [Infinity]], 2)).toEqual({ covered: 0, cost: 0 });
  expect(allocateSites([[1]], 0)).toEqual({ covered: 0, cost: 0 });
  expect(() => allocateSites(Array(25).fill([1]), 1)).toThrow();
});
test('assignment agrees with complete enumeration on every tiny two-by-three model', () => {
  const values = [1, 2, Infinity];
  for (let encoding = 0; encoding < 3 ** 6; encoding++) {
    const m = [0, 1].map(i => [0, 1, 2].map(j => values[Math.floor(encoding / 3 ** (3 * i + j)) % 3]!));
    for (let quota = 1; quota <= 3; quota++) {
      let expected = { covered: 0, cost: 0 };
      for (let p = -1; p < 3; p++) for (let q = -1; q < 3; q++) {
        const covered = Number(p >= 0) + Number(q >= 0), cost = (m[0]![p] ?? 0) + (m[1]![q] ?? 0);
        if (p === q && p >= 0 || covered > quota || !Number.isFinite(cost)) continue;
        if (covered > expected.covered || covered === expected.covered && cost < expected.cost) expected = { covered, cost };
      }
      expect(allocateSites(m, quota)).toEqual(expected);
    }
  }
});
test('exit force requires both categories and a counter exits once; no cost/coverage trade across categories', () => {
  const infantryOnly = [{ hs: 2, smc: 0, cost: 1 }, { hs: 1, smc: 0, cost: 2 }];
  const baseline = allocateExits(infantryOnly, { hs: 4, smc: 1 });
  expect(baseline).toEqual({ hs: { covered: 3, cost: 3 }, smc: { covered: 0, cost: 0 } });
  const supported = allocateExits([...infantryOnly, { hs: 0, smc: 1, cost: 3 }], { hs: 4, smc: 1 });
  expect(supported.smc).toEqual({ covered: 1, cost: 3 });
  expect(strictlyImproves(supported, baseline)).toBe(true);
  expect(strictlyImproves({ ...supported, hs: { covered: 2, cost: 1 } }, baseline)).toBe(false);
  expect(strictlyImproves(supported, supported)).toBe(false);
  expect(allocateExits(infantryOnly, { hs: 1, smc: 0 }).hs).toEqual({ covered: 1, cost: 1 });
  expect(allocateExits([{ hs: 0, smc: 1, cost: 1 }], { hs: 3, smc: 2 })).toEqual({
    hs: { covered: 0, cost: 0 }, smc: { covered: 1, cost: 1 } });
});

const cells = (id: string): ScenarioDef => ({
  ...SK_S7, id, victory: [{ kind: 'controlHexes', side: 'am', atLeast: 2, hexes: ['zR1', 'zU2'] }],
});
const cellLine = [infantry('versatile', 'am.666', 'zS1'), infantry('other', 'am.666', 'zQ2')];
test('real Advance menu improves the global quota by sending the flexible unit toward the second location', () => {
  for (const id of ['static-cells', 'renamed-fixture']) {
    const f = fixture(cells(id), cellLine);
    const copy = structuredClone(f.view), guard = vi.spyOn(f.engine, 'submit');
    const chosen = f.bid()!;
    expect(chosen?.record).toMatchObject({ objective: 'hexes', need: { sites: 2 }, actors: 2, sites: 2,
      selected: { id: 'versatile', from: 'zS1', to: 'zT1', value: { territory: { covered: 2, cost: 4 } } },
      prior: { value: { territory: { covered: 2, cost: 5 } } } });
    expect(f.menu.includes(chosen.action)).toBe(true);
    expect(f.engine.validate(f.view, chosen.action)).toBeNull();
    expect(f.bid(chosen.action)).toBeUndefined(); // ties retain the exact A1 object
    expect(f.view).toEqual(copy);
    expect(guard).not.toHaveBeenCalled();
  }
});
test('whole-building objective uses a single footprint regardless of size, with real effective terrain', () => {
  const sc: ScenarioDef = { ...SK_S7, id: 'static-footprint', victory: [{
    kind: 'controlBuildings', side: 'am', atLeast: 2, buildings: ['z-B45'],
  }] };
  const f = fixture(sc, [infantry('a', 'am.666', 'zT1'), infantry('b', 'am.666', 'zV1')]);
  expect(f.v.buildings?.sites[0]?.hexes.length).toBeGreaterThan(1);
  expect(f.bid()?.record).toMatchObject({ objective: 'buildings', sites: 1, need: { sites: 2 },
    selected: { value: { territory: { covered: 1 } } } });
  const blocked = fixture(sc, [infantry('a', 'am.666', 'zT1'), infantry('b', 'am.666', 'zV1'),
    infantry('enemy', 'ge.548', 'zR2', { broken: true })]);
  expect(blocked.v.buildings?.sites[0]?.blocked).toBe(true);
  expect(blocked.bid()).toBeUndefined();
  const s19 = fixture(SK_S19, [infantry('a', 'am.747', 'yT4'), infantry('b', 'am.747', 'yV5')]);
  expect(s19.bid()?.record).toMatchObject({ objective: 'buildings', need: { sites: 6 } });
  expect(s19.menu.some(a => a.to === 'yY3')).toBe(false);
});
test('uses the real allowed exit edge and keeps the opponent surcharge and leader deficit distinct', () => {
  const f = fixture(SK_S8, [infantry('l', 'am.L81', 'yT9'), infantry('s', 'am.747', 'yR9'), exited('e', 'ge.548')]);
  const pick = f.bid()!;
  expect(pick?.record).toMatchObject({ objective: 'exitForce', sites: 1,
    need: { hs: 4, smc: 1, opponentHs: 2 }, selected: { id: 'l', value: { smc: { covered: 1 } } },
    stay: { hs: { covered: 2 }, smc: { covered: 0 } } });
  expect(pick.action.to).not.toBe('yQ10'); // this is a route estimate, not the exit
  expect(f.menu.includes(pick.action)).toBe(true);
  expect(f.engine.validate(f.view, pick.action)).toBeNull();
  const ready = fixture(SK_S8, [infantry('l', 'am.L81', 'yQ10'), infantry('s', 'am.747', 'yR9')]);
  const immediate = ready.menu.find(a => a.type === 'advance' && Array.isArray(a.units) &&
    a.units.includes('l') && typeof a.to === 'string' && !statics(ready.env).map.hex(a.to));
  expect(immediate).toBeDefined();
  expect(ready.bid(immediate)).toBeUndefined();
  const closed = fixture({ ...SK_S8, id: 'closed', exits: [{ side: 'am', hexes: ['yQ10'], fromTurn: 6 }] },
    [infantry('l', 'am.L81', 'yT9'), infantry('s', 'am.747', 'yR9')]);
  expect(closed.bid()).toBeUndefined();
  const interior = fixture({ ...SK_S8, id: 'interior', exits: [{ side: 'am', hexes: ['yR8'] }] },
    [infantry('l', 'am.L81', 'yT9'), infantry('s', 'am.747', 'yR9')]);
  expect(interior.bid()).toBeUndefined();
});
test('preserves A1 on scoring, offboard entry, setup/non-Advance, stacks and the final turn', () => {
  const f = fixture(cells('preserve'), cellLine);
  const capture = f.menu.find(a => a.type === 'advance' && a.to === 'zR1')!;
  expect(capture).toBeDefined();
  expect(f.bid(capture)).toBeUndefined();
  expect(fixture(cells('last'), cellLine, SK_S7.turns).bid()).toBeUndefined();
  const loaded = fixture(cells('escorted'), [...cellLine, infantry('escorting', 'am.L81', 'zS1')]);
  const stack = loaded.menu.find(a => a.type === 'advance' && Array.isArray(a.units) && a.units.includes('escorting') && a.units.includes('versatile'))!;
  expect(stack).toBeDefined();
  expect(loaded.bid(stack)).toBeUndefined();
  expect(loaded.bid()).toBeUndefined();
  expect(goalAllocation(f.engine, f.engine.env({ ...f.view, phase: 'MPh' }), f.menu, f.v, f.end)).toBeUndefined();
  const syntheticEntry = { ...infantry('reinf', 'am.666', 'zS1'), loc: { kind: 'offboard' as const, edge: 'N' } };
  const entry = fixture(cells('entry'), [...cellLine, syntheticEntry]);
  const menu = [...entry.menu, { type: 'advance', side: 'am', decisionId: 'fixture', units: ['reinf'], to: 'zT1' }];
  expect(goalAllocation(entry.engine, entry.env, menu, entry.v, entry.end)).toBeUndefined();
});
test('the explicit diagnostic arm calls A1 once with its own original random stream', () => {
  const f = fixture(cells('arm'), cellLine);
  const direct = vi.fn(() => 0.1);
  const prior = comparePhase3V20(20, f.menu, direct, f.v);
  const draw = vi.fn(() => 0.1);
  const selected = chooseArm(parseArm('L20D'), 20, f.menu, draw, f.v, f.engine, f.env);
  expect(draw).toHaveBeenCalledTimes(direct.mock.calls.length);
  expect(selected.incumbent).toBe(prior.incumbent);
  expect(selected.rendezvous ?? selected.reserve).toBeUndefined();
  expect(f.menu.includes(selected.action)).toBe(true);
  expect(() => parseArm(undefined)).toThrow();
});
