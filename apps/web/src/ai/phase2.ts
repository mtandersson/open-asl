import { boardHexes, COUNTERS } from '@asl/content';
import { cubeDistance, cubeNeighbors, offsetToCube, type Action, type Cube } from '@asl/engine';
import { columnIndex, parseHexName, type ScenarioDef, type VictoryCondition } from '@asl/rules';
import { chooseBaseline } from './baseline';
import type { chooseChallenger } from './challenger';

type View = Parameters<typeof chooseChallenger>[3] & {
  scenarioId: string; // For the caller's logs only; never used in decision-making.
  board: string;
  // Optional public rule projection. Absent for the original two boards.
  boardRules?: { terrain: Readonly<Record<string,string>>; impassable: ReadonlySet<string>; blocked: ReadonlySet<string>; pressure: boolean };
  allHexes: readonly string[];
  turns: number;
  victory: readonly VictoryCondition[];
  moving: readonly string[];
  exitHexes: readonly string[];
  exits: Readonly<Record<string, { hs: number; smc: number }>>;
};

function leaves(vc: VictoryCondition): VictoryCondition[] {
  return vc.kind === 'all' || vc.kind === 'any' ? vc.of.flatMap(leaves) : [vc];
}

/** Parse the primary scoring route, not a replacement for the engine's win check. */
function objective(victory: readonly VictoryCondition[]) {
  const conditions = victory.flatMap(leaves);
  const target = conditions.find(v => v.kind === 'controlHexes' || v.kind === 'exitForce');
  const limit = conditions.find(v => v.kind === 'cvpBelow');
  return { target, limit };
}

function coord(h: string): Cube {
  const p = parseHexName(h);
  if (!p) throw Error('Invalid printed cell: ' + h);
  return offsetToCube({ col: columnIndex(p.col), row: p.row }, 'odd-q');
}

function geometry(board: string, cells: readonly string[], rules?: View['boardRules']) {
  if (rules) cells = cells.filter(h => !rules.impassable.has(h));
  const printed = boardHexes(board);
  const codes = new Map(cells.map(h => [h, coord(h)]));
  const key = (c: Cube) => c.q + ',' + c.r;
  const byCube = new Map([...codes].map(([h, c]) => [key(c), h]));
  const adjacent = new Map<string, string[]>();
  const costs = new Map<string, number>();
  for (const [h, c] of codes) {
    adjacent.set(h, cubeNeighbors(c).flatMap(n => byCube.get(key(n)) ?? []));
    const type = rules?.terrain[h] ?? printed[h]?.terrain;
    costs.set(h, type === 'woods' || type === 'building-stone' ? 1.8 : 1);
  }
  const distance = (a: string, b: string) => {
    const x = codes.get(a), y = codes.get(b);
    return x && y ? cubeDistance(x, y) : Infinity;
  };
  return { adjacent, costs, distance };
}

// Cache a single immutable board shape. No position or RNG survives a choice.
let cache: { key: string; graph: ReturnType<typeof geometry> } | undefined;
function graphFor(view: View) {
  // Keep the original cache key untouched; overlay geometry must not
  // reuse (or pollute) the graph for the same printed board.
  if (view.boardRules) return geometry(view.board,view.allHexes,view.boardRules);
  const key = view.board + ':' + view.allHexes.join(',');
  if (cache?.key !== key) cache = { key, graph: geometry(view.board, view.allHexes) };
  return cache.graph;
}

/** One proposal for ordinary manual setup. The caller must validate it in
 * the player's normal interface before including it in the legal menu. */
