import { expect, test } from 'vitest';
import { newGame, SK_S7 } from '@asl/content';
import { redactState, type VictoryCondition } from '@asl/rules';
import { propose } from '../src/ai/challenger';

function scores(c: VictoryCondition): string[] {
  if (c.kind === 'controlHexes') return c.hexes;
  return c.kind === 'all' || c.kind === 'any' ? c.of.flatMap(scores) : [];
}

test('S7 G8 layout is deterministic, legal in the player view and accepted on submit', () => {
  const goals = SK_S7.victory.flatMap(scores);
  const { engine, state } = newGame(SK_S7, 'medoids');
  const view = redactState(engine, state, 'ge');
  const base = engine.legalActions(view, 'ge')[0]!;
  const old = propose(base, 'ge', goals, 7)!;
  const candidate = propose(base, 'ge', goals, 8)!;
  expect(old).toEqual(propose(base, 'ge', goals, 6));
  expect(candidate).not.toEqual(old);
  expect(candidate).toEqual(propose(base, 'ge', goals, 8));
  const values = Object.values(candidate.placements as Record<string, string>);
  expect(values.every(h => goals.includes(h))).toBe(true);
  expect(new Set(values).size).toBe(values.length - 2);
  expect(engine.validate(view, candidate)).toBeNull();
  const next = engine.submit(state, candidate).state;
  expect(engine.currentDecision(next)?.owner).toBe('am');
  const am = engine.legalActions(redactState(engine, next, 'am'), 'am')[0]!;
  expect(propose(am, 'am', goals, 8)).toEqual(propose(am, 'am', goals, 7));
});
