import type { Action, Engine, GameState } from '@asl/engine';
import { buildAttack, shotOdds, PHASE_FIRE_MODE, type FireDeclaration } from '@asl/rules';

// Read only the current side's public, board-game dice distribution. No dice rolls.
export function makeExpectation(
  engine: Engine,
  view: GameState,
  side: string,
  menu: readonly Action[],
) {
  const env = engine.env(view);
  const mode = PHASE_FIRE_MODE[view.phase];
  const choices = new Set(menu.filter((a) => a.type === 'fire').slice(0, 24));
  return (a: Action) => {
    if (!mode || !choices.has(a)) return undefined;
    const odds = shotOdds(env, buildAttack(env, a.decl as FireDeclaration, mode, side));
    const score = Object.values(odds.units).reduce(
      (s, u) => s + 6 * u.elim + 3 * u.reduced + 1.5 * u.broken + 0.25 * u.pinned,
      0,
    );
    return score + 0.01 * odds.effect;
  };
}
