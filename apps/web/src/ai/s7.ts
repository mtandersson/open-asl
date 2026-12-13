import { withTempo } from './tempo';
import type { Engine, GameState } from '@asl/engine';
import { SK_S7, hiddenPossible } from '@asl/content';
import { achieved, casualtyVp, controlState, redactState, type VictoryCondition } from '@asl/rules';
import { chooseCandidate } from './candidates';
import { makeExpectation } from './expectation';
import { chooseChallenger, propose } from './challenger';
import { accepted } from './ladder';

function controlGoals(condition: VictoryCondition): string[] {
  if (condition.kind === 'controlHexes') return condition.hexes;
  if (condition.kind === 'all' || condition.kind === 'any')
    return condition.of.flatMap(controlGoals);
  return [];
}

const goals = SK_S7.victory.flatMap(controlGoals);

/** S7 is an open-information test scenario. Never pass the game seed or random stream to a policy. */
export function chooseLocal(engine: Engine, state: GameState, side: string, version = 0) {
  if (
    state.scenarioId !== SK_S7.id ||
    hiddenPossible(SK_S7) ||
    engine.currentDecision(state)?.owner !== side
  )
    throw Error('Not a local S7 decision for this seat');
  const view = redactState(engine, state, side);
  const actions = engine.legalActions(view, side);
  const position = { side, phase: view.phase, goals, pieces: view.pieces };
  if (version >= 0) return chooseCandidate(version, actions, Math.random, position);
  const candidate = accepted[-version - 1];
  if (!candidate) throw Error('Unknown ladder generation');
  if (candidate >= 6 && actions[0]?.type === 'setup.place') {
    const proposed = propose(actions[0], side, goals, candidate);
    if (proposed && !engine.validate(view, proposed)) actions.push(proposed);
  }
  const action = chooseChallenger(candidate, actions, Math.random, {
    ...position,
    met: candidate >= 7 && view.turn === 6 && achieved(engine.env(view), SK_S7.victory[0]!),
    amCvp: casualtyVp(engine.env(view), 'am'),
    expectation: makeExpectation(engine, view, side, actions, candidate >= 5),
    turn: view.turn,
    control: controlState(engine.env(view)).hexes,
    current: (view.ext['sk1.move'] as { hex?: string } | undefined)?.hex,
  });
  return withTempo(candidate, engine, view, side, action);
}
