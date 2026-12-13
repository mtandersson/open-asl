import { expect, test } from 'vitest';
import { newGame, SK_S7, SK_S8 } from '@asl/content';
import type { Action } from '@asl/engine';
import { redactState } from '@asl/rules';
import { choosePhase2, proposePhase2 } from '../src/ai/phase2';

type View = Parameters<typeof choosePhase2>[3];

const view: View = {
  scenarioId: 'neutral',
  board: 'y',
  allHexes: ['yQ8', 'yQ9', 'yQ10'],
  side: 'am', phase: 'MPh', turn: 1, turns: 6,
  current: 'yQ9', moving: ['p'], control: {},
  victory: [{ kind: 'controlHexes', side: 'am', hexes: ['yQ8'], atLeast: 1 }],
  exitHexes: ['yQ10'], exits: {},
};
function action(type: string, extra: Record<string, unknown> = {}): Action {
  return Object.freeze({ type, side: 'am', decisionId: 'test', ...extra });
}
const pick = (menu: Action[], ctx: View) => choosePhase2(11, menu, () => 0.3, ctx);
const exit = { ...view, victory: SK_S8.victory };
const enter = action('move.step', { to: 'yQ8' });
const leave = action('move.step', { to: 'yQ10' });
const end = action('move.end');
const virtual = action('move.step', { to: 'virtual' });

test('same board + menu, changing only the objective reverses direction, not renaming the scenario', () => {
  const menu = [end, leave, enter];
  for (const scenarioId of [SK_S7.id, SK_S8.id, 'renamed']) {
    expect(pick(menu, { ...view, scenarioId })).toBe(enter);
    expect(pick(menu, { ...exit, scenarioId })).toBe(leave);
  }
  expect(pick(menu, { ...view, victory: [{ kind: 'controlHexes', side: 'am',
    hexes: ['yQ10'], atLeast: 1 }] })).toBe(leave);
});

test('virtual entry steps, actual exits and ordinary steps are distinct', () => {
  expect(pick([end, virtual, enter], { ...exit, current: undefined })).toBe(enter);
  expect(pick([end, virtual], exit)).toBe(end);
  expect(pick([end, virtual], { ...exit, current: 'yQ10' })).toBe(virtual);
  const a = action('move.exit', { unit: 'p' });
  expect(pick([end, a], { ...exit, current: 'yQ10', turn: 6, met: true })).toBe(a);
});

test('the required category and the public opposing exit surcharge affect priority', () => {
  const atGate: View = { ...exit, current: 'yQ10', moving: ['s', 'l'],
    pieces: {
      s: { id: 's', defId: 'am.747', side: 'am', tags: {}, loc: { kind: 'hex', hex: 'yQ10' } },
      l: { id: 'l', defId: 'am.L80', side: 'am', tags: {}, loc: { kind: 'hex', hex: 'yQ10' } },
    },
  };
  const group = action('move.exit', { unit: 's' });
  const leader = action('move.exit', { unit: 'l' });
  const menu = [group, leader];
  expect(pick(menu, { ...atGate, exits: { am: { hs: 2, smc: 0 } } })).toBe(leader);
  expect(pick(menu, { ...atGate, exits: { am: { hs: 2, smc: 0 }, ge: { hs: 2, smc: 0 } } })).toBe(group);
  expect(pick(menu, { ...atGate, exits: { am: { hs: 0, smc: 1 } } })).toBe(group);
  const score = action('advance', { to: 'virtual', units: ['s'] });
  expect(pick([action('endPhase'), score], { ...atGate, phase: 'APh', moving: [],
    current: undefined })).toBe(score);
});

test('only an explicitly implemented generation may claim a result', () => {
  expect(() => choosePhase2(999, [end], () => 0.5, view)).toThrow();
});

for (const scenario of [SK_S7, SK_S8]) {
  test(scenario.id + ': renamed public setup proposals are identical and playable', () => {
    const { engine, state } = newGame(scenario, 'objective-setup');
    let position = state;
    for (let i = 0; i < 2; i++) {
      const owner = engine.currentDecision(position)!.owner;
      const visible = redactState(engine, position, owner);
      const base = engine.legalActions(visible, owner)[0]!;
      if (base.type !== 'setup.place') {
        expect(i).toBe(1);
        break;
      }
      const proposal = proposePhase2(base, owner, scenario)!;
      expect(proposal).toBeDefined();
      expect(proposePhase2(base, owner, { ...scenario, id: 'unknown', number: '0' })).toEqual(proposal);
      expect(engine.validate(visible, proposal)).toBeNull();
      position = engine.submit(position, proposal).state;
    }
  });
}
