import { expect, test, vi } from 'vitest';
import { newGame, SK_S8, SK_S19 } from '@asl/content';
import { controlState, redactState, statics } from '@asl/rules';
import type { Action, Piece } from '@asl/engine';
import { adaptBuildingObjective } from '../src/ai/buildingAdapter';
import { comparePhase3V20 } from '../src/ai/phase3v20';
import { comparePhase3V20B, publicReserve } from '../src/ai/phase3v20b';
import { rendezvous, spareCapacity } from '../src/ai/phase3v20c';
import { chooseArm, parseArm } from '../../../scripts/solo-triple-arm';

// Static snapshots, real validation; never submit an action or simulate a turn.
const piece = (id: string, defId: string, hex: string, tags: Piece['tags'] = {}): Piece =>
  ({ id, defId, side: defId.split('.')[0]!, loc: { kind: 'hex', hex }, tags });
function fixture({ sc = SK_S19, turn = 2, from = 'yX2', target = 'yX4', allowance = 6, tags = {},
  extra = [], ms = {}, markers = {}, held = 0 }: {
  sc?: typeof SK_S19; turn?: number; from?: string; target?: string; allowance?: number;
  tags?: Piece['tags']; extra?: Piece[]; ms?: Record<string, unknown>; held?: number;
  markers?: Record<string, Record<string, number | boolean>>;
} = {}) {
  const { engine, state } = newGame(sc, 'rendezvous-fixture');
  const g = sc.victory[0]!;
  const pieces = Object.fromEntries([piece('l', 'am.L81', from, tags),
    piece('b', 'am.747', target, { broken: true }), ...extra].map(p => [p.id, p]));
  const buildings = g.kind === 'controlBuildings'
    ? Object.fromEntries(g.buildings.map((id, i) => [id, i < held ? 'am' : 'ge'])) : {};
  const view = redactState(engine, { ...state, turn, attacker: 'am', phase: 'MPh', pieces,
    decisions: [{ kind: 'phase', owner: 'am', id: 'fixture', deadlineClass: 'turn' }],
    hexMarkers: markers,
    ext: { ...state.ext, 'sk1.control': { hexes: {}, buildings },
      'sk1.move': { units: ['l'], started: ['l'], allowance: { l: allowance }, spent: { l: 0 },
        hex: from, off: null, from: null, assault: false, doubleTime: false, hexesEntered: 0,
        roadOnly: true, viaRoad: false, leaderBonus: [], residualDrmHere: null, mfHere: 0,
        smokeTried: false, firedHere: {}, ...ms } } }, 'am');
  const env = engine.env(view);
  const options = engine.legalActions(view, 'am', ['move.step', 'move.end']);
  const context = { scenarioId: sc.id, board: 'y', victory: sc.victory, control: controlState(env).hexes,
    turn, turns: sc.turns, phase: 'MPh', met: false, side: 'am', pieces: view.pieces,
    moving: ['l'], current: from, goals: [], exits: {}, exitHexes: [],
    allHexes: [...statics(env).map.hexes()].map(h => h.id) };
  const { context: v, options: menu } = adaptBuildingObjective(env, context, options);
  const end = menu.find(a => a.type === 'move.end')!;
  return { engine, view, env, menu, v, end,
    bid: (prior: Action = end) => rendezvous(engine, env, menu, v, prior) };
}

