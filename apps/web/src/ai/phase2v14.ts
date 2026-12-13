import { COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action, type Cube } from '@asl/engine';
import { columnIndex, isMmcDef, parseHexName, type FireDeclaration, type VictoryCondition } from '@asl/rules';
import { choosePhase2V13 } from './phase2v13';

type View = Parameters<typeof choosePhase2V13>[3];
type Menu = readonly Action[];
type Goal<K extends VictoryCondition['kind']> = Extract<VictoryCondition, { kind: K }>;

function leaves(v: VictoryCondition): VictoryCondition[] {
  return v.kind === 'all' || v.kind === 'any' ? v.of.flatMap(leaves) : [v];
}

function distances() {
  const points = new Map<string, Cube>();
  const point = (h: string) => {
    if (!points.has(h)) {
      const p = parseHexName(h);
      if (p) points.set(h, offsetToCube({ col: columnIndex(p.col), row: p.row }, 'odd-q'));
    }
    return points.get(h);
  };
  return (a: string, b: string) => {
    const x = point(a), y = point(b);
    return x && y ? cubeDistance(x, y) : Infinity;
  };
}

/** A relaxed next phase: each available counter can collect at most one
 * more adjacent point, and no point can be counted twice. */
function matching(edges: readonly string[][], taken?: string) {
  const owner = new Map<string, number>();
  function visit(i: number, seen: Set<string>): boolean {
    for (const h of edges[i]!) {
      if (h === taken || seen.has(h)) continue;
      seen.add(h);
      const old = owner.get(h);
      if (old === undefined || visit(old, seen)) {
        owner.set(h, i);
        return true;
      }
    }
    return false;
  }
  for (let i = 0; i < edges.length; i++) visit(i, new Set());
  return owner.size;
}

/** Two-stage collection: project each legal scoring step, then estimate
 * the distinct continuations it leaves the whole side. This is not a rules
 * simulation: intervening rolls, costs and future legal menus can differ. */
function collect(actions: Menu, v: View, g: Goal<'controlHexes'>): Menu {
  if (v.met || v.side !== g.side || v.turns - v.turn > 2 || !v.moving.length) return actions;
  const open = new Set(g.hexes.filter(h => v.control[h] !== g.side));
  const short = g.atLeast - (g.hexes.length - open.size);
  if (short < 2) return actions;
  const ready = new Map<string, string>();
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex') continue;
    const def = COUNTERS[p.defId];
    if (!def) continue;
    if (p.side !== v.side) {
      // Even a broken opposing counter can prevent a new claim.
      if (isMmcDef(def) || def.kind === 'leader') open.delete(p.loc.hex);
    } else if (isMmcDef(def) && !p.tags.broken && !p.tags.pinned && !p.tags.advanced) {
      ready.set(p.id, p.loc.hex);
    }
  }
  const steps = actions.filter(a => a.type === 'move.step' && open.has(String(a.to)));
  if (!steps.length || !v.moving.some(id => ready.has(id))) return actions;
  const dist = distances();
  const adjacent = (from: string) => [...open].filter(h => dist(from, h) === 1);
  const counters = [...ready.keys()];
  const rows = counters.map(id => adjacent(ready.get(id)!));
  const waiting = Math.min(short, matching(rows));
  if (waiting >= short) return actions;
  const options = new Map<Action, number>();
  for (const a of steps) {
    const ids: readonly string[] = Array.isArray(a.units) ? a.units : v.moving;
    if (!ids.some(id => ready.has(id))) continue;
    const h = String(a.to);
    const next = adjacent(h);
    const after = rows.map((row, i) => ids.includes(counters[i]!) ? next : row);
    options.set(a, Math.min(short, 1 + matching(after, h)));
  }
  const best = Math.max(waiting, ...options.values());
  // Avoid changing a route just for an equal count, or a lone early point.
  if (best <= Math.max(1, waiting)) return actions;
  return steps.filter(a => options.get(a) === best);
}

/** Price a mandatory category by its shortfall, available substitutes and
 * proximity to a shared scoring site. Never infer a mover from co-location:
 * in a response window only the IDs in the public moving stack count. */
function scarcity(v: View, goal: Goal<'exitForce'>): View {
  const missing = goal.smc - (v.exits[goal.side]?.smc ?? 0);
  const estimate = v.expectation;
  if (!estimate || v.side === goal.side || missing <= 0 ||
      !goal.perEnemyHsExit || !v.exitHexes.length) return v;
  const movers = new Set(v.moving);
  const allies = new Set<string>();
  const scarce = new Set<string>();
  const moving = new Set<string>();
  let count = 0;
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex') continue;
    if (p.side === v.side) allies.add(p.loc.hex);
    if (p.side !== goal.side || p.tags.broken || COUNTERS[p.defId]?.kind !== 'leader') continue;
    count++;
    scarce.add(p.loc.hex);
    if (movers.has(p.id)) moving.add(p.loc.hex);
  }
  if (!count) return v;
  const dist = distances();
  const pressure = (1 + Math.min(1, missing / count)) * (1 + v.turn / Math.max(1, v.turns));
  return { ...v, expectation(a) {
    const raw = estimate(a);
    if (raw === undefined || (a.type !== 'fire' && a.type !== 'defFire')) return raw;
    const h = (a.decl as FireDeclaration).target;
    if (a.type === 'defFire' ? !moving.has(h) : !scarce.has(h) || allies.has(h)) return raw;
    const steps = Math.min(...v.exitHexes.map(g => dist(h, g)));
    return steps > 4 ? raw : raw * (1 + pressure / (1 + 0.5 * steps));
  } };
}

/** Same public menu and setup for every board. Look ahead to the next
 * scoring window, then use the existing ranker for unresolved choices. */
export function choosePhase2V14(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 14) throw Error('Unknown phase-two version: ' + version);
  let menu = actions, v = view;
  if (actions.length > 1) {
    const goal = view.victory.flatMap(leaves).find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
    if (goal?.kind === 'controlHexes' && view.phase === 'MPh' && actions.some(a => a.type === 'move.step'))
      menu = collect(actions, view, goal);
    if (goal?.kind === 'exitForce' && actions.some(a => a.type === 'defFire' || a.type === 'fire'))
      v = scarcity(view, goal);
  }
  return choosePhase2V13(13, menu, random, v);
}
