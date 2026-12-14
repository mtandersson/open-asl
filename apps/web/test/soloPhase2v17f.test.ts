import { expect, test } from 'vitest';
import { COUNTERS, newGame, SK_S7, SK_S8 } from '@asl/content';
import type { Action } from '@asl/engine';
import { isMmcDef, piecesToPlace, placementHexes, redactState } from '@asl/rules';
import { proposePhase2 } from '../src/ai/phase2';
import { choosePhase2V16 } from '../src/ai/phase2v16';
import { choosePhase2V17F, proposePhase2V17F } from '../src/ai/phase2v17f';

type View = Parameters<typeof choosePhase2V17F>[3];
const context: View = {
  scenarioId: 'independent', board: 'y', allHexes: ['yQ8', 'yQ9', 'yQ10'], turns: 6,
  side: 'am', phase: 'RPh', turn: 1, moving: [], control: {},
  victory: SK_S8.victory, exitHexes: ['yQ10'], exits: {},
};
const slots = (a: Action) => a.placements as Record<string, string>;

function entry() {
  const { engine, state } = newGame(SK_S8, 'timed-entry');
  let s = state;
  for (let i = 0; i < 50 && engine.currentDecision(s)?.kind !== 'offboardSetup'; i++) {
    const actor = engine.currentDecision(s)!.owner;
    s = engine.submit(s, engine.legalActions(s, actor)[0]!).state;
  }
  const decision = engine.currentDecision(s)!;
  expect(decision.kind).toBe('offboardSetup');
  const actor = decision.owner;
  const visible = redactState(engine, s, actor);
  const base = engine.legalActions(visible, actor).find(a => a.type === 'setup.offboard')!;
  return { engine, visible, actor, decision, base };
}

test('the public placement list and engine validate every distinct entry stack', () => {
  const { engine, visible, actor, decision, base } = entry();
  const original = structuredClone(base);
  const proposal = proposePhase2V17F(base, actor, SK_S8)!;
  expect(base).toEqual(original);
  expect(slots(proposal)).not.toEqual(slots(base));
  const env = engine.env(visible);
  const regular: string[] = [], helpers: string[] = [];
  for (const p of piecesToPlace(env, decision)) {
    const slot = slots(proposal)[p.id]!;
    expect(placementHexes(env, p)).toContain(slot);
    (isMmcDef(COUNTERS[p.defId]!) ? regular : helpers).push(slot);
  }
  expect(new Set(regular).size).toBe(regular.length);
  expect(new Set(helpers).size).toBe(helpers.length);
  expect(helpers.length).toBeGreaterThan(0);
  expect(helpers.every(s => regular.includes(s))).toBe(true);
  expect(engine.validate(visible, proposal)).toBeNull();
  const menu = Object.freeze([base, proposal]);
  expect(choosePhase2V17F(17, menu, () => 0, context)).toBe(proposal);
  expect(choosePhase2V17F(17, [base], () => 0, context)).toBe(base);
});

test('the endpoints, not scenario names, determine route costs and assignment', () => {
  const { actor, base } = entry();
  const plan = proposePhase2V17F(base, actor, SK_S8)!;
  expect(proposePhase2V17F(base, actor, { ...SK_S8, id: 'alternate', number: '0' })).toEqual(plan);
  const near = proposePhase2V17F(base, actor, { ...SK_S8, exits: [{ side: actor, hexes: ['yA1', 'yGG1'] }] });
  expect(near).toBeDefined();
  expect(near).not.toEqual(plan);
  expect(proposePhase2V17F(base, actor, { ...SK_S8, victory: SK_S7.victory })).toBeUndefined();
});

test('partial or unsupported entry configurations fall back to the existing menu', () => {
  const { actor, base } = entry();
  const partial = { ...base, placements: Object.fromEntries(Object.entries(slots(base)).slice(1)) };
  expect(proposePhase2V17F(partial, actor, SK_S8)).toBeUndefined();
  expect(proposePhase2V17F(base, actor, { ...SK_S8, exits: [] })).toBeUndefined();
});

test('ordinary setup proposals stay unchanged on both maps', () => {
  for (const scenario of [SK_S7, SK_S8]) {
    const { engine, state } = newGame(scenario, 'ordinary-layout');
    const actor = engine.currentDecision(state)!.owner;
    const base = engine.legalActions(redactState(engine, state, actor), actor)[0]!;
    expect(base.type).toBe('setup.place');
    expect(proposePhase2V17F(base, actor, scenario)).toEqual(proposePhase2(base, actor, scenario));
  }
});

test('after placement all decisions use the incumbent and original menu objects', () => {
  const menu = ['yQ8', 'yQ10'].map(to => Object.freeze({ type: 'move.step', side: 'am', decisionId: 'd', to }));
  const view = { ...context, phase: 'MPh', current: 'yQ9' };
  const pick = choosePhase2V17F(17, menu, () => 0.1, view);
  expect(pick).toBe(menu[1]);
  expect(pick).toBe(choosePhase2V16(16, menu, () => 0.1, view));
  expect(choosePhase2V17F(17, menu, () => 0.1, { ...view, scenarioId: 'renamed' })).toBe(pick);
  expect(() => choosePhase2V17F(18, menu, () => 0, view)).toThrow();
});
