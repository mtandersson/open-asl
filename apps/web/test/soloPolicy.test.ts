import { describe, test, expect } from 'vitest';
import type { Action } from '@asl/engine';
import { chooseCandidate } from '../src/ai/candidates';

const menu = ['move.step', 'move.end', 'move.cancel'].map((type, i): Action => ({
  type,
  side: 'am',
  decisionId: 'd1',
  ...(i === 0 ? { to: 'zR9' } : {}),
}));
const view = { side: 'am', phase: 'MPh', goals: ['zR9'], pieces: {} };
describe('local policy contract', () => {
  test('returns an original legal action without altering the inputs', () => {
    const snapshot = structuredClone({ menu, view });
    for (let v = 0; v <= 10; v++) {
      const action = chooseCandidate(v, menu, () => 0.5, view);
      expect(menu.some((a) => a === action)).toBe(true);
      expect(chooseCandidate(v, menu, () => 0.5, view)).toBe(action);
      expect(chooseCandidate(v, [menu[0]!], () => 0.5)).toBe(menu[0]);
    }
    expect({ menu, view }).toEqual(snapshot);
  });
  test('rejects missing choices, unknown versions and invalid baseline draws', () => {
    expect(() => chooseCandidate(0, [], Math.random)).toThrow();
    for (const id of [-1, 11, 0.5, NaN])
      expect(() => chooseCandidate(id, menu, Math.random)).toThrow();
    expect(() => chooseCandidate(0, menu, () => 1)).toThrow();
  });
  test('baseline samples ties, preference removes reversals, objective scoring selects a goal', () => {
    expect(chooseCandidate(0, menu, () => 0.99).type).toBe('move.cancel');
    expect(chooseCandidate(1, menu, () => 0.99).type).toBe('move.end');
    expect(chooseCandidate(3, menu, () => 0.99, view).type).toBe('move.step');
  });
});
