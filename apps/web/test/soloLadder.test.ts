import { describe, expect, test } from 'vitest';
import { newGame, SK_S7 } from '@asl/content';
import { chooseLocal } from '../src/ai/s7';
import { balanced, accepted, selected, policyName } from '../src/ai/ladder';

describe('local S7 ladder', () => {
  test('default is the latest balanced player; A4 and L9 remain available', () => {
    expect(accepted[0]).toBe(1);
    expect(accepted.slice(-2)).toEqual([9, 10]);
    expect(new Set(accepted).size).toBe(accepted.length);
    expect(selected).toBe(-balanced.at(-1)!);
    expect(policyName(selected)).toBe('Balanced L' + -selected);
    expect(policyName(-10)).toBe('S7 generation 10');
    expect(policyName(1)).toBe('Experiment 1');
    expect(policyName(0)).toBe('Random (0)');
  });
  test('limits bot choices to the decision owner, menu IDs and S7', () => {
    const { engine, state } = newGame(SK_S7, 'ladder-sanity');
    const side = engine.currentDecision(state)!.owner;
    expect(() => chooseLocal(engine, state, 'opposite', selected)).toThrow();
    expect(() =>
      chooseLocal(engine, { ...state, scenarioId: 'different' }, side, selected),
    ).toThrow();
    expect(() => chooseLocal(engine, state, side, selected - 1)).toThrow();
    for (let id = selected; id <= 0; id++) {
      const action = chooseLocal(engine, state, side, id);
      expect(engine.validate(state, action)).toBeNull();
      // The setup menu lists a default placement only. L6 can instead
      // choose the same manual placement action offered to a human.
      if (id > -6 || action.type !== 'setup.place')
        expect(engine.legalActions(state, side)).toContainEqual(action);
      expect(engine.submit(state, action).state.seq).toBeGreaterThan(state.seq);
    }
  });
  test('L6 supplies complete validated manual layouts for both seats', () => {
    const { engine, state } = newGame(SK_S7, 'manual-layout');
    let position = state;
    const observed = new Set<string>();
    for (let i = 0; i < 2; i++) {
      const owner = engine.currentDecision(position)!.owner;
      observed.add(owner);
      const menu = engine.legalActions(position, owner);
      const layout = chooseLocal(engine, position, owner, -6);
      expect(layout.type).toBe('setup.place');
      expect(menu).not.toContainEqual(layout);
      expect(Object.keys(layout.placements as object).sort()).toEqual(
        Object.keys(menu[0]!.placements as object).sort(),
      );
      expect(engine.validate(position, layout)).toBeNull();
      expect(engine.validate(position, { ...layout, placements: {} })).not.toBeNull();
      position = engine.submit(position, layout).state;
    }
    expect(observed).toEqual(new Set(['am', 'ge']));
  });
});
