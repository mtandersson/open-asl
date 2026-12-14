import type { Action, Engine, GameState, QueryEnv } from '@asl/engine';
import { firstFireTargets, moveState } from '@asl/rules';
import { withTempo } from './tempo';

/** Only the redacted actor view is supplied. The targets still in the
 * current location may outnumber those still moving, including when
 * movement has halted. Never add stationary bystanders. */
export function reactionTargets(env: QueryEnv): readonly string[] {
  const ms = moveState(env);
  return ms ? firstFireTargets(env, ms) : [];
}

/** The legacy checkbox was designed for the original control / exit
 * policies. Preserve the two legacy pools exactly, but do not transplant
 * a fixed seat and fixed turn numbers to a new building objective. */
export function tripleTempo(
  version: number, engine: Engine, view: GameState, actor: string, action: Action,
  buildingGoal: boolean,
): Action {
  return buildingGoal ? action : withTempo(version, engine, view, actor, action);
}
