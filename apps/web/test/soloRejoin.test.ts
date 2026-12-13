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

test('S7 L9 spacing is a valid AM arrangement, with unchanged GE and past layouts', () => {
  const goals = SK_S7.victory.flatMap(scores);
  const { engine, state } = newGame(SK_S7, 'spacing');
  const view = redactState(engine, state, 'ge');
  const base = engine.legalActions(view, 'ge')[0]!;
  const ge = propose(base, 'ge', goals, 9)!;
  expect(ge).toEqual(propose(base, 'ge', goals, 8));
  const next = engine.submit(state, ge).state;
  const amView = redactState(engine, next, 'am');
  const option = engine.legalActions(amView, 'am')[0]!;
  const old = propose(option, 'am', goals, 8)!;
  const arranged = propose(option, 'am', goals, 9)!;
  expect(old).toEqual(propose(option, 'am', goals, 7));
  expect(arranged).not.toEqual(old);
  expect(arranged).toEqual(propose(option, 'am', goals, 9));
  expect(engine.validate(amView, arranged)).toBeNull();
  expect(engine.submit(next, arranged).state).toBeDefined();
});

test('S7 L10 stride produces six distinct legal AM slots while retaining GE layout', () => {
  const goals = SK_S7.victory.flatMap(scores);
  const { engine, state } = newGame(SK_S7, 'stride');
  const view = redactState(engine, state, 'ge');
  const base = engine.legalActions(view, 'ge')[0]!;
  const ge = propose(base, 'ge', goals, 10)!;
  expect(ge).toEqual(propose(base, 'ge', goals, 9));
  const next = engine.submit(state, ge).state;
  const amView = redactState(engine, next, 'am');
  const option = engine.legalActions(amView, 'am')[0]!;
  const arranged = propose(option, 'am', goals, 10)!;
  expect(arranged).not.toEqual(propose(option, 'am', goals, 9));
  expect(new Set(Object.values(arranged.placements as Record<string,string>)).size).toBe(6);
  expect(engine.validate(amView, arranged)).toBeNull();
  expect(engine.submit(next, arranged).state).toBeDefined();
});