export function proposePhase2(base: Action, actor: string, scenario: ScenarioDef): Action | undefined {
  const area = scenario.forces.find(f => f.side === actor)?.setup;
  if (base.type !== 'setup.place' || area?.kind !== 'area') return undefined;
  const ids = Object.keys(base.placements as object);
  const cells = area.hexes;
  const { target } = objective(scenario.victory);
  if (!target || !ids.length || !cells.length) return undefined;
  const proposal = (locations: string[]) => locations.length < ids.length ? undefined :
    { ...base, placements: Object.fromEntries(ids.map((id, i) => [id, locations[i]!])) };
  const points = new Map(cells.map(h => [h, coord(h)]));
  const col = (h: string) => points.get(h)!.q;
  const dist = (a: string, b: string) => cubeDistance(points.get(a)!, points.get(b)!);
  if (target.kind === 'exitForce') {
    // A repeatable destination: minimise total distance in distinct starting slots.
    const exits = scenario.exits?.filter(e => e.side === actor).flatMap(e => e.hexes ?? []) ?? [];
    if (!exits.length) return undefined;
    for (const g of exits) points.set(g, coord(g));
    const near = (x: string) => Math.min(...exits.map(g => dist(x, g)));
    return proposal(cells.slice().sort((a, b) => near(a) - near(b)));
  }
  if (!target.hexes.length) return undefined;
  for (const h of target.hexes) points.set(h, coord(h));
  const center = (list: string[]) => list.reduce((sum, h) => sum + col(h), 0) / list.length;
  const edge = (list: string[], toward: number) =>
    (center(list) < toward ? Math.max : Math.min)(...list.map(col));
  if (actor === target.side) {
    // Fill the nearest available boundary in pairs, alternating ends.
    const start = edge(cells, center(target.hexes));
    const slots = cells.filter(h => col(h) === start)
      .sort((a, b) => points.get(a)!.r - points.get(b)!.r);
    const capacity = Math.min(2, area.maxMmcPerHex ?? 2);
    if (!capacity || slots.length * capacity < ids.length) return undefined;
    return proposal(ids.map((_, i) => {
      const pair = Math.floor(i / capacity);
      const slot = pair % 2 ? slots.length - 1 - Math.floor(pair / 2) : pair / 2;
      return slots[(slot + 1) % slots.length]!;
    }));
  }
  // Weighted facility location on the public scoring cells, biased toward
  // the other side's setup area. Avoid any dependence on actual placements.
  const goalArea = scenario.forces.find(f => f.side === target.side)?.setup;
  const sites = target.hexes.filter(h => cells.includes(h));
  if (goalArea?.kind !== 'area' || !goalArea.hexes.length ||
      ids.length < 4 || sites.length < ids.length) return undefined;
  for (const h of goalArea.hexes) points.set(h, coord(h));
  const front = edge(cells, center(goalArea.hexes));
  const weights = sites.map(h => 0.6 ** Math.abs(front - col(h)));
  const loss = (centers: string[]) => sites.reduce((sum, g, i) =>
    sum + weights[i]! * Math.min(...centers.map(x => dist(g, x))) ** 2, 0);
  const best = (centers: string[]) => sites.filter(h => !centers.includes(h))
    .map(h => ({ h, value: loss([...centers, h]) })).sort((a, b) => a.value - b.value)[0]!.h;
  const centers: string[] = [];
  while (centers.length < ids.length - 2) centers.push(best(centers));
  for (let sweep = 0; sweep < 4; sweep++) {
    const old = loss(centers);
    for (let i = 0; i < centers.length; i++)
      centers[i] = best(centers.filter((_, j) => i !== j));
    if (loss(centers) >= old) break;
  }
  const mass = (h: string) =>
    sites.reduce((sum, g, i) => sum + weights[i]! / (1 + dist(h, g) ** 2), 0);
  centers.sort((a, b) => mass(b) - mass(a));
  return proposal([...centers, ...centers.slice(0, 2)]);
}

function kind(view: View, id: string) {
  return COUNTERS[view.pieces?.[id]?.defId ?? '']?.kind;
}
function hs(view: View, id: string) {
  const k = kind(view, id);
  return k === 'squad' ? 2 : k === 'hs' || k === 'crew' ? 1 : 0;
}

/** Maximum assignment of legal one-step collections to distinct pieces. */
function assignments(view: View, actions: readonly Action[], available: Set<string>) {
  const edges = new Map<string, Action[]>();
  for (const a of actions) {
    if (a.type !== 'advance' || !Array.isArray(a.units) || a.units.length !== 1 ||
        !available.has(String(a.to))) continue;
    const id = String(a.units[0]);
    if (hs(view, id)) edges.set(id, [...(edges.get(id) ?? []), a]);
  }
  const match = new Map<string, { id: string; action: Action }>();
  function visit(id: string, seen: Set<string>): boolean {
    for (const action of edges.get(id) ?? []) {
      const to = String(action.to);
      if (seen.has(to)) continue;
      seen.add(to);
      const old = match.get(to);
      if (!old || visit(old.id, seen)) {
        match.set(to, { id, action });
        return true;
      }
    }
    return false;
  }
  for (const id of edges.keys()) visit(id, new Set());
  return [...match.values()].map(m => m.action);
}

/** Rank only legal actions from the public menu. The same policy takes the
 * scoring conditions and geometry as data, not a scenario or opponent key. */
