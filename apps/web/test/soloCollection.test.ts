import { test, expect } from 'vitest';
import { newGame, SK_S7 } from '@asl/content';
import { redactState } from '@asl/rules';
import { chooseLocal } from '../src/ai/s7';
import { propose } from '../src/ai/challenger';

test('S7 paired slots are a valid manual setup; original single-slot layout is unchanged', () => {
  const { engine, state } = newGame(SK_S7, 'slot-test');
  const next = engine.submit(state, chooseLocal(engine, state, 'ge', -6)).state;
  expect(engine.currentDecision(next)?.owner).toBe('am');
  const view = redactState(engine, next, 'am');
  const base = engine.legalActions(view, 'am')[0]!;
  const old = propose(base, 'am', [], 6)!;
  const chosen = propose(base, 'am', [], 7)!;
  expect(old).toEqual(propose(base, 'am', []));
  expect(engine.validate(view, chosen)).toBeNull();
  const cells = Object.values(chosen.placements as Record<string, string>);
  expect(new Set(cells).size).toBe(Math.ceil(cells.length / 2));
  expect(engine.submit(next, chosen).state.seq).toBeGreaterThan(next.seq);
});
