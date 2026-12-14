import type { Action, Engine, Piece, QueryEnv } from '@asl/engine';
import { hiddenPossible } from '@asl/content';
import { advanceTerms } from '../../../../packages/rules/src/sk1/advance';
import { defOf, isVehicleDef, statics } from '../../../../packages/rules/src/common/pieces';
import type { VictoryCondition } from '../../../../packages/rules/src/common/statics';
import { gameTurns } from '../../../../packages/rules/src/common/turn';
import { achieved, controlState, exitedPieces, exitHexes, infantryCount } from '../../../../packages/rules/src/sk1/scenario';
import { isGoodOrder, isPinned, mmc, smc } from '../../../../packages/rules/src/sk1/status';
import { inPlay, terrainOf } from '../../../../packages/rules/src/sk1/terrain';
import { comparePhase3V20 } from './phase3v20';

type View = Parameters<typeof comparePhase3V20>[3];
type Reader = Pick<Engine, 'env' | 'validate'>;
type Site = { id: string; cells: string[]; owner?: string };
type Actor = { piece: Piece; from: string; hs: number; smc: number };
export type Coverage = { covered: number; cost: number };
type Projection = { territory: Coverage } | { hs: Coverage; smc: Coverage };
type Bid = { action: Action; id?: string; from?: string; to?: string; value: Projection };
export type AllocationRecord = {
  objective: 'hexes' | 'buildings' | 'exitForce';
  need: { sites: number } | { hs: number; smc: number; opponentHs: number };
  actors: number; sites: number; alternatives: number;
  prior: { id?: string; from?: string; to?: string; value: Projection };
  selected: { id?: string; from?: string; to?: string; value: Projection };
  stay: Projection;
};
const MAX_MENU = 180, MAX_ACTORS = 24, MAX_SITES = 48, MAX_BOARD = 440;
const MAX_PIECES = 100, MAX_BIDS = 64, MAX_HEX_STEPS = 2;
const MAX_EXIT_GATES = 8, MAX_EXIT_CHECKS = 192;
// Each finite matrix cell is in [1,3]. One unfilled required site must
// dominate the sum of all finite route costs within the bound.
const MISSING = 1000;

function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}
function ground(p: Piece | undefined) {
  return p?.loc.kind === 'hex' && !p.loc.level && !p.loc.sub ? p.loc.hex : undefined;
}

/** Min-cost rectangular assignment. Rows are unique counters; finite
 * columns are unique scoring sites. Free dummy columns discard workers
 * above quota; paid dummy columns represent unsatisfied slots. one-based
 * Hungarian potentials and minimum slack make the runtime polynomial. */
export function allocateSites(rows: readonly (readonly number[])[], quota: number): Coverage {
  const n = rows.length, sites = rows[0]?.length ?? 0;
  if (n > MAX_ACTORS || sites > MAX_SITES || !Number.isInteger(quota) || quota < 0 ||
      rows.some(r => r.length !== sites || r.some(d => d !== Infinity && (!Number.isInteger(d) || d < 1 || d > MAX_HEX_STEPS + 1))))
    throw Error('Unsupported assignment dimensions');
  if (!n || !sites || !quota) return { covered: 0, cost: 0 };
  const free = n - Math.min(quota, n), m = sites + n;
  const price = (i: number, j: number) => j <= sites ?
    (rows[i - 1]![j - 1] === Infinity ? MISSING + 1 : rows[i - 1]![j - 1]!) :
    j <= sites + free ? 0 : MISSING;
  const u = new Int32Array(n + 1), v = new Int32Array(m + 1);
  const p = new Int32Array(m + 1), way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    const minv = new Float64Array(m + 1).fill(Infinity);
    const used = new Uint8Array(m + 1);
    let j0 = 0;
    do {
      used[j0] = 1;
      const i0 = p[j0]!;
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) {
        const cur = price(i0, j) - u[i0]! - v[j]!;
        if (cur < minv[j]!) { minv[j] = cur; way[j] = j0; }
        if (minv[j]! < delta) { delta = minv[j]!; j1 = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[p[j]!] = u[p[j]!]! + delta; v[j] = v[j]! - delta; }
        else minv[j] = minv[j]! - delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0]!;
      p[j0] = p[j1]!;
      j0 = j1;
    } while (j0 !== 0);
  }
  let covered = 0, cost = 0;
  for (let j = 1; j <= sites; j++) if (p[j]) {
    const d = rows[p[j]! - 1]![j - 1]!;
    if (Number.isFinite(d)) { covered++; cost += d; }
  }
  return { covered, cost };
}

