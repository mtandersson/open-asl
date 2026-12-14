import { COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action, type Cube } from '@asl/engine';
import { columnIndex, isMmcDef, parseHexName, type FireDeclaration, type VictoryCondition } from '@asl/rules';
import { chooseBaseline } from './baseline';
import { choosePhase2V16 } from './phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];
type Menu = readonly Action[];
type Goal = Extract<VictoryCondition, { kind: 'controlHexes' | 'exitForce' }>;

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

function participants(d: FireDeclaration, v: View) {
  const ids = new Set([...d.units, ...(d.directors ?? []), ...Object.values(d.mgHelpers ?? {})]);
  if (d.director) ids.add(d.director);
  for (const id of d.sw) {
    const loc = v.pieces?.[id]?.loc;
    if (loc?.kind === 'held') ids.add(loc.by);
  }
  return ids;
}

type Bid = { action: Action; ids: Set<string>; cell: string; surplus: number };

/** Value a root plus up to two compatible follow-ups. A participant in
 * any role consumes its slot once. Repeating a cell is not extra coverage.
 * This is a discounted set-packing estimate on the *current* menu, not
 * permission to issue a bundle. Re-plan after every actual result. */
function portfolio(bids: Bid[]): Action[] {
  const pairs = bids.map(a => bids.map(b => a.cell !== b.cell && ![...a.ids].some(id => b.ids.has(id))));
  let best = 0;
  let choices: Action[] = [];
  for (const [i, first] of bids.entries()) {
    let extra = 0;
    for (const [j, next] of bids.entries()) {
      if (!pairs[i]![j]) continue;
      let third = 0;
      for (const [k, last] of bids.entries())
        if (pairs[i]![k] && pairs[j]![k]) third = Math.max(third, last.surplus);
      extra = Math.max(extra, 0.8 * next.surplus + 0.6 * third);
    }
    const value = first.surplus + extra;
    if (value < best) continue;
    if (value > best) { best = value; choices = []; }
    choices.push(first.action);
  }
  return choices;
}

/** A counter already stationed near its assignment may not need its
 * movement slot. Compare the public quote with the value of preserving
 * that slot, including reclaims and replacing a missing gate occupant. */
function allocate(actions: Menu, v: View, g: Goal): Action[] | undefined {
  const score = v.exits[g.side] ?? { hs: 0, smc: 0 };
  const raised = (v.exits[v.side]?.hs ?? 0) * (g.kind === 'exitForce' ? g.perEnemyHsExit ?? 0 : 0);
  const gates = g.kind === 'exitForce';
  const sites = gates ? v.exitHexes : g.hexes;
  if (!sites.length) return undefined;
  const held = gates ? [] : sites.filter(h => v.control[h] === g.side);
  // Don't borrow a turn from an urgent counter-conversion, or replace
  // the incumbent's unconstrained early control policy.
  if (gates ? !g.perEnemyHsExit || (score.hs >= g.hsEquivalents + raised && score.smc >= g.smc)
      : held.length < 2 * g.atLeast / 3 || held.length >= g.atLeast) return undefined;

  const ours = new Set<string>(), anchors = new Set<string>();
  const opposing = new Map<string, { count: number; active: number; rare: number }>();
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex') continue;
    const def = COUNTERS[p.defId];
    if (!def || !(isMmcDef(def) || def.kind === 'leader')) continue;
    const h = p.loc.hex;
    if (p.side === v.side) {
      ours.add(h);
      if (!p.tags.broken && isMmcDef(def)) anchors.add(h);
    } else {
      const row = opposing.get(h) ?? { count: 0, active: 0, rare: 0 };
      row.count++;
      if (!p.tags.broken) {
        row.active++;
        if (gates && score.smc < g.smc && def.kind === 'leader') row.rare++;
      }
      opposing.set(h, row);
    }
  }
  const dist = distanceFn();
  const vacancies = gates ? sites.filter(h => !anchors.has(h)) : held.filter(h => !opposing.has(h));
  function price(id: string) {
    const p = v.pieces?.[id];
    if (!p || p.side !== v.side || p.loc.kind !== 'hex') return Infinity;
    const h = p.loc.hex;
    if (COUNTERS[p.defId]?.kind === 'leader') return 0.05;
    const restore = vacancies.some(x => dist(h, x) === 1);
    const depth = Math.min(...sites.map(x => dist(h, x)));
    if (restore) return 0.78;
    if (depth === 0) return 0.09;
    return depth === 1 ? 0.16 : 0.48;
  }

  const bids: Bid[] = [];
  const quotes = actions.filter(a => a.type === 'fire' || a.type === 'defFire').slice(0, 24);
  for (const a of quotes) {
    if (a.type !== 'fire') continue;
    const d = a.decl as FireDeclaration;
    const group = opposing.get(d.target);
    if (!group?.active || ours.has(d.target)) continue;
    const ids = participants(d, v);
    if (!ids.size) continue;
    const value = v.expectation?.(a);
    if (value === undefined) continue;
    // The quote aggregates the whole cell. Discount inactive occupants
    // and increase priority for an outstanding mandatory category.
    const influence = (group.active + 1.5 * group.rare) / group.count;
    const close = sites.some(h => dist(h, d.target) <= 1);
    let surplus = value * influence * (close ? 1.25 : 1);
    for (const id of ids) surplus -= price(id);
    if (surplus > 0) bids.push({ action: a, ids, cell: d.target, surplus });
  }
  return portfolio(bids);
}

export function choosePhase2V17E(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 17) throw Error('Unknown phase-two version: ' + version);
  const pass = view.phase === 'PFPh' && actions.find(a => a.type === 'endPhase');
  if (pass && view.expectation && actions.some(a => a.type === 'fire')) {
    const goal = view.victory.flatMap(leaves).find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
    if (goal && view.side !== goal.side) {
      const plan = allocate(actions, view, goal);
      if (plan) return plan.length ? chooseBaseline(plan, random) : pass;
    }
  }
  return choosePhase2V16(16, actions, random, view);
}
