import { COUNTERS, staticsFor } from '@asl/content';
import type { Action } from '@asl/engine';
import { forcePieceIds, isMmcDef, type ScenarioDef, type VictoryCondition } from '@asl/rules';
import { proposePhase2 } from './phase2';
import { choosePhase2V16 } from './phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];
type Slot = { off: string; entry: string; cost: number };

function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}

/** The usual setup scorer looks for cells on the victory condition itself.
 * For a repeated exit, the actual endpoints live in the public exit rules.
 * Work backwards once over the printed map. This estimates arrival cost,
 * not move legality; no current pieces, hidden state or rolls are consulted. */
function arrival(scenario: ScenarioDef, gates: string[]) {
  const { map, terrain } = staticsFor(scenario, { los: 'grid' });
  const price = (from: string, to: string) => {
    const cell = map.hex(to);
    if (!cell) return Infinity;
    const cost = terrain[cell.terrain]?.mf ?? Infinity;
    return Number.isFinite(cost) && map.roadHexside?.(from, to) ? 1 : cost;
  };
  const queue = gates.filter(h => map.hex(h));
  const remaining = new Map(queue.map(h => [h, 0]));
  for (let i = 0; i < queue.length; i++) {
    const to = queue[i]!;
    for (const from of map.neighbors(to)) {
      const next = remaining.get(to)! + price(from, to);
      if (next >= (remaining.get(from) ?? Infinity)) continue;
      remaining.set(from, next);
      queue.push(from);
    }
  }
  return (edge: string, allowed: readonly string[]): Slot[] => {
    const entries = new Set(map.edge(edge).filter(h => allowed.includes(h)));
    const slots: Slot[] = [];
    for (const { id: off } of map.offboard(edge)) {
      const options = map.offboardNeighbors(off).onboard.filter(h => entries.has(h))
        .map(entry => ({ off, entry, cost: price(off, entry) + (remaining.get(entry) ?? Infinity) }))
        .filter(o => Number.isFinite(o.cost)).sort((a, b) => a.cost - b.cost);
      if (options[0]) slots.push(options[0]);
    }
    return slots.sort((a, b) => a.cost - b.cost);
  };
}

/** A faster pair need not also take the shortest path. Give ordinary
 * counters first choice of distinct entry slots and offset the pairs by
 * their estimated two-turn movement bonus. Spread the mandatory secondary
 * category across separate stacks, each partnered with one primary piece. */
export function proposePhase2V17F(base: Action, actor: string, scenario: ScenarioDef): Action | undefined {
  if (base.type !== 'setup.offboard') return proposePhase2(base, actor, scenario);
  const goal = scenario.victory.flatMap(leaves).find(g => g.kind === 'exitForce');
  const gates = scenario.exits?.filter(e => e.side === actor).flatMap(e => e.hexes ?? []) ?? [];
  if (!goal || goal.side !== actor || !goal.smc || !gates.length || base.sw || !base.placements)
    return undefined;
  const slotsFor = arrival(scenario, gates);
  const locations: Record<string, string> = {};
  const initial = base.placements as Record<string, string>;
  const occupied = new Set<string>(), lanes = new Set<string>();
  for (const [fi, f] of scenario.forces.entries()) {
    if (f.side !== actor || f.setup.kind !== 'enter') continue;
    const main: string[] = [], helpers: string[] = [];
    for (const [i, u] of f.units.entries()) {
      const def = COUNTERS[u.def];
      if (!def || (!isMmcDef(def) && def.kind !== 'leader')) return undefined;
      (isMmcDef(def) ? main : helpers).push(...forcePieceIds(actor, fi, i, u.def, u.count));
    }
    const ids = [...main, ...helpers];
    if (!ids.some(id => initial[id])) continue;
    if (!ids.every(id => initial[id]) || helpers.length > main.length || !f.setup.hexes?.length ||
        f.setup.appear || f.setup.provisional || f.setup.mfSpent) return undefined;
    const slots = slotsFor(f.setup.edge, f.setup.hexes);
    if (!slots.length) return undefined;
    const solo = main.length - helpers.length;
    const fast = slots[0]!.cost + 2 * Math.min(2, scenario.turns - f.setup.turn + 1);
    for (const [i, id] of main.entries()) {
      const helper = i >= solo ? helpers[i - solo] : undefined;
      const candidates = slots.filter(s => !occupied.has(s.off));
      const loss = (s: Slot) => helper ? Math.abs(s.cost - fast) : s.cost;
      candidates.sort((a, b) => Number(lanes.has(a.entry)) - Number(lanes.has(b.entry)) ||
        loss(a) - loss(b));
      const slot = candidates[0];
      if (!slot) return undefined;
      occupied.add(slot.off);
      lanes.add(slot.entry);
      locations[id] = slot.off;
      if (helper) locations[helper] = slot.off;
    }
  }
  if (!occupied.size || Object.keys(locations).length !== Object.keys(initial).length) return undefined;
  return { ...base, placements: locations };
}

export function choosePhase2V17F(version: number, actions: readonly Action[], random: () => number,
  view: View): Action {
  if (version !== 17) throw Error('Unknown phase-two version: ' + version);
  // As for setup.place, the caller appends the checked manual layout last.
  if (actions.length > 1 && actions.every(a => a.type === 'setup.offboard'))
    return actions[actions.length - 1]!;
  return choosePhase2V16(16, actions, random, view);
}