/** One potentially exiting piece may supply its own category once.
 * A full squad supplies two HS with one path; overshoot is capped.
 * This is a feasibility estimate. It is not credit for a scored exit. */
export function allocateExits(rows: readonly { hs: number; smc: number; cost: number }[], need: { hs: number; smc: number }) {
  if (rows.length > MAX_ACTORS || !Number.isInteger(need.hs) || need.hs < 0 || need.hs > MAX_ACTORS * 2 ||
      !Number.isInteger(need.smc) || need.smc < 0 || need.smc > MAX_ACTORS ||
      rows.some(r => !((r.hs === 1 || r.hs === 2) && r.smc === 0 || r.hs === 0 && r.smc === 1) ||
        (r.cost !== Infinity && (!Number.isInteger(r.cost) || r.cost < 1 || r.cost > MAX_HEX_STEPS + 1))))
    throw Error('Unsupported exit dimensions');
  const cover = (key: 'hs' | 'smc'): Coverage => {
    const target = need[key];
    let best = Array<number>(target + 1).fill(Infinity);
    best[0] = 0;
    for (const r of rows) {
      if (!r[key] || !Number.isFinite(r.cost)) continue;
      const next = best.slice();
      for (let covered = 0; covered < target; covered++) {
        const k = Math.min(target, covered + r[key]);
        next[k] = Math.min(next[k]!, best[covered]! + r.cost);
      }
      best = next;
    }
    const covered = best.findLastIndex(Number.isFinite);
    return { covered, cost: best[covered]! };
  };
  return { hs: cover('hs'), smc: cover('smc') };
}
function signed(a: Coverage, b: Coverage) {
  return a.covered - b.covered || b.cost - a.cost;
}
export function strictlyImproves(a: Projection, b: Projection) {
  if ('territory' in a && 'territory' in b) return signed(a.territory, b.territory) > 0;
  if ('hs' in a && 'hs' in b) {
    const hs = signed(a.hs, b.hs), smc = signed(a.smc, b.smc);
    return hs >= 0 && smc >= 0 && (hs > 0 || smc > 0);
  }
  return false;
}
function describe(b: Bid) {
  return { id: b.id, from: b.from, to: b.to, value: b.value };
}

/** Diagnostic overlay for the ordinary Advance menu, strictly read-only.
 * Model one bounded, static next-turn opportunity, not a lane through
 * future resistance. The actual choice is an original public menu object.
 * The wrapper only supplies query environments from the actor's redacted
 * view. No submit, events, extra random draw, map or opponent-ID branches. */
