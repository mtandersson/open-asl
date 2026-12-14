import { COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action } from '@asl/engine';
import { columnIndex, isMmcDef, OPEN_STACK_LIMIT, parseHexName, type VictoryCondition } from '@asl/rules';
import { choosePhase2V16 } from './phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];
type Menu = readonly Action[];
type Goal<K extends VictoryCondition['kind']> = Extract<VictoryCondition, { kind: K }>;

function leaves(vc: VictoryCondition): VictoryCondition[] {
  return vc.kind === 'all' || vc.kind === 'any' ? vc.of.flatMap(leaves) : [vc];
}

function mass(v: View, id: string) {
  const d = COUNTERS[v.pieces?.[id]?.defId ?? ''];
  return !d || !isMmcDef(d) ? 0 : d.kind === 'squad' ? 2 : 1;
}

// A recapture changes the score even if it is nowhere near the rival's
// current pieces. Count distinct reclaims, not the number of menu entries.
function recapture(menu: Menu, v: View, goal: Goal<'controlHexes'>,
  rules: readonly VictoryCondition[]): Menu {
  const open = new Set(goal.hexes.filter(h => v.control[h] === goal.side));
  if (!open.size) return menu;
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.side !== v.side && p.loc.kind === 'hex' &&
        (mass(v, p.id) || COUNTERS[p.defId]?.kind === 'leader')) open.delete(p.loc.hex);
  }
  // The incumbent also protects the last marker on an alternate route.
  // Never pre-filter away that option for a claim outside its area.
  for (const g of rules) if (g.kind === 'noGoodOrderEnemyIn' && g.side === goal.side)
    for (const h of open) if (!g.hexes.includes(h)) open.delete(h);

  const edges = new Map<string, Action[]>();
  for (const a of menu) {
    if (a.type !== 'advance' || !Array.isArray(a.units) || a.units.length !== 1 ||
        typeof a.to !== 'string' || !open.has(a.to)) continue;
    const id = String(a.units[0]), p = v.pieces?.[id];
    if (!p || p.side !== v.side || p.loc.kind !== 'hex' || !mass(v, id) || p.tags.broken) continue;
    edges.set(id, [...(edges.get(id) ?? []), a]);
  }
  const slots = new Map<string, { id: string; move: Action }>();
  function assign(id: string, seen: Set<string>): boolean {
    for (const move of edges.get(id) ?? []) {
      const h = String(move.to);
      if (seen.has(h)) continue;
      seen.add(h);
      const old = slots.get(h);
      if (!old || assign(old.id, seen)) {
        slots.set(h, { id, move });
        return true;
      }
    }
    return false;
  }
  for (const id of edges.keys()) assign(id, new Set());
  return slots.size ? [...slots.values()].map(s => s.move) : menu;
}

function adjacent(a: string, b: string) {
  const x = parseHexName(a), y = parseHexName(b);
  return x && y && cubeDistance(offsetToCube({ col: columnIndex(x.col), row: x.row }, 'odd-q'),
    offsetToCube({ col: columnIndex(y.col), row: y.row }, 'odd-q')) === 1;
}

/** Preserve the spread around a repeatable scoring cell until there's a
 * concrete contest. Then its *additional* occupants matter: a collection
 * of distinct neighbouring slots is no substitute for the scoring slot.
 * All counts use public pieces, never an assumed opponent action. */
function contest(menu: Menu, v: View, goal: Goal<'exitForce'>): Menu {
  if (!goal.perEnemyHsExit || !v.exitHexes.length) return menu;
  const rival = v.exits[goal.side] ?? { hs: 0, smc: 0 };
  const threshold = goal.hsEquivalents + goal.perEnemyHsExit * (v.exits[v.side]?.hs ?? 0);
  // If the rival already qualifies, preserve immediate counter-conversions.
  if (rival.hs >= threshold && rival.smc >= goal.smc) return menu;
  const own = new Map<string, number>();
  const other: { h: string; count: number }[] = [];
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex' || p.tags.broken) continue;
    const h = p.loc.hex;
    const n = mass(v, p.id);
    if (p.side === v.side) own.set(h, (own.get(h) ?? 0) + n);
    else if (p.side === goal.side && (n || COUNTERS[p.defId]?.kind === 'leader'))
      other.push({ h, count: n || 1 });
  }
  const needs = new Map<string, number>();
  const gates = new Set(v.exitHexes);
  for (const g of gates) {
    let present = 0, near = 0;
    for (const x of other) {
      if (x.h === g) present += x.count;
      else if (adjacent(x.h, g)) near += x.count;
    }
    // A nearby queue is less urgent than an already occupied cell.
    if (!present && near < 2) continue;
    const desired = Math.min(2 * OPEN_STACK_LIMIT.se, present + 2 + Math.floor(near / 2));
    const gap = desired - (own.get(g) ?? 0);
    if (gap > 0) needs.set(g, gap);
  }
  if (!needs.size) return menu;
  let best = 0;
  const choices: Action[] = [];
  for (const a of menu) {
    if (a.type !== 'advance' || !Array.isArray(a.units) || a.units.length !== 1) continue;
    const id = String(a.units[0]), p = v.pieces?.[id];
    if (!p || p.side !== v.side || p.tags.broken || p.loc.kind !== 'hex' || gates.has(p.loc.hex)) continue;
    const need = needs.get(String(a.to));
    const amount = mass(v, id);
    if (!need || !amount) continue;
    // Prefer a source which still has another scoring piece afterwards.
    const extra = (own.get(p.loc.hex) ?? 0) > amount;
    const score = 4 * Math.min(need, amount) + (extra ? 2 : 0) - Math.max(0, amount - need);
    if (score < best) continue;
    if (score > best) { best = score; choices.length = 0; }
    choices.push(a);
  }
  return choices.length ? choices : menu;
}

export function choosePhase2V17(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 17) throw Error('Unknown phase-two version: ' + version);
  let menu = actions;
  if (view.phase === 'APh' && actions.some(a => a.type === 'advance') &&
      actions.some(a => a.type === 'endPhase')) {
    const rules = view.victory.flatMap(leaves);
    const goal = rules.find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
    if (goal && goal.side !== view.side)
      menu = goal.kind === 'controlHexes' ? recapture(actions, view, goal, rules) :
        contest(actions, view, goal);
  }
  return choosePhase2V16(16, menu, random, view);
}
