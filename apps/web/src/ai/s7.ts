import type { Action, GameState } from '@asl/engine';
import { SK_S7 } from '@asl/content';
import type { VictoryCondition } from '@asl/rules';
import { chooseCandidate } from './candidates';

function controlGoals(condition: VictoryCondition): string[] {
  if (condition.kind === 'controlHexes') return condition.hexes;
  if (condition.kind === 'all' || condition.kind === 'any')
    return condition.of.flatMap(controlGoals);
  return [];
}

const goals = SK_S7.victory.flatMap(controlGoals);

/** S7 is an open-information test scenario. Never pass the game seed or random stream to a policy. */
export function chooseLocal(
  actions: readonly Action[],
  state: Pick<GameState, 'pieces' | 'phase'>,
  side: string,
  version = 0,
) {
  const position = { side, phase: state.phase, goals, pieces: state.pieces };
  return chooseCandidate(version, actions, Math.random, position);
}