export function goalAllocation(engine: Reader, env: QueryEnv, menu: readonly Action[], v: View, prior: Action):
  { action: Action; record: AllocationRecord } | undefined {
  const { state } = env;
  if (state.phase !== 'APh' || state.attacker !== v.side || v.phase !== 'APh' ||
      !menu.includes(prior) || menu.length > MAX_MENU || prior.type !== 'advance' && prior.type !== 'endPhase' ||
      !menu.some(a => a.type === 'endPhase')) return;
  const { scenario, map } = statics(env);
  const nextTurn = state.turn + 1, { turns, halfFinalTurn } = gameTurns(env);
  if (nextTurn > turns || halfFinalTurn && nextTurn === turns && v.side !== scenario.firstSide ||
      hiddenPossible(scenario) || scenario.victory.some(g => ('immediate' in g && g.immediate) || g.side !== v.side || achieved(env, g))) return;
  const flat = scenario.victory.flatMap(leaves);
  const goals = flat.filter(g => g.kind === 'controlHexes' || g.kind === 'controlBuildings' || g.kind === 'exitForce');
  if (goals.length !== 1 || flat.some(g => g.side !== v.side || ('immediate' in g && g.immediate) ||
      !['controlHexes', 'controlBuildings', 'exitForce', 'cvpBelow', 'noGoodOrderEnemyIn'].includes(g.kind) ||
      g.kind === 'cvpBelow' && !achieved(env, g))) return;
  const g = goals[0]!;
  if (g.kind === 'controlBuildings' && (!v.buildings || v.buildings.side !== v.side || g.moreThanEnemy)) return;
  const pieces = Object.values(state.pieces);
  if (pieces.length > MAX_PIECES || pieces.some(p => p.loc.kind === 'hex' &&
      p.tags.wreck !== true && isVehicleDef(defOf(env, p)))) return;
  const enemy = new Set(pieces.flatMap(p => p.loc.kind === 'hex' && p.side !== v.side && (mmc(env, p) || smc(env, p)) ? [p.loc.hex] : []));
  const companions = new Map<string, number>();
  const load = new Set(pieces.flatMap(p => p.loc.kind === 'held' ? [p.loc.by] : []));
  const actors = new Map<string, Actor>();
  for (const p of pieces) {
    const from = ground(p);
    if (!from || p.side !== v.side) continue;
    const m = mmc(env, p), s = smc(env, p);
    if (!m && !s) continue;
    companions.set(from, (companions.get(from) ?? 0) + 1);
    if (!isGoodOrder(env, p) || isPinned(p) || state.hexMarkers[from]?.cc ||
        env.query('unit.actionIllegal', { unit: p.id }, null) ||
        env.query('unit.cannotAdvance', { unit: p.id }, null) || (g.kind !== 'exitForce' && !m)) continue;
    actors.set(p.id, { piece: p, from, hs: m?.kind === 'squad' ? 2 : m ? 1 : 0, smc: s ? 1 : 0 });
  }
  if (!actors.size || actors.size > MAX_ACTORS) return;
  const all = [...map.hexes()];
  if (all.length > MAX_BOARD) return;
  if (menu.some(a => a.type === 'advance' && Array.isArray(a.units) &&
      a.units.some(id => state.pieces[String(id)]?.loc.kind === 'offboard'))) return;
  const passable = new Set(all.flatMap(h => inPlay(env, h.id) && !enemy.has(h.id) &&
    !state.hexMarkers[h.id]?.cc && !state.hexMarkers[h.id]?.melee &&
    Number.isFinite(terrainOf(env, h.id).mf) ? [h.id] : []));
  const neighbors = new Map([...passable].map(h => [h, map.neighbors(h).filter(n => passable.has(n))]));
  const next = engine.env({ ...state, turn: nextTurn });
  const control = controlState(env).hexes;
  let sites: Site[] = [], quota = 0;
  const duty = new Set<string>();
  let exitNeed = { hs: 0, smc: 0, opponentHs: 0 };
  const gateBeyond = new Map<string, string[]>();
  if (g.kind === 'exitForce') {
    // Official exit tally. Gates must be rule-authorized on the following
    // own turn AND have a real adjacent offboard Location on this map.
    const mine = infantryCount(env, exitedPieces(env, v.side));
    const opponentHs = state.sides.filter(s => s !== v.side).reduce((sum, s) =>
      sum + infantryCount(env, exitedPieces(env, s)).hs, 0);
    exitNeed = { hs: Math.max(0, g.hsEquivalents + (g.perEnemyHsExit ?? 0) * opponentHs - mine.hs),
      smc: Math.max(0, g.smc - mine.smc), opponentHs };
    if ((!exitNeed.hs && !exitNeed.smc) || exitNeed.hs > MAX_ACTORS * 2 || exitNeed.smc > MAX_ACTORS ||
        !Number.isInteger(exitNeed.hs) || !Number.isInteger(exitNeed.smc)) return;
    const gates = [...(exitHexes(next, v.side) ?? [])].filter(h => passable.has(h));
    if (!gates.length || gates.length > MAX_EXIT_GATES) return;
    const off = map.offboard('N,E,S,W');
    for (const h of gates) {
      const found = off.filter(x => !map.hex(x.id) && map.offboardNeighbors(x.id).onboard.includes(h)).map(x => x.id);
      if (found.length) { gateBeyond.set(h, found); duty.add(h); }
    }
    if (!gateBeyond.size) return;
  } else {
    let footprints: Site[];
    if (g.kind === 'controlBuildings') {
      footprints = v.buildings!.sites.map(s => ({ id: s.id, cells: [...s.hexes], owner: s.owner }));
      quota = v.buildings!.quota - footprints.filter(s => s.owner === v.side).length;
    } else {
      const hexes = [...new Set(g.hexes.map(h => map.hex(h)?.id ?? h))];
      if (hexes.length !== g.hexes.length) return;
      footprints = hexes.map(h => ({ id: h, cells: [h], owner: control[h] }));
      quota = g.atLeast - footprints.filter(s => s.owner === v.side).length;
    }
    if (quota < 1 || !Number.isInteger(quota) || footprints.length > MAX_SITES ||
        new Set(footprints.map(s => s.id)).size !== footprints.length) return;
    for (const s of footprints) for (const h of s.cells) duty.add(h);
    sites = footprints.filter(s => s.owner !== v.side && !s.cells.some(h => enemy.has(h) ||
      state.hexMarkers[h]?.cc || state.hexMarkers[h]?.melee));
    if (!sites.length) return;
  }
  const ordinary = new Map<Action, { actor: Actor; to: string }>();
  for (const a of menu) {
    if (a.type !== 'advance' || !Array.isArray(a.units) || a.units.length !== 1 ||
        typeof a.to !== 'string' || a.beneath !== undefined) continue;
    const x = actors.get(String(a.units[0]));
    const to = a.to;
    if (!x || x.from === to || duty.has(x.from) || duty.has(to) || !passable.has(to) ||
        companions.get(x.from) !== 1 || state.hexMarkers[to]?.residualFp ||
        map.neighbors(to).some(h => enemy.has(h)) ||
        advanceTerms(env, [x.piece.id], to).some(c => c.cx) ||
        (typeof x.piece.tags.entryTurn === 'number' && x.piece.tags.entryTurn >= state.turn) ||
        (x.smc && (load.has(x.piece.id) || !exitNeed.smc || (companions.get(to) ?? 0) > 0)) ||
        (x.hs && g.kind === 'exitForce' && !exitNeed.hs)) continue;
    ordinary.set(a, { actor: x, to });
  }
  // Protected incumbent takes priority, including immediate control, exit,
  // entry, close combat, stack movement and recovery-leader positioning.
  if (!ordinary.size || ordinary.size > MAX_BIDS || prior.type === 'advance' && !ordinary.has(prior)) return;

  const range = new Map<string, Map<string, number>>();
  const rangeFrom = (from: string) => {
    let d = range.get(from);
    if (d) return d;
    d = new Map();
    if (passable.has(from)) {
      d.set(from, 0);
      let ring = [from];
      for (let i = 1; i <= MAX_HEX_STEPS; i++) {
        const next: string[] = [];
        for (const here of ring) for (const h of neighbors.get(here) ?? []) if (!d.has(h)) {
          d.set(h, i);
          next.push(h);
        }
        ring = next;
      }
    }
    range.set(from, d);
    return d;
  };
  const exitLegal = new Map<string, boolean>();
  let over = false;
  function canExit(x: Actor, gate: string) {
    const key = x.piece.id + '\u0000' + gate;
    const saved = exitLegal.get(key);
    if (saved !== undefined) return saved;
    if (exitLegal.size >= MAX_EXIT_CHECKS) { over = true; return false; }
    // Clear only the one-Advance marker for the next own APh. Retain all
    // other tags. This is a static legality probe, never a submission.
    const q: Piece = { ...x.piece, loc: { kind: 'hex', hex: gate }, tags: { ...x.piece.tags, advanced: false } };
    const position = { ...next.state, pieces: { ...next.state.pieces, [q.id]: q } };
    const legal = (gateBeyond.get(gate) ?? []).some(to => engine.validate(position,
      { type: 'advance', side: v.side, decisionId: prior.decisionId, units: [q.id], to }) === null);
    exitLegal.set(key, legal);
    return legal;
  }
  const team = [...actors.values()];
  const matrix = new Map<string, readonly number[]>();
  const staticCosts = (h: string) => {
    if (!matrix.has(h)) {
      const d = rangeFrom(h);
      matrix.set(h, sites.map(s => Math.min(...s.cells.map(cell => (d.get(cell) ?? Infinity) + 1))));
    }
    return matrix.get(h)!;
  };
  const project = (choice?: { actor: Actor; to: string }): Projection => {
    const at = (x: Actor) => x === choice?.actor ? choice.to : x.from;
    if (g.kind !== 'exitForce') return { territory: allocateSites(team.map(x => staticCosts(at(x))), quota) };
    return allocateExits(team.map(x => {
      const d = rangeFrom(at(x));
      let cost = Infinity;
      if (x.hs && exitNeed.hs || x.smc && exitNeed.smc)
        for (const h of gateBeyond.keys()) {
          const hop = d.get(h);
          if (hop !== undefined && hop + 1 < cost && canExit(x, h)) cost = hop + 1;
        }
      return { hs: x.hs, smc: x.smc, cost };
    }), exitNeed);
  };
  const stay = project();
  const proposed = ordinary.get(prior);
  const base: Bid = { action: prior, value: proposed ? project(proposed) : stay,
    ...(proposed ? { id: proposed.actor.piece.id, from: proposed.actor.from, to: proposed.to } : {}) };
  let best = base;
  for (const [action, choice] of ordinary) {
    if (action === prior) continue;
    const value = project(choice);
    // Never trade away any exit category even for a better combined score.
    // The change must also beat doing nothing in this deliberately narrow model.
    if (strictlyImproves(value, best.value) && strictlyImproves(value, stay))
      best = { action, value, id: choice.actor.piece.id, from: choice.actor.from, to: choice.to };
  }
  if (over || best === base || engine.validate(state, best.action) !== null) return;
  return { action: best.action, record: {
    objective: g.kind === 'exitForce' ? 'exitForce' : g.kind === 'controlHexes' ? 'hexes' : 'buildings',
    need: g.kind === 'exitForce' ? exitNeed : { sites: quota },
    actors: team.length, sites: g.kind === 'exitForce' ? gateBeyond.size : sites.length, alternatives: ordinary.size,
    prior: describe(base), selected: describe(best), stay,
  } };
}

export function comparePhase3V20D(version: number, menu: readonly Action[], random: () => number,
  v: View, probe: (prior: Action) => ReturnType<typeof goalAllocation>):
  ReturnType<typeof comparePhase3V20> & { allocation?: AllocationRecord } {
  const a1 = comparePhase3V20(version, menu, random, v);
  const bid = probe(a1.action);
  return bid ? { ...a1, action: bid.action, priced: true, allocation: bid.record } : a1;
}
