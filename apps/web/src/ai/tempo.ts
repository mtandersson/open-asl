import type { Action, Engine, GameState } from '@asl/engine';

/** Optional S7 manual checkbox offered in GameScreen. One public validation;
 * on rejection retain the same legal object, never try other guesses. */
export function withTempo(
  version: number, engine: Engine, view: GameState, actor: string, action: Action,
): Action {
  if (version < 7 || actor !== 'am' || action.type !== 'move.start' ||
      action.doubleTime || action.assault || ![1, 6].includes(view.turn)) return action;
  const proposal = { ...action, doubleTime: true };
  return engine.validate(view, proposal) === null ? proposal : action;
}
