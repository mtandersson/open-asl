import { COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action, type Cube } from '@asl/engine';
import { columnIndex, isMmcDef, parseHexName, type FireDeclaration, type VictoryCondition } from '@asl/rules';
import { choosePhase2V14B } from './phase2v14b';

type View = Parameters<typeof choosePhase2V14B>[3];
type Menu = readonly Action[];

function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}

function distanceFn() {
  const cells = new Map<string, Cube>();
  const point = (h: string) => {
    if (!cells.has(h)) {
      const p = parseHexName(h);
      if (p) cells.set(h, offsetToCube({ col: columnIndex(p.col), row: p.row }, 'odd-q'));
    }
    return cells.get(h);
  };
  return (a: string, b: string) => {
    const x = point(a), y = point(b);
    return x && y ? cubeDistance(x, y) : Infinity;
  };
}

// A menu entry can commit the same counter in several roles. Charge its
// mobility only once, including a holder who isn't listed in d.units.
function participants(d: FireDeclaration, v: View) {
  const ids = new Set([...d.units, ...(d.directors ?? []), ...Object.values(d.mgHelpers ?? {})]);
  if (d.director) ids.add(d.director);
  for (const id of d.sw) {
    const loc = v.pieces?.[id]?.loc;
    if (loc?.kind === 'held') ids.add(loc.by);
  }
  return ids;
}

/** Value the option to move later. Spend it when a visible blocker near
 * a scoring cell makes a roll worthwhile; leave the last turn to the
 * incumbent's terminal logic. These are estimates, not simulated outcomes. */
function preparation(menu: Menu, v: View): Menu {
  if (v.phase !== 'PFPh' || !v.expectation || v.turn >= v.turns) return menu;
  const goal = v.victory.flatMap(leaves).find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
  if (!goal || goal.side !== v.side) return menu;
  const sites = goal.kind === 'controlHexes' ? goal.hexes.filter(h => v.control[h] !== v.side) : v.exitHexes;
  if (!sites.length || (goal.kind === 'controlHexes' && goal.hexes.length - sites.length >= goal.atLeast))
    return menu;
  const occupied = new Set<string>(), active = new Set<string>();
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.side === v.side || p.loc.kind !== 'hex') continue;
    const def = COUNTERS[p.defId];
    if (!def || (!isMmcDef(def) && def.kind !== 'leader')) continue;
    occupied.add(p.loc.hex);
    if (!p.tags.broken) active.add(p.loc.hex);
  }
  if (!active.size) return menu;
  const free = sites.filter(h => !occupied.has(h));
  const dist = distanceFn();
  const urgent = goal.kind === 'exitForce' && goal.smc > (v.exits[v.side]?.smc ?? 0);
  const cost = new Map<string, number>();
  function price(id: string) {
    if (!cost.has(id)) {
      const p = v.pieces?.[id];
      const loc = p?.loc;
      const leader = p && COUNTERS[p.defId]?.kind === 'leader';
      const nearby = loc?.kind === 'hex' && free.some(h => dist(loc.hex, h) <= 1);
      const base = leader ? (urgent ? 1 : 0.1) : 0.42;
      cost.set(id, base * (nearby ? 2 : 1) * (1 + 0.5 * v.turn / Math.max(1, v.turns)));
    }
    return cost.get(id)!;
  }
  let best = 0;
  const winners: Action[] = [];
  for (const a of menu) {
    if (a.type !== 'fire') continue;
    const d = a.decl as FireDeclaration;
    if (!active.has(d.target) || !sites.some(h => dist(h, d.target) <= 1)) continue;
    const value = v.expectation(a);
    if (value === undefined) continue;
    const ids = participants(d, v);
    if (!ids.size) continue;
    let bid = value * (sites.includes(d.target) ? 1.25 : 1);
    for (const id of ids) bid -= price(id);
    if (bid <= 0 || bid < best) continue;
    if (bid > best) { best = bid; winners.length = 0; }
    winners.push(a);
  }
  return winners.length ? winners : menu;
}

/** Ordinary odds sum impacts on every counter in the cell, including
 * friendly ones (fireTargetsAt). Don't reward that sum in a mixed cell.
 * A movement response is a different menu with a specific moving stack. */
export function choosePhase2V15(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 15) throw Error('Unknown phase-two version: ' + version);
  if (!actions.some(a => a.type === 'endPhase') || !actions.some(a => a.type === 'fire'))
    return choosePhase2V14B(14, actions, random, view);
  const ours = new Set<string>();
  for (const p of Object.values(view.pieces ?? {})) {
    if (p.side !== view.side || p.loc.kind !== 'hex') continue;
    const def = COUNTERS[p.defId];
    if (def && (isMmcDef(def) || def.kind === 'leader')) ours.add(p.loc.hex);
  }
  const clean = actions.filter(a => a.type !== 'fire' || !ours.has((a.decl as FireDeclaration).target));
  // Filtering the menu must never extend the original odds window, and
  // the fallback ranker may reuse estimates without spending them twice.
  const quoted = new Set(actions.filter(a => a.type === 'fire' || a.type === 'defFire').slice(0, 24));
  const values = new Map<Action, number | undefined>();
  const v: View = { ...view, expectation(a) {
    if (!quoted.has(a)) return undefined;
    if (!values.has(a)) values.set(a, view.expectation?.(a));
    return values.get(a);
  } };
  return choosePhase2V14B(14, preparation(clean, v), random, v);
}
