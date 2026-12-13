import { expect, test } from 'vitest';
import type { Action, Piece } from '@asl/engine';
import { chooseChallenger } from '../src/ai/challenger';

test('G8 ranks existing RtPh menu entries on either side without modifying G7', () => {
  for (const side of ['am', 'ge']) {
    const helper = { defId: side + '.L80', side, tags: {}, loc: { kind: 'hex', hex: 'zQ1' } } as Piece;
    const view = { side, phase: 'RtPh', turn: 3, control: {}, goals: ['zR1'], pieces: { helper } };
    const stop = { type: 'rout.stop' } as Action;
    const step = { type: 'rout.step', to: 'zQ1' } as Action;
    const goal = { type: 'rout.step', to: 'zR1', lowCrawl: true } as Action;
    const menu = Object.freeze([stop, step, goal]);
    expect(chooseChallenger(7, menu, () => 0, view)).toBe(stop);
    expect(chooseChallenger(8, menu, () => 0, view)).toBe(goal);
    expect(chooseChallenger(8, [stop, step], () => 0, view)).toBe(step);
    expect(chooseChallenger(8, [stop, step], () => 0, { ...view, pieces: {} })).toBe(stop);
  }
});