test('two and three static steps: real menu identity, availability, ties, no state writes', () => {
  for (const [target, length] of [['yX4', 2], ['yX5', 3]] as const) {
    const { engine, view, menu, end, bid } = fixture({ target });
    const guard = vi.spyOn(engine, 'submit'), copy = structuredClone(view);
    expect(end).toBeDefined();
    const pick = bid()!;
    expect(pick).toBeDefined();
    expect(pick.action).toBe(menu.find(a => a.to === 'yX3'));
    expect(engine.validate(view, pick.action)).toBeNull();
    expect(pick.record).toMatchObject({ target, cohort: ['b'], changed: true, leader: 'l',
      from: 'yX2', prior: 'move.end', selected: 'yX3', mf: length, nextOwnTurn: 3 });
    expect(pick.record.path).toHaveLength(length);
    const tie = bid(pick.action)!;
    expect(tie.action).toBe(pick.action);
    expect(tie.record.changed).toBe(false);
    expect(guard).not.toHaveBeenCalled();
    expect(view).toEqual(copy);
  }
});
test('no change for protected duties, calendar limits, entry, stack or unavailable eligibility', () => {
  const cases: NonNullable<Parameters<typeof fixture>[0]>[] = [
    { held: 6 }, { sc: SK_S8 }, { turn: 6 },
    { sc: { ...SK_S19, firstSide: 'ge', halfFinalTurn: true }, turn: 5 },
    { tags: { entryTurn: 2 } }, { tags: { pinned: true } }, { tags: { broken: true } },
    { ms: { assault: true } }, { ms: { started: ['l', 'b'] } }, { ms: { stopped: ['b'] } },
    { extra: [piece('g', 'am.747', 'yX2')] }, { extra: [piece('p', 'am.L81', 'yX4')] },
    { extra: [piece('b', 'am.747', 'yX4')] },
    { from: 'yW6', target: 'yW4' },
  ];
  for (const opts of cases) expect(fixture(opts).bid(), JSON.stringify(opts)).toBeUndefined();
  const { engine, env, menu, v, end } = fixture();
  expect(rendezvous(engine, env, menu, { ...v, exitHexes: ['yX3'] }, end)).toBeUndefined();
});
test('no blind paths: adjacency already handled, finite budget, no residuals or nearby opponents', () => {
  const cases: NonNullable<Parameters<typeof fixture>[0]>[] = [
    { target: 'yX3' }, { target: 'yX6' }, { allowance: 1 },
    { allowance: 2, markers: { yX3: { residualFp: 1 } } },
    { markers: { yX4: { cc: true } } }, { extra: [piece('g', 'ge.548', 'yX5')] },
    { extra: [piece('p', 'am.L81', 'yX5')] }, { target: 'yY4' },
  ];
  for (const opts of cases) expect(fixture(opts).bid(), JSON.stringify(opts)).toBeUndefined();
  const { engine, env, menu, v, end } = fixture({ allowance: 2 });
  const reader = { env: engine.env.bind(engine),
    validate: (s: typeof env.state, a: Action) => a.to === 'yX4' ? 'blocked' : engine.validate(s, a) };
  expect(rendezvous(reader, env, menu, v, end)).toBeUndefined();
});
test('protect an immediate incidental group and the offered objective step', () => {
  const x = fixture({ extra: [piece('friend', 'am.747', 'yX1')] });
  const companion = x.menu.find(a => a.to === 'yX1')!;
  expect(companion).toBeDefined();
  expect(x.bid(companion)).toBeUndefined();
  const y = fixture({ from: 'yW5', target: 'yW3' });
  const duty = y.menu.find(a => a.to === 'yW6')!;
  expect(duty).toBeDefined();
  expect(y.bid()).toBeDefined();
  expect(y.bid(duty)).toBeUndefined();
});
test('spare capacity: one helper cannot already cover two distant needs simultaneously', () => {
  const a = { cell: 'a', ids: ['u'], near: false, peers: ['p'] };
  const b = { cell: 'b', ids: ['x', 'y'], near: true, peers: ['p'] };
  expect(spareCapacity([a, b])).toBe(5);
  expect(spareCapacity([a, b], b)).toBe(2);
  expect(spareCapacity([a, { ...b, peers: ['p', 'q'] }])).toBe(7);
  expect(() => spareCapacity(Array(9).fill(a))).toThrow();
});
test('only explicit arms accepted, A1 and B exact call parity; C uses only A1, even after rename', () => {
  for (const k of [undefined, '', 'trial', '20', 'L20G']) expect(() => parseArm(k)).toThrow();
  for (const id of [SK_S19.id, 'alias']) {
    const { engine, env, v, menu } = fixture({ sc: { ...SK_S19, id }, from: 'yX4', target: 'yX2' });
    let calls = 0;
    const run = (k: string) => {
      calls = 0;
      return chooseArm(parseArm(k), 20, menu, () => { calls++; return 0.1; }, v, engine, env);
    };
    const a = run('L20A1'), before = calls;
    expect(a).toEqual(comparePhase3V20(20, menu, () => 0.1, v));
    expect(run('L20B')).toEqual(comparePhase3V20B(20, menu, () => 0.1, v, publicReserve(env, v, menu)));
    const c = run('L20C');
    expect(calls).toBe(before);
    expect(c.incumbent).toBe(a.action);
    expect(c.rendezvous).toMatchObject({ changed: true, selected: 'yX3', target: 'yX2' });
    expect(c.action).toBe(menu.find(a => a.to === 'yX3'));
    expect(c.reserve).toBeUndefined();
  }
});
