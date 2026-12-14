import { COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action } from '@asl/engine';
import { columnIndex, forcePieceIds, isMmcDef, OPEN_STACK_LIMIT, parseHexName,
  type ScenarioDef, type VictoryCondition } from '@asl/rules';
import { proposePhase2 } from './phase2';
import { choosePhase2V16 } from './phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];
type Slot = { id: string; kind: string; value: number };

function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}

function point(h: string) {
  const x = parseHexName(h);
  return x && offsetToCube({ col: columnIndex(x.col), row: x.row }, 'odd-q');
}

/** Keep the incumbent's geometry and optimise which counters occupy its
 * slots. Only handle a complete, unconstrained, single public area. The
 * caller still validates the entire proposed layout exactly once. */
export function proposePhase2V17C(base: Action, actor: string, scenario: ScenarioDef): Action | undefined {
  const seed = proposePhase2(base, actor, scenario);
  if (!seed || base.sw) return seed;
  const forces = scenario.forces.filter(f => f.side === actor);
  const force = forces[0];
  if (!force || forces.length !== 1 || force.setup.kind !== 'area' ||
      force.setup.constraints?.length) return seed;
  const goal = scenario.victory.flatMap(leaves).find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
  if (!goal) return seed;
  const slots = { ...(seed.placements as Record<string, string>) };
  const main: Slot[] = [], helpers: Slot[] = [];
  const fi = scenario.forces.indexOf(force);
  for (const [i, unit] of force.units.entries()) {
    const def = COUNTERS[unit.def];
    if (!def) return seed;
    for (const id of forcePieceIds(actor, fi, i, unit.def, unit.count)) {
      if (!slots[id]) return seed;
      if (isMmcDef(def)) {
        const value = def.morale + def.brokenMorale + 3 * (unit.withSw?.length ?? 0);
        main.push({ id, kind: def.kind, value });
      } else if (def.kind === 'leader') {
        helpers.push({ id, kind: def.kind, value: def.morale - 3 * def.leadership });
      } else return seed;
    }
  }
  if (!main.length || main.length + helpers.length !== Object.keys(slots).length) return seed;
  const sites = new Set(scenario.exits?.filter(e => e.side === actor).flatMap(e => e.hexes ?? []) ?? []);
  const converters = new Set<string>();
  if (goal.kind === 'exitForce' && goal.side !== actor && goal.perEnemyHsExit && sites.size) {
    // L16 converts surplus above two stacks per gate. Equal-sized tokens
    // are worth the same at conversion but NOT if kept on the board.
    let spare = main.reduce((n, p) => n + (p.kind === 'squad' ? 2 : 1), 0)
      - 4 * OPEN_STACK_LIMIT.se * sites.size;
    for (const p of main) {
      if (!sites.has(slots[p.id]!) || converters.has(p.id)) continue;
      const weight = p.kind === 'squad' ? 2 : 1;
      if (weight > spare) continue;
      const other = main.filter(q => q.kind === p.kind && !sites.has(slots[q.id]!) &&
        q.value < p.value && !converters.has(q.id)).sort((a, b) => a.value - b.value)[0];
      if (other) [slots[p.id], slots[other.id]] = [slots[other.id]!, slots[p.id]!];
      converters.add(other?.id ?? p.id);
      spare -= weight;
    }
  }

  // Put each unpaired helper where it adds the most *distinct* recipients.
  // A directly paired counter has full credit; a nearby one is discounted.
  // Never count a designated converter as future demand for a helper.
  const demand = main.filter(p => !converters.has(p.id));
  const places = [...new Set(demand.map(p => slots[p.id]!))];
  const points = new Map(places.map(h => [h, point(h)]));
  const support = (h: string, p: Slot) => {
    const a = points.get(h), b = points.get(slots[p.id]!);
    return a && b ? 1 / (1 + 3 * cubeDistance(a, b) ** 2) : 0;
  };
  const served = new Map<string, number>();
  const paired = new Set<string>();
  function pair(h: string) {
    paired.add(h);
    for (const p of demand) served.set(p.id, Math.max(served.get(p.id) ?? 0, support(h, p)));
  }
  const assign: Slot[] = [];
  for (const helper of helpers.sort((a, b) => b.value - a.value)) {
    const at = slots[helper.id]!;
    if (points.has(at) && !paired.has(at)) pair(at);
    else assign.push(helper);
  }
  for (const helper of assign) {
    const gain = (h: string) => demand.reduce((sum, p) =>
      sum + p.value * Math.max(0, support(h, p) - (served.get(p.id) ?? 0)), 0);
    const best = places.filter(h => !paired.has(h)).sort((a, b) => gain(b) - gain(a))[0];
    if (!best) return seed;
    slots[helper.id] = best;
    pair(best);
  }
  return { ...seed, placements: slots };
}

export function choosePhase2V17C(version: number, actions: readonly Action[], random: () => number,
  view: View): Action {
  if (version !== 17) throw Error('Unknown phase-two version: ' + version);
  // Setup is the only change. Ordinary decisions use the exact frozen policy.
  return choosePhase2V16(16, actions, random, view);
}
