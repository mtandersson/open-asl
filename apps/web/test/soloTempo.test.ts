import { test, expect } from 'vitest';
import { newGame, SK_S7 } from '@asl/content';
import { redactState } from '@asl/rules';
import { chooseLocal } from '../src/ai/s7';
import { withTempo } from '../src/ai/tempo';

test('S7 optional move checks the human action and keeps original object if unavailable', () => {
  const { engine, state } = newGame(SK_S7, 'tempo-ui');
  let s = state;
  for (let i=0; i<80; i++) {
    const actor = engine.currentDecision(s)!.owner;
    const view = redactState(engine, s, actor);
    const menu = engine.legalActions(view, actor);
    const start = menu.find(a => a.type === 'move.start' && !a.assault && !a.doubleTime);
    if (actor === 'am' && start) {
      const expected = { ...start, doubleTime: true };
      expect(engine.validate(view, expected)).toBeNull();
      const proposal = withTempo(7, engine, view, actor, start);
      expect(proposal).toEqual(expected);
      expect(engine.submit(s, proposal).state.seq).toBeGreaterThan(s.seq);
      expect(withTempo(6, engine, view, actor, start)).toBe(start);
      const unavailable = structuredClone(view);
      const id = (start.units as string[])[0]!;
      unavailable.pieces[id]!.tags.cxPrev = true;
      expect(engine.validate(unavailable, start)).toBeNull();
      expect(engine.validate(unavailable, expected)).not.toBeNull();
      expect(withTempo(7, engine, unavailable, actor, start)).toBe(start);
      return;
    }
    s = engine.submit(s, chooseLocal(engine, s, actor, -6)).state;
  }
  throw Error('No opening choice');
});
