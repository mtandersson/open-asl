import { choosePhase2V16 } from './phase2v16';
import { choosePhase2V15 } from './phase2v15';
import { choosePhase2V14B } from './phase2v14b';
import { choosePhase2V13 } from './phase2v13';
import { choosePhase2V12 } from './phase2v12';
import { withTempo } from './tempo';
import type { Engine, GameState } from '@asl/engine';
import { SK_S7, SK_S8, hexesOf, hexrowIndex, hiddenPossible } from '@asl/content';
import { achieved, casualtyVp, controlState, redactState, type VictoryCondition } from '@asl/rules';
import { chooseCandidate } from './candidates';
import { makeExpectation } from './expectation';
import { chooseChallenger, propose } from './challenger';
import { choosePhase2, proposePhase2 } from './phase2';
import { exitedPieces, infantryCount } from '@asl/rules';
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
  if (version === -11 || version === -12 || version === -13 || version === -14 || version === -15 || version === -16) {
    const scenario = state.scenarioId === SK_S8.id ? SK_S8 : SK_S7;
    if (
      state.scenarioId !== scenario.id ||
      hiddenPossible(scenario) ||
      engine.currentDecision(state)?.owner !== side
    )
      throw Error('Invalid balanced decision');
    const actor = side;
    const versionId = -version;
    const goals = scenario.victory.flatMap(controlGoals);
    const { board, columns } = scenario.boards[0]!;
    const allHexes = hexesOf(board)
      .filter(
        ({ col }) => !columns || (col >= hexrowIndex(columns[0]) && col <= hexrowIndex(columns[1])),
      )
      .map(({ id }) => id);
    const view = redactState(engine, state, actor);
    const legal = engine.legalActions(view, actor);
    let calls = 0;
    const options = structuredClone(legal);
    const env = engine.env(view);
    const count = (s: string) => infantryCount(env, exitedPieces(env, s));
    const context = {
      scenarioId: scenario.id,
      board,
      allHexes: allHexes.slice(),
      turns: scenario.turns,
      victory: structuredClone(scenario.victory),
      moving: [...((view.ext['sk1.move'] as { units?: string[] } | undefined)?.units ?? [])],
      exitHexes:
        scenario.exits?.filter((e) => e.side === actor).flatMap((e) => e.hexes ?? []) ?? [],
      exits: { am: count('am'), ge: count('ge') },
      met:
        versionId >= 7 &&
        view.turn === scenario.turns &&
        achieved(engine.env(view), scenario.victory[0]!),
      amCvp: casualtyVp(engine.env(view), 'am'),
      expectation: makeExpectation(engine, view, side, options, versionId >= 5),
      side: actor,
      phase: view.phase,
      turn: view.turn,
      control: structuredClone(controlState(engine.env(view)).hexes),
      current: (view.ext['sk1.move'] as { hex?: string } | undefined)?.hex,
      goals: goals.slice(),
      pieces: structuredClone(view.pieces),
    };
    if (options[0]?.type === 'setup.place') {
      const proposal = proposePhase2(options[0], actor, structuredClone(scenario));
      if (proposal) {
        if (engine.validate(view, proposal)) throw Error('Invalid setup proposal');
        legal.push(proposal);
        options.push(structuredClone(proposal));
      }
    }
    const action = (versionId === 16 ? choosePhase2V16 : versionId === 15 ? choosePhase2V15 : versionId === 14 ? choosePhase2V14B : versionId === 13 ? choosePhase2V13 : versionId === 12 ? choosePhase2V12 : choosePhase2)(
      versionId,
      options,
      () => {
        if (++calls > 4096) throw Error('Draw limit');
        return Math.random();
      },
      context,
    );
    const chosen = withTempo(versionId, engine, view, actor, action);
    const index = options.indexOf(action);
    if (
      index < 0 ||
      JSON.stringify(action) !== JSON.stringify(legal[index]) ||
      engine.validate(view, chosen)
    )
      throw Error('Invalid balanced action');
    return chosen;
  }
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
