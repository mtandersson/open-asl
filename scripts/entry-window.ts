/** S19 local whole-group ladder interpretation; not registered in shipped rulesets. */
import { Engine, buildRuleset, type RuleModule, type Decision, type QueryEnv } from '@asl/engine';
import {
  piecesModule,
  turnModule,
  sk1CoreModules,
  sk2CoreModules,
  panzerfaustModule,
  gameTurns,
} from '@asl/rules';
import { rulesetFor, staticsFor, SSR_MODULES } from '../packages/content/src/game';
import { SK_S19 } from '../packages/content/src/scenarios/skFree';
import { OFFBOARD_SETUP_DECISION, piecesToPlace } from '../packages/rules/src/sk1/scenario';
import { setTags } from '../packages/rules/src/sk1/status';
import { statics } from '../packages/rules/src/common/pieces';

export const protocol = 'offline-s19-group-window-v2';
export const defer = 'setup.deferWholeGroup';
// Narrow opt-in: exactly one due group per side, no splits, no late declaration.
function due(env: QueryEnv, d: Decision) {
  const sc = statics(env).scenario,
    s = env.state;
  const { turns, halfFinalTurn } = gameTurns(env);
  const lastOwnTurn = turns - Number(halfFinalTurn && d.owner !== sc.firstSide);
  if (s.result || s.phase !== 'RPh' || s.attacker !== d.owner || s.turn >= lastOwnTurn ||
      d.kind !== OFFBOARD_SETUP_DECISION || s.decisions.at(-1)?.id !== d.id)
    return [];
  const units = piecesToPlace(env, d);
  const force = units[0]?.tags['force'];
  if (typeof force !== 'number' || units.some((x) => x.tags['force'] !== force)) return [];
  const f = sc.forces[force];
  if (
    !f ||
    f.side !== d.owner ||
    f.setup.kind !== 'enter' ||
    f.setup.turn !== 1 ||
    f.setup.appear ||
    f.setup.provisional
  )
    return [];
  if (f.units.reduce((n, u) => n + u.count, 0) !== units.length) return [];
  return units;
}
const rule: RuleModule = {
  id: protocol,
  version: '3',
  requires: ['sk1.scenario'],
  install(r) {
    // A confirmed exit following arrival is not an unentered reinforcement.
    // In this module only, retire its deadline after the exit reducer runs.
    r.on<{ unit: string; side: string; vp: number }>({
      id: protocol + '.arrived-and-exited',
      event: 'sk1.exited',
      handler(ctx, event) {
        const p = ctx.state.pieces[event.payload.unit];
        if (
          p &&
          p.side === event.payload.side &&
          p.loc.kind === 'offboard' &&
          p.loc.edge === 'exited' &&
          p.tags['entryTurn'] === ctx.state.turn
        )
          setTags(ctx, p.id, { entryTurn: null });
      },
    });
    r.action({
      type: defer,
      decisionKinds: [OFFBOARD_SETUP_DECISION],
      legal(env, d) {
        return due(env, d).length ? [{ type: defer }] : [];
      },
      validate(env, a, d) {
        if (Object.keys(a).some((k) => !['type', 'side', 'decisionId'].includes(k)))
          return 'No subset, placements or turn override allowed';
        return due(env, d).length ? null : 'No eligible group or future entry turn';
      },
      resolve(ctx, _a, d) {
        for (const p of due(ctx, d)) setTags(ctx, p.id, { entryTurn: ctx.state.turn + 1 });
        ctx.popDecision();
      },
    });
  },
};
export function windowEngine() {
  const scenario = structuredClone(SK_S19);
  const current = rulesetFor(scenario);
  const pool = [
    piecesModule,
    turnModule,
    ...sk1CoreModules,
    ...sk2CoreModules,
    panzerfaustModule,
    ...Object.values(SSR_MODULES),
  ];
  const modules = current.modules.map((m) => {
    const found = pool.find((x) => x.id === m.id && x.version === m.version);
    if (!found) throw Error('Unsupported module ' + m.id);
    return found;
  });
  if (buildRuleset(current.id, modules).versionHash !== current.versionHash)
    throw Error('Base module drift');
  const rules = buildRuleset(protocol, [...modules, rule]);
  return new Engine(rules, staticsFor(scenario, { los: 'pixel' }));
}

/** Fixture only; the runner supplies its own labels. */
export function experimentalS19() {
  const scenario=SK_S19, engine=windowEngine();
  const state = engine.createGame({
    scenarioId: scenario.id,
    sides: scenario.sides.map((s) => s.side),
    attacker: scenario.firstSide,
    seed: 's19-cc7-regression',
  }).state;
  return { engine, state };
}
