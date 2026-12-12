import type { Action } from '@asl/engine';

/** Uniform control policy. Callers provide only legal actions and an independent RNG. */
export function chooseBaseline(
  actions: readonly Action[],
  random: () => number,
  _position?: unknown,
): Action {
  if (!actions.length) throw new Error('No legal action available');
  const index = Math.floor(random() * actions.length);
  const choice = actions[index];
  if (!choice) throw new RangeError('Expected random() in [0, 1)');
  return choice;
}
