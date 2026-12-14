import { boardHexes, COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action, type Cube } from '@asl/engine';
import { columnIndex, isMmcDef, parseHexName, SK1_TERRAIN, type VictoryCondition } from '@asl/rules';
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

function mass(v: View, id: string) {
  const d = COUNTERS[v.pieces?.[id]?.defId ?? ''];
  return d && isMmcDef(d) ? d.kind === 'squad' ? 2 : 1 : 0;
}
function helper(v: View, id: string) {
  return COUNTERS[v.pieces?.[id]?.defId ?? '']?.kind === 'leader';
}

/** Project a legal movement decision into an abstract next scoring
 * window. Compare two outcomes: best continuation survives, or that
 * destination disappears and we must use a distinct fallback. All
 * hypothetical continuations are estimates; only a root is returned. */
function search(actions: Menu, v: View, goal: Goal): Menu {
  const origin = v.current;
  const wait = actions.find(a => a.type === 'move.end');
  if (!origin || !wait || !v.allHexes.includes(origin) || actions.some(a => a.type === 'move.exit'))
    return actions;
  const exit = goal.kind === 'exitForce';
  const sites = new Set(exit ? v.exitHexes : goal.hexes.filter(h => v.control[h] !== goal.side));
  const deficit = exit ? 1 : goal.atLeast - (goal.hexes.length - sites.size);
  if (!sites.size || deficit <= 0 || (exit && sites.has(origin))) return actions;
  const missing = exit && goal.smc > (v.exits[v.side]?.smc ?? 0);
  const moves = new Set(v.moving);
  if (![...moves].some(id => mass(v, id) || (missing && helper(v, id)))) return actions;
  const blocked = new Set<string>();
  const other: string[] = [], own: string[] = [];
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex' || moves.has(p.id) || (!mass(v, p.id) && !helper(v, p.id))) continue;
    if (p.side !== v.side) blocked.add(p.loc.hex);
    if (!p.tags.broken && mass(v, p.id)) (p.side === v.side ? own : other).push(p.loc.hex);
  }
  for (const h of blocked) sites.delete(h);
  const dist = distanceFn();
  const near = [...sites].filter(h => dist(origin, h) <= 2);
  if (!near.length) return actions;
  const terrain = boardHexes(v.board);
  const risk = new Map<string, number>();
  const price = (h: string) => {
    if (!risk.has(h)) {
      const pressure = other.filter(x => dist(h, x) <= 1).length;
      const bonus = SK1_TERRAIN[terrain[h]?.terrain ?? '']?.tem ?? 0;
      const reserve = own.filter(x => dist(h, x) <= 1).length;
      risk.set(h, Math.min(7, Math.max(0, 3 * pressure - bonus - Math.min(2, reserve))));
    }
    return risk.get(h)!;
  };
  const last = v.turn >= v.turns;
  const urgency = last ? 1 : Math.min(1, deficit / (2 * Math.max(1, v.turns - v.turn)));
  const vulnerable = missing && v.moving.some(id => helper(v, id));
  let best = -Infinity;
  const winners: Action[] = [];
  for (const a of actions) {
    if (a !== wait && a.type !== 'move.step') continue;
    const h = a === wait ? origin : String(a.to);
    if (blocked.has(h) || !v.allHexes.includes(h)) continue;
    const hit = a !== wait && sites.has(h);
    const now = hit && !exit ? 1 : 0;
    const futures: number[] = [];
    if (now < deficit) {
      // Exit requires a step *from* a gate. Just reaching one in the
      // projected advance phase has no conversion value on the final turn.
      if (exit && hit) futures.push(14);
      else for (const g of near) {
        if (dist(h, g) !== 1 || (exit && last)) continue;
        const alternatives = own.filter(x => dist(x, g) === 1).length;
        const duplicate = exit ? 0 : Math.min(3, 1.5 * alternatives);
        futures.push((exit ? 6 : 12) - 0.5 * price(g) - duplicate);
      }
    }
    if (!now && !futures.length) continue;
    futures.sort((a, b) => b - a);
    const optimistic = futures[0] ?? 0;
    const fallback = futures[1] ?? 0;
    const forecast = optimistic - (0.32 - 0.2 * urgency) * (optimistic - fallback);
    // Waiting may allow the same point in the advance phase without
    // risking this step. More urgent deficits justify the less robust line.
    const toll = a === wait ? 0 : (vulnerable ? 1.75 : 1) * price(h) + 0.2;
    const value = 12 * now + forecast - toll - (!exit && own.includes(h) ? 1 : 0);
    if (value < best) continue;
    if (value > best) { best = value; winners.length = 0; }
    winners.push(a);
  }
  return winners.length && best > 0 ? winners : actions;
}

/** If the repeatable destination was contested after all, entering it
 * alone cannot score this phase. Keep the missing category available,
 * re-evaluating if ordinary partners can enter first. */
function reserve(actions: Menu, v: View, goal: Goal): Menu {
  if (goal.kind !== 'exitForce' || goal.smc <= (v.exits[v.side]?.smc ?? 0) ||
      !actions.some(a => a.type === 'endPhase')) return actions;
  const contested = new Set<string>(), paired = new Set<string>();
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex' || !v.exitHexes.includes(p.loc.hex) || p.tags.broken || !mass(v, p.id))
      continue;
    (p.side === v.side ? paired : contested).add(p.loc.hex);
  }
  if (!contested.size) return actions;
  return actions.filter(a => {
    if (a.type !== 'advance' || !Array.isArray(a.units) || !contested.has(String(a.to)) ||
        paired.has(String(a.to))) return true;
    return a.units.some(id => mass(v, id)) || !a.units.some(id => helper(v, id));
  });
}

export function choosePhase2V17D(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 17) throw Error('Unknown phase-two version: ' + version);
  let menu = actions;
  if (!view.met && actions.length > 1 && (view.phase === 'MPh' || view.phase === 'APh') &&
      actions.some(a => a.type === 'move.step' || a.type === 'advance')) {
    const goal = view.victory.flatMap(leaves).find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
    if (goal?.side === view.side)
      menu = view.phase === 'MPh' ? search(actions, view, goal) : reserve(actions, view, goal);
  }
  return choosePhase2V16(16, menu, random, view);
}
