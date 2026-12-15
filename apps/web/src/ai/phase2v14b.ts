import { COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action, type Cube } from '@asl/engine';
import { columnIndex, isMmcDef, OPEN_STACK_LIMIT, parseHexName, type VictoryCondition } from '@asl/rules';
import { choosePhase2 } from './phase2';
import { choosePhase2V13 } from './phase2v13';

type Menu = readonly Action[];
type View = Parameters<typeof choosePhase2V13>[3] & {
  /** Optional diagnostic witness: no menu or choice is changed here. */
  observeNonurgentExitCover?: (before: Menu, after: Menu) => void;
};
type Goal<K extends VictoryCondition['kind']> = Extract<VictoryCondition, { kind: K }>;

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
  const def = COUNTERS[v.pieces?.[id]?.defId ?? ''];
  return !def || !isMmcDef(def) ? 0 : def.kind === 'squad' ? 2 : 1;
}

// Give a scarce, shared point to the less flexible claimant first. We only
// order legal single activations, not speculative moves to the point itself.
function constrained(actions: Menu, v: View, goal: Goal<'controlHexes'>): Menu {
  if (v.met || v.side !== goal.side) return actions;
  const open = new Set(goal.hexes.filter(h => v.control[h] !== goal.side));
  if (goal.hexes.length - open.size >= goal.atLeast) return actions;
  v.boardRules?.blocked.forEach(h => open.delete(h));
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.side !== v.side && p.loc.kind === 'hex' &&
        (mass(v, p.id) || COUNTERS[p.defId]?.kind === 'leader')) open.delete(p.loc.hex);
  }
  const dist = distanceFn();
  const flexible = new Set<string>();
  const sole = new Map<Action, string>();
  for (const a of actions) {
    if (a.type !== 'move.start' || !Array.isArray(a.units) || a.units.length !== 1) continue;
    const id = String(a.units[0]), p = v.pieces?.[id];
    if (!p || p.loc.kind !== 'hex' || !mass(v, id)) continue;
    const from = p.loc.hex;
    const near = [...open].filter(h => dist(from, h) === 1);
    if (near.length === 1) sole.set(a, near[0]!);
    else for (const h of near) flexible.add(h);
  }
  const priority = [...sole].filter(([, h]) => flexible.has(h)).map(([a]) => a);
  return priority.length ? priority : actions;
}

type Count = { hs: number; smc: number };

/** A repeated scoring destination is also a finite-capacity board position.
 * Evaluate marginal occupancy at BOTH ends of each legal move instead of
 * charging every unit toward the same already occupied destination. */
function cover(actions: Menu, v: View): Menu {
  const stop = actions.find(a => a.type === (v.phase === 'APh' ? 'endPhase' : 'move.end'));
  if (!stop) return actions;
  const gates = new Set(v.exitHexes);
  const onBoard = new Set(v.allHexes);
  const counts = new Map<string, Count>();
  const other = new Set<string>();
  let total = 0;
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex') continue;
    const h = p.loc.hex;
    if (p.side !== v.side) { other.add(h); continue; }
    if (p.tags.broken) continue;
    const n = counts.get(h) ?? { hs: 0, smc: 0 };
    const hs = mass(v, p.id);
    n.hs += hs;
    total += hs;
    if (COUNTERS[p.defId]?.kind === 'leader') n.smc++;
    counts.set(h, n);
  }
  // Leave the incumbent's early surplus conversion intact.
  if (total > gates.size * 4 * OPEN_STACK_LIMIT.se) return actions;

  const dist = distanceFn();
  const depth = new Map<string, number>();
  function value(h: string, hs: number, smc: number) {
    if (!depth.has(h)) depth.set(h, Math.min(...v.exitHexes.map(g => dist(h, g))));
    const d = depth.get(h)!;
    // Occupy the gate first, then its distinct approaches. Pair a spare
    // category with a scoring counter rather than stacking all of them.
    const first = d === 0 ? 32 : d === 1 ? 18 : 8 - Math.min(20, d);
    const contested = other.has(h);
    const points = hs ? first + (contested ? 5 : 1) * (hs - 1) : 0;
    const pair = hs ? (d <= 1 ? 10 : 4) : 1 - Math.min(d, 20);
    return points + (smc > 0 ? pair : 0);
  }
  function change(h: string, hs: number, smc: number) {
    const n = counts.get(h) ?? { hs: 0, smc: 0 };
    return value(h, n.hs + hs, n.smc + smc) - value(h, n.hs, n.smc);
  }
  let best = 0;
  const options = [stop];
  for (const a of actions) {
    if (a.type !== 'move.step' && a.type !== 'advance') continue;
    const ids: readonly string[] = Array.isArray(a.units) ? a.units : v.moving;
    const origin = v.pieces?.[ids[0] ?? '']?.loc;
    if (origin?.kind !== 'hex') return actions; // ordinary entry
    const to = String(a.to);
    if (!onBoard.has(to)) continue;
    const hs = ids.reduce((n, id) => n + mass(v, id), 0);
    const smc = ids.filter(id => COUNTERS[v.pieces?.[id]?.defId ?? '']?.kind === 'leader').length;
    if (!hs && !smc) continue;
    const delta = change(origin.hex, -hs, -smc) + change(to, hs, smc);
    if (delta <= 0 || delta < best) continue;
    if (delta > best) { options.length = 0; best = delta; }
    options.push(a);
  }
  return options;
}

/** If the rival already qualifies, a higher quota is needed now. Use the
 * base conversion ranker without the later reserve constraint until the
 * shortfall is restored. Otherwise spread the remaining capacity. */
function balance(actions: Menu, v: View, goal: Goal<'exitForce'>, random: () => number) {
  const rate = goal.perEnemyHsExit ?? 0;
  if (!rate || v.side === goal.side || !v.exitHexes.length)
    return choosePhase2V13(13, actions, random, v);
  const score = v.exits[goal.side] ?? { hs: 0, smc: 0 };
  const threshold = goal.hsEquivalents + rate * (v.exits[v.side]?.hs ?? 0);
  if (score.hs >= threshold && score.smc >= goal.smc) {
    // A counter worth nothing toward the surcharge need not leave.
    const options = actions.filter(a => {
      if (a.type === 'move.exit') return mass(v, String(a.unit)) > 0;
      if ((a.type !== 'move.step' && a.type !== 'advance') || v.allHexes.includes(String(a.to)))
        return true;
      const ids: readonly string[] = Array.isArray(a.units) ? a.units : v.moving;
      const loc = v.pieces?.[ids[0] ?? '']?.loc;
      return loc?.kind !== 'hex' || !v.exitHexes.includes(loc.hex) || ids.some(id => mass(v, id));
    });
    return choosePhase2(11, options.length ? options : actions, random, v);
  }
  const after = cover(actions, v);
  v.observeNonurgentExitCover?.(actions, after);
  return choosePhase2V13(13, after, random, v);
}

export function choosePhase2V14B(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 14) throw Error('Unknown phase-two version: ' + version);
  let menu = actions;
  if (actions.length > 1 && (view.phase === 'MPh' || view.phase === 'APh') &&
      actions.some(a => a.type === 'advance' || a.type === 'move.start' ||
        a.type === 'move.step' || a.type === 'move.exit')) {
    const goal = view.victory.flatMap(leaves).find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
    if (goal?.kind === 'exitForce') return balance(actions, view, goal, random);
    if (goal?.kind === 'controlHexes' && actions.some(a => a.type === 'move.start'))
      menu = constrained(actions, view, goal);
  }
  return choosePhase2V13(13, menu, random, view);
}
