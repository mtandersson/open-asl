import { describe, expect, test } from 'vitest';
import { newGame, SK_S7 } from '@asl/content';
import { chooseLocal } from '../src/ai/s7';
import { accepted, selected, policyName } from '../src/ai/ladder';

describe('local S7 ladder', () => {
  test('default is a confirmed proxy generation, not an experiment', () => {
    expect(accepted[0]).toBe(1);
    expect(new Set(accepted).size).toBe(accepted.length);
    expect(selected).toBe(-accepted.length);
    expect(policyName(selected)).toBe('S7 generation ' + accepted.length);
    expect(policyName(1)).toBe('Experiment 1');
    expect(policyName(0)).toBe('Random (0)');
  });
  test('limits bot choices to the decision owner, confirmed IDs and S7', () => {
    const { engine, state } = newGame(SK_S7, 'ladder-sanity');
    const side = engine.currentDecision(state)!.owner;
    expect(() => chooseLocal(engine, state, 'opposite', selected)).toThrow();
    expect(() =>
      chooseLocal(engine, { ...state, scenarioId: 'different' }, side, selected),
    ).toThrow();
    expect(() => chooseLocal(engine, state, side, selected - 1)).toThrow();
    for (let id = selected; id <= 0; id++) {
      const action = chooseLocal(engine, state, side, id);
      expect(engine.legalActions(state, side)).toContainEqual(action);
      expect(engine.submit(state, action).state.seq).toBeGreaterThan(state.seq);
    }
  });
});
