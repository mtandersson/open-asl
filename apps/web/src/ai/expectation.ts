import type { Action, Engine, GameState } from '@asl/engine';
import {
  firstFireTargets,
  firstFireView,
  moveState,
  movingInfo,
  firstFireMode,
  buildAttack,
  shotOdds,
  PHASE_FIRE_MODE,
  type FireDeclaration,
} from '@asl/rules';

// Read only the current side's public, board-game dice distribution. No dice rolls.
export function makeExpectation(
  engine: Engine,
  view: GameState,
  side: string,
  menu: readonly Action[],
  extended: boolean,
) {
  const env = engine.env(view);
  const mode = PHASE_FIRE_MODE[view.phase];
  const choices = new Set(
    menu.filter((a) => a.type === 'fire' || a.type === 'defFire').slice(0, 24),
  );
  return (a: Action) => {
    if (!choices.has(a)) return undefined;
    const d = a.decl as FireDeclaration;
    const ms = a.type === 'defFire' ? moveState(env) : undefined;
    const step = ms ? (firstFireView(env, ms, d.target) ?? ms) : undefined;
    if (!mode && !step) return undefined;
    const odds = shotOdds(
      env,
      buildAttack(
        env,
        d,
        step ? firstFireMode(env, d) : mode!,
        side,
        step ? firstFireTargets(env, step) : undefined,
        step ? movingInfo(env, step) : undefined,
      ),
    );
    const score = Object.values(odds.units).reduce(
      (s, u) => s + 6 * u.elim + 3 * u.reduced + 1.5 * u.broken + 0.25 * u.pinned,
      0,
    );
    if (extended && step && firstFireMode(env, d) === 'first') return score * 0.6;
    return score + 0.01 * odds.effect;
  };
}
