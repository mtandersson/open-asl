/** Pixel-mode diagnostics only. Never use these seeds for selection or promotion. */
import { newGame, hiddenPossible } from '../packages/content/src/game';
import { mulberry } from '../packages/content/src/randomPlay';
import { SK_S7 } from '../packages/content/src/scenarios/skFree';
import { redactState } from '../packages/rules/src/sk1/known';
import {
  controlState,
  achieved,
  casualtyVp,
  victoryLeaves,
} from '../packages/rules/src/sk1/scenario';
import { chooseCandidate } from '../apps/web/src/ai/candidates';

const leaves = victoryLeaves(SK_S7);
const goal = leaves.find((c) => c.kind === 'controlHexes');
const otherGoal = leaves.find((c) => c.kind === 'noGoodOrderEnemyIn');
const cap = leaves.find((c) => c.kind === 'cvpBelow');
if (!goal || !otherGoal || !cap || hiddenPossible(SK_S7))
  throw Error('Review diagnostic assumptions');
const i = Number(process.argv[2] ?? 0);
const samples = Number(process.argv[3] ?? 8);
const probe = Number(process.argv[4] ?? 0);
for (let seed = i; seed < i + samples; seed++) {
  const { engine, state: initial } = newGame(SK_S7, 'diagnostic/s7/pixel/' + seed, {
    los: 'pixel',
  });
  let state = initial;
  const rand = { am: mulberry(0x321f + seed), ge: mulberry(0x432d + seed) };
  const types: Record<string, number> = {};
  let steps = 0;
  while (!state.result) {
    if (++steps > 6000) throw Error('Stalled');
    const side = engine.currentDecision(state)?.owner;
    if (side !== 'am' && side !== 'ge') throw Error('Invalid seat');
    const view = redactState(engine, state, side);
    const menu = engine.legalActions(view, side);
    const a = chooseCandidate(side === 'am' ? probe : 0, menu, rand[side], {
      side,
      phase: view.phase,
      pieces: view.pieces,
      goals: goal.hexes,
    });
    if (side === 'am') types[a.type] = (types[a.type] ?? 0) + 1;
    state = engine.submit(state, a).state;
  }
  const env = engine.env(state);
  const controlled = controlState(env);
  const cells = goal.hexes.filter((h) => controlled.hexes[h] === 'am').length;
  const cvp = casualtyVp(env, 'am');
  const controlMet = achieved(env, goal);
  const alternateMet = achieved(env, otherGoal);
  const underCap = achieved(env, cap);
  const win = state.result.winner === 'am';
  if (win !== (underCap && (controlMet || alternateMet)))
    throw Error('Result disagrees with goals');
  console.log(
    JSON.stringify({
      seed,
      probe,
      steps,
      cells,
      cvp,
      controlMet,
      alternateMet,
      underCap,
      win,
      types,
    }),
  );
}