export function choosePhase2(version: number, actions: readonly Action[], random: () => number,
  view: View): Action {
  if (version !== 11) throw Error('Unknown phase-two version: ' + version);
  if (actions.length <= 1) return chooseBaseline(actions, random);
  if (actions[0]!.type === 'setup.place') return actions[actions.length - 1]!;
  const { target, limit } = objective(view.victory);
  if (!target) throw Error('Unsupported objective');
  const { side, turn, turns, phase, control, pieces = {} } = view;
  const owner = target.side === side;
  const exit = target.kind === 'exitForce' ? target : undefined;
  const sites = target.kind === 'controlHexes' ? target.hexes : view.exitHexes;
  const owned = exit ? 0 : sites.filter(g => control[g] === target.side).length;
  const quota = target.kind === 'controlHexes' ? target.atLeast : 0;
  const surcharge = exit?.perEnemyHsExit ?? 0;
  const completed = view.exits[target.side] ?? { hs: 0, smc: 0 };
  const rivalHs = Object.entries(view.exits).reduce((sum, [s, n]) => s === target.side ? sum : sum + n.hs, 0);
  const needed = (exit?.hsEquivalents ?? 0) + rivalHs * surcharge - completed.hs;
  const needsLeader = completed.smc < (exit?.smc ?? 0);
  const collect = exit ? (owner || surcharge > 0) : owner && (owned < quota || (!!view.boardRules?.pressure && owned < sites.length));
  const contest = !exit && !owner;
  const active = collect || (contest && owned >= 2 * quota / 3);
  // An exit threshold can rise again if the other side scores afterwards.
  if (!exit && owner && turn === turns && view.met && !view.boardRules?.pressure) {
    const stop = actions.find(a => a.type === 'endPhase' || a.type === 'move.end');
    if (stop) return stop;
  }
  const graph = graphFor(view);
  const dist = graph.distance;
  const own: string[] = [], other: string[] = [];
  for (const p of Object.values(pieces)) {
    if (p.loc.kind !== 'hex' || p.tags.broken) continue;
    (p.side === side ? own : other).push(p.loc.hex);
  }
  const targets = sites.filter(h => exit || control[h] !== side);
  const available = new Set(targets.filter(h => exit || (!other.includes(h) && !view.boardRules?.blocked.has(h))));
  if (!exit && collect && phase === 'APh') {
    const matches = assignments(view, actions, available);
    if (matches.length) return chooseBaseline(matches, random);
  }
  // Score destinations from multi-source weighted shortest paths. All edge
  // costs are positive; these paths give a heuristic, not extra legal moves.
  const fields = new Map<string, Map<string, number>>();
  const penalty = new Map<string, number>();
  const stress = limit && (view.amCvp ?? 0) > limit.cvp / 2 && turn < turns ? 2.5 : 1;
  function cost(h: string, start?: string) {
    const key = exit ? '' : start ?? '';
    let field = fields.get(key);
    if (!field) {
      const q = [...available];
      field = new Map<string, number>();
      for (const g of q) {
        const ahead = key ? own.filter(x => x !== key && dist(x, g) < dist(key, g)).length : 0;
        const nearby = turn < turns ? other.filter(x => dist(x, g) <= 3).length : 0;
        field.set(g, 0.25 * Math.min(3, ahead) - nearby);
      }
      fields.set(key, field);
      for (let i = 0; i < q.length; i++) {
        const cell = q[i]!;
        if (!penalty.has(cell)) {
          const adjacent = other.filter(x => dist(x, cell) === 1).length;
          penalty.set(cell, (graph.costs.get(cell) ?? 1) + (other.includes(cell) ? 8 : 0) +
            0.5 * stress * adjacent);
        }
        const next = field.get(cell)! + penalty.get(cell)!;
        for (const n of graph.adjacent.get(cell) ?? []) {
          if (next >= (field.get(n) ?? Infinity)) continue;
          field.set(n, next);
          q.push(n);
        }
      }
    }
    return field.get(h) ?? 80;
  }

  const pressure = new Map<string, number>();
  function value(h: string) {
    if (pressure.has(h)) return pressure.get(h)!;
    let score = (sites.includes(h) ? 0 : -4) - (other.includes(h) ? 12 : 0);
    for (const g of sites) {
      const dh = dist(h, g);
      if (dh > 4) continue;
      const nearest = Math.min(20, ...other.map(x => dist(x, g)));
      const stake = control[g] === target!.side ? 2 + owned : 1;
      score += stake * Math.max(0, 7 - nearest) / (1 + dh * dh);
    }
    pressure.set(h, score);
    return score;
  }

  // Extra pieces can still change the result after reaching a provisional
  // lead. Prioritize unfilled categories but do not cap repeated exits.
  function credit(ids: readonly string[]) {
    const count = ids.reduce((n, id) => n + hs(view, id), 0);
    const leader = ids.some(id => kind(view, id) === 'leader');
    if (!owner) return count * surcharge;
    return (leader && needsLeader ? 4 : 0) + count + Math.min(Math.max(0, needed), count);
  }

  // Keep the bounded compatible-pair estimate from the seed generation.
  const options = actions.filter(x => x.type === 'fire' || x.type === 'defFire').slice(0, 24)
    .map(x => {
      const row = x.decl as { units?: string[]; target?: string };
      return { x, target: row.target, ids: row.units ?? [], v: view.expectation?.(x) ?? 0 };
    });
  function rank(a: Action) {
    const ids = Array.isArray(a.units) ? a.units.map(String) : [];
    const loc = pieces[ids[0] ?? '']?.loc;
    const origin = loc?.kind === 'hex' ? loc.hex : a.type === 'move.step' ? view.current : undefined;
    const to = typeof a.to === 'string' ? a.to : '';
    switch (a.type) {
      case 'endPhase':
        return phase === 'PFPh' && active ? 50 : 0;
      case 'move.start':
        if (!active) return -1;
        if (exit) {
          const distance = origin ? Math.min(25, cost(origin)) : 25;
          return 40 - distance + 0.5 * credit(ids) - 0.1 * ids.length;
        }
        return 30 - ids.length;
      case 'move.exit':
        return exit && collect ? 1000 + credit([String(a.unit)]) : -10;
      case 'move.step':
      case 'advance': {
        if (!to) return -10;
        if (!graph.costs.has(to)) {
          if (exit && collect && origin && sites.includes(origin))
            return 1000 + credit(ids.length ? ids : view.moving);
          // Sideways virtual edge steps are not exits. Prefer any legal entry.
          return !origin ? 0.2 : -10;
        }
        if (contest && origin) {
          return value(to) - value(origin) - (own.includes(to) || other.includes(to) ? 30 : 0) -
            0.1 * ids.length;
        }
        if (!collect) return -1;
        if (!origin) return 100 - cost(to) - 0.1 * ids.length;
        const reserve = !exit && a.type === 'move.step' && turn >= turns - 2 &&
          targets.includes(to) && own.some(h => h !== origin && dist(h, to) === 1) &&
          targets.some(h => dist(h, to) === 1 && dist(h, origin) === 1 && !other.includes(h)) ? 6 : 0;
        const occupied = other.includes(to) ? (exit && sites.includes(to) ? 0 : 25) : 0;
        const crowd = own.includes(to) ? (exit ? 0.25 : 4) : 0;
        return 4 * (cost(origin, origin) - cost(to, origin)) + (available.has(to) ? 2 : 0)
          - reserve - occupied - crowd - 0.1 * ids.length;
      }
      case 'defPass':
      case 'move.end':
        return 0.1;
      case 'fire':
      case 'defFire': {
        const option = options.find(o => o.x === a);
        if (!option) {
          const d = a.decl as { units?: string[]; directors?: string[]; sw?: string[] };
          return a.type === 'defFire' ? 0 : 2 + (d.units?.length ?? 0) +
            (d.directors?.length ?? 0) + (d.sw?.length ?? 0);
        }
        if (a.type === 'defFire' && option.v < 0.4) return 0;
        const reserve = Math.max(0, ...options.filter(q =>
          q.target !== option.target && !q.ids.some(id => option.ids.includes(id))).map(q => q.v));
        return 2 + 15 * (option.v + 0.85 * reserve) - 0.01 * option.ids.length;
      }
      case 'rally.rallyAll':
      case 'rally.selfRally':
      case 'rally.rally':
      case 'rally.repair':
        return 5;
      case 'move.cancel':
      case 'move.drop':
      case 'sw.destroy':
      case 'rally.transfer':
        return -100;
      default:
        return 0;
    }
  }
  const scores = actions.map(rank);
  const high = scores.reduce((v, n) => Math.max(v, n), -Infinity);
  return chooseBaseline(actions.filter((_, i) => scores[i] === high), random);
}
