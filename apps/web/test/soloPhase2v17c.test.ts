import { expect, test } from 'vitest';
import { COUNTERS, newGame, SK_S7, SK_S8 } from '@asl/content';
import type { Action } from '@asl/engine';
import { isMmcDef, redactState } from '@asl/rules';
import { proposePhase2 } from '../src/ai/phase2';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase2V17C, proposePhase2V17C } from '../src/ai/phase2v17c';

type View = Parameters<typeof choosePhase2V17C>[3];
const context: View = {
  scenarioId: 'independent', board: 'y', allHexes: ['yQ8', 'yQ9', 'yQ10'], turns: 6,
  side: 'am', phase: 'MPh', turn: 1, moving: [], control: {}, current: 'yQ9',
  victory: SK_S8.victory, exitHexes: ['yQ10'], exits: {},
};
const slots = (a: Action) => a.placements as Record<string, string>;

for (const scenario of [SK_S7, SK_S8]) {
  test(scenario.id + ': proposals survive real public validation, co-locate helpers and preserve regular slots', () => {
    const { engine, state } = newGame(scenario, 'validate-opportunities');
    let position = state;
    let changed = false;
    for (let i = 0; i < 2; i++) {
      const owner = engine.currentDecision(position)!.owner;
      const visible = redactState(engine, position, owner);
      const base = engine.legalActions(visible, owner)[0]!;
      if (base.type !== 'setup.place') break;
      const before = structuredClone(base);
      const seed = proposePhase2(base, owner, scenario)!;
      const proposal = proposePhase2V17C(base, owner, scenario)!;
      expect(proposePhase2V17C(base, owner, { ...scenario, id: 'renamed', number: '0' })).toEqual(proposal);
      expect(base).toEqual(before);
      const ids = Object.keys(slots(seed));
      const regular = ids.filter(id => isMmcDef(COUNTERS[visible.pieces[id]!.defId]!));
      const cells = (a: Action) => regular.map(id => slots(a)[id]!).sort();
      expect(cells(proposal)).toEqual(cells(seed));
      const helpers = ids.filter(id => !regular.includes(id)).map(id => slots(proposal)[id]!);
      expect(new Set(helpers).size).toBe(helpers.length);
      expect(helpers.every(h => cells(proposal).includes(h))).toBe(true);
      if (ids.some(id => slots(seed)[id] !== slots(proposal)[id])) changed = true;
      const menu = Object.freeze([base, proposal]);
      const choice = choosePhase2V17C(17, menu, () => 0, { ...context, side: owner, victory: scenario.victory });
      expect(choice).toBe(proposal);
      expect(engine.validate(visible, choice)).toBeNull();
      position = engine.submit(position, choice).state;
    }
    expect(changed).toBe(true);
  });
}

test('counter-conversion responds to an actual surcharge, never to the scenario name', () => {
  const { engine, state } = newGame(SK_S8, 'priced-surplus');
  const owner = engine.currentDecision(state)!.owner;
  const base = engine.legalActions(redactState(engine, state, owner), owner)[0]!;
  const gate = SK_S8.exits!.find(s => s.side === owner)!.hexes![0]!;
  const first = (a: Action) => Object.keys(slots(a)).find(id => slots(a)[id] === gate)!;
  const seed = proposePhase2(base, owner, SK_S8)!;
  const plan = proposePhase2V17C(base, owner, SK_S8)!;
  const free = proposePhase2V17C(base, owner, { ...SK_S8, victory: SK_S8.victory.map(g =>
    g.kind === 'exitForce' ? { ...g, perEnemyHsExit: 0 } : g) })!;
  expect(first(plan)).not.toBe(first(seed));
  expect(first(free)).toBe(first(seed));
  expect(engine.validate(state, free)).toBeNull();
});

test('partial and offboard decisions do not invent new opening roles', () => {
  const { engine, state } = newGame(SK_S8, 'partial');
  const owner = engine.currentDecision(state)!.owner;
  const base = engine.legalActions(redactState(engine, state, owner), owner)[0]!;
  const partial = { ...base, placements: Object.fromEntries(Object.entries(slots(base)).slice(1)) };
  expect(proposePhase2V17C(partial, owner, SK_S8)).toEqual(proposePhase2(partial, owner, SK_S8));
  expect(proposePhase2V17C({ ...base, type: 'setup.offboard' }, owner, SK_S8)).toBeUndefined();
});

test('ordinary play inherits the same choices, using the original menu objects', () => {
  const menu = ['yQ8', 'yQ10'].map(to => Object.freeze({ type: 'move.step', side: 'am', decisionId: 'd', to }));
  const pick = (view: View) => choosePhase2V17C(17, menu, () => 0.2, view);
  expect(pick(context)).toBe(choosePhase2V16(16, menu, () => 0.2, context));
  expect(pick(context)).toBe(menu[1]);
  expect(pick({ ...context, victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ8'], atLeast: 1 }] })).toBe(menu[0]);
  expect(() => choosePhase2V17C(18, menu, () => 0, context)).toThrow();
});
