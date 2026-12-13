import { SK_S7 } from '@asl/content';
import { boardHexes } from '@asl/content';
import type { Action } from '@asl/engine';
import { chooseBaseline } from './baseline';
import type { Position } from './candidates';

type View = Position & {
  expectation?: (a: Action) => number | undefined;
  amCvp?: number;
  met?: boolean;
  turn: number;
  control: Record<string, string>;
  current?: string;
};
const neighbors = new Map<string, string[]>();
const cache = new Map<string, number>();
function dist(a: string, b: string) {
  const k = a + '|' + b;
  const old = cache.get(k);
  if (old !== undefined) return old;
  const parse = (h: string) => {
    const m = /^z([A-Z]+)(\d+)$/.exec(h);
    if (!m) throw Error('Not an S7 hex: ' + h);
    const x = (m[1]!.length - 1) * 26 + m[1]!.charCodeAt(0) - 65;
    return [x, Number(m[2]) - Math.floor(x / 2)] as const;
  };
  const [x, y] = parse(a),
    [u, v] = parse(b);
  const d = Math.max(Math.abs(x - u), Math.abs(y - v), Math.abs(x + y - u - v));
  cache.set(k, d);
  return d;
}

/** S7 only. Legal root then bounded abstract reply search, not an engine rollout. */
export function chooseChallenger(
  version: number,
  actions: readonly Action[],
  random: () => number,
  context: View,
): Action {
  if (version >= 6 && actions.length > 1 && actions[0]?.type === 'setup.place')
    return actions[actions.length - 1]!;
  if (version === 0 || actions.length <= 1) return chooseBaseline(actions, random);
  const { side, phase, turn, control, current, pieces = {}, goals = [] } = context;
  const am = side === 'am';
  if (version >= 7 && am && turn === 6 && context.met) {
    const stop = actions.find(a => a.type === 'endPhase' || a.type === 'move.end');
    if (stop) return stop;
  }
  const occupants = (friend: boolean) =>
    Object.values(pieces).flatMap((p) =>
      p.loc.kind === 'hex' && !p.tags.broken && (p.side === side) === friend ? [p.loc.hex] : [],
    );
  const own = occupants(true),
    other = occupants(false);
  const targets = goals.filter((g) => control[g] !== side);
  const held = goals.length - targets.length;
  const pursue = am && held < 15;
  const memo = new Map<string, number>();
  function scoreHex(h: string) {
    const value = memo.get(h);
    if (value !== undefined) return value;
    // Keep at most eight possible future squares. Model the opponent's choice
    // of which one to contest; our continuation may select a substitute.
    const options = (targets.length ? targets : goals)
      .map((g) => ({ g, d: dist(h, g) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8);
    let floor = Infinity;
    for (const enemy of other.length ? other : ['']) {
      let best = -Infinity;
      for (const { g, d } of options) {
        const pressure = enemy && dist(enemy, g) <= d ? 1 : 0;
        best = Math.max(best, -4 * d - pressure);
      }
      floor = Math.min(floor, best);
    }
    const result =
      (Number.isFinite(floor) ? floor : 0) +
      (targets.includes(h) ? (turn >= 5 ? 12 : 8) : 0) -
      own.filter((p) => p === h).length * 2;
    memo.set(h, result);
    return result;
  }
  const eligible = (h: string) => !own.includes(h) && !other.includes(h);
  const ge = !am && version > 1;
  const ownedByAM = goals.filter((h) => control[h] === 'am').length;
  const geScore = (h: string) => {
    // Local crowding of scoring cells, not all cells.
    let utility = 0;
    for (const g of goals) {
      const dh = dist(h, g);
      if (dh > 4) continue;
      const d = Math.min(20, ...other.map((x) => dist(x, g)));
      const c = control[g] === 'am' ? (version >= 5 ? 2 + ownedByAM : 3) : 1;
      const demand = Math.max(0, 7 - d);
      utility += (c * demand) / (1 + dh * dh);
    }
    return utility - (goals.includes(h) ? 0 : 4) - (other.includes(h) ? 12 : 0);
  };
  const fields = new Map<string, Map<string, number>>();
  function cost(h: string, from?: string) {
    const key = version >= 7 && am && from ? from : '';
    let route = fields.get(key);
    if (!route) {
      // Multi-source shortest-path field on the printed board. The actual
      // movement menu, not this relaxed model, decides which edges are legal.
      const board = boardHexes('z');
      const nodes = Object.keys(board).filter((h) => /^z([H-Z]|[A-G]{2})[0-9]+$/.test(h));
      const q = targets.filter((g) => !other.includes(g));
      // Relax the remaining collection cost with a second unclaimed
      // square beyond the first. Once we only need one, ignore continuations.
      // L9: nearby occupied cells signal potential scoring clusters.
      // Only the initial cell values can be negative; edge costs stay positive.
      const collect = version === 3 && held < 14 && turn < 6;
      route = new Map(
        q.map((g) => {
          // Use only the active token's public cell. In phases without a
          // moving token, do not infer a starting cell from menu order.
          const overlap = key
            ? Math.min(3, own.filter(x => x !== key && dist(x, g) < dist(key, g)).length)
            : 0;
          const onward = collect
            ? Math.min(5, ...q.filter((h) => h !== g).map((h) => dist(g, h)))
            : 0;
          return [
            g,
            (version >= 9 ? 0.25 : 1) * overlap + (version >= 5 && turn < 6
              ? other.filter((p) => dist(p, g) <= 3).length * (version >= 9 ? -1 : 2)
              : 0.8 * onward),
          ];
        }),
      );
      fields.set(key, route);
      const stress = (context.amCvp ?? 0) >= 5 && turn < 6 ? 2.5 : 1.0;
      for (let i = 0; i < q.length; i++) {
        const cell = q[i]!;
        const kind = board[cell]?.terrain;
        const step =
          (kind === 'woods' || kind === 'building-stone' ? 1.8 : 1) +
          (other.includes(cell) ? 8 : 0) +
          other.filter((p) => dist(p, cell) === 1).length * stress * (version >= 9 ? 0.5 : 1);
        const next = route.get(cell)! + step;
        let adj = neighbors.get(cell);
        if (!adj) {
          adj = nodes.filter((h) => dist(h, cell) === 1);
          neighbors.set(cell, adj);
        }
        for (const n of adj)
          if (next < (route.get(n) ?? Infinity)) {
            route.set(n, next);
            q.push(n);
          }
      }
    }
    return route.get(h) ?? 80;
  }
  // Use maximum bipartite matching on the actual one-step scoring menu.
  if (version >= 7 && pursue && phase === 'APh') {
    const edges = new Map<string, Action[]>();
    for (const a of actions) {
      if (a.type !== 'advance' || !Array.isArray(a.units) || a.units.length !== 1 ||
          !targets.includes(String(a.to)) || other.includes(String(a.to))) continue;
      const id = String(a.units[0]);
      if (!/[.][0-9]/.test(pieces[id]?.defId ?? '')) continue;
      edges.set(id, [...(edges.get(id) ?? []), a]);
    }
    const match = new Map<string,Action>();
    function visit(id:string, seen:Set<string>): boolean {
      for (const act of edges.get(id) ?? []) {
        const to = String(act.to);
        if (seen.has(to)) continue;
        seen.add(to);
        const old = match.get(to);
        if (!old || (Array.isArray(old.units) && visit(String(old.units[0]), seen))) {
          match.set(to,act); return true;
        }
      }
      return false;
    }
    for (const id of edges.keys()) visit(id,new Set());
    if (match.size) return chooseBaseline([...match.values()],random);
  }
  // Price the optional action by scarce token identities. Estimate
  // continuation value with one compatible disjoint legal option.
  const portfolios = version>=10 ? actions.filter(x=>x.type==='fire'||x.type==='defFire').slice(0,24).map(x=>{
    const row=x.decl as {units?:string[],target?:string};
    return {x,t:row.target,ids:row.units??[],v:context.expectation?.(x)??0};
  }):[];
  function rank(a: Action): number {
    const ids = Array.isArray(a.units) ? a.units.map(String) : [];
    const loc = pieces[ids[0] ?? '']?.loc;
    const origin = loc?.kind === 'hex' ? loc.hex : current;
    const to = typeof a.to === 'string' ? a.to : '';
    switch (a.type) {
      case 'setup.place': {
        const cells = Object.values(a.placements as Record<string, string>);
        return (
          new Set(cells).size +
          cells.reduce((sum, h) => sum + (am ? scoreHex(h) : goals.includes(h) ? 5 : 0), 0)
        );
      }
      case 'endPhase':
        return phase === 'PFPh' && (pursue || (ge && (version >= 5 ? ownedByAM > 9 : turn <= 3)))
          ? 50
          : 0;
      case 'move.start':
        if (version === 3 && pursue && origin) return 30 - ids.length - Math.min(20, cost(origin));
        return pursue || (ge && (version < 5 || ownedByAM > 9)) ? 30 - ids.length : -1;
      case 'move.step':
      case 'advance':
        if (!to) return -10;
        if (ge && origin)
          return geScore(to) - geScore(origin) - (eligible(to) ? 0 : 30) - 0.1 * ids.length;
        if (version >= 3 && pursue && origin) {
          const reserve = version >= 7 && a.type === 'move.step' && turn >= 4
            && targets.includes(to) && own.some(h=>h!==origin && dist(h,to)===1)
            && targets.some(h=>dist(h,to)===1 && dist(h,origin)===1 && !other.includes(h)) ? 6 : 0;
          const crowded = own.includes(to) ? 4 : 0;
          const goal = targets.includes(to) && !other.includes(to) ? (version >= 9 ? 2 : 6) : 0;
          return (
            4 * (cost(origin, origin) - cost(to, origin)) - reserve +
            goal -
            crowded -
            (other.includes(to) ? 25 : 0) -
            0.1 * ids.length
          );
        }
        if (!pursue) return !am && targets.includes(to) ? 5 : -1;
        return (origin ? scoreHex(to) - scoreHex(origin) : 100 + scoreHex(to)) - 0.1 * ids.length;
      case 'defPass':
      case 'move.end':
        return 0.1;
      case 'fire':
      case 'defFire': {
        const d = a.decl as { units?: string[]; directors?: string[]; sw?: string[] };
        if (version >= 3 && (a.type === 'fire' || version >= 4)) {
          const option = portfolios.find(o=>o.x===a);
          if(option){
            const reserve=Math.max(0,...portfolios.filter(q=>q.t!==option.t&&!q.ids.some(i=>option.ids.includes(i))).map(q=>q.v));
            if(a.type==='defFire'&&option.v<0.4)return 0;
            return 2+15*(option.v+0.85*reserve)-.01*option.ids.length;
          }
          const value = context.expectation?.(a);
          if (a.type === 'defFire' && (value ?? 0) < 0.25) return 0;
          if (value !== undefined) return 2 + 15 * value + 0.05 * (d.units?.length ?? 0);
        }
        return 2 + (d.units?.length ?? 0) + (d.directors?.length ?? 0) + (d.sw?.length ?? 0);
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
  const high = Math.max(...scores);
  return chooseBaseline(
    actions.filter((_, i) => scores[i] === high),
    random,
  );
}

/** S7 only: propose one manual formation over the printed public cell sets.
 * It remains a proposal until the normal player validator accepts it. */
export function propose(base: Action, actor: string, goals: readonly string[], version = 6) {
  const group = SK_S7.forces.find((f) => f.side === actor);
  if (!group || group.setup?.kind !== 'area') return undefined;
  const cells = group.setup.hexes.slice();
  if (version >= 7 && actor === "am") cells.push(...group.setup.hexes);
  const ids = Object.keys(base.placements as object);
  // S7 L9 trial 2: allocate paired slots alternating from the two ends
  // of the public starting column. Rotate the resulting lane order by one.
  if (version >= 9 && actor === 'am') {
    const lanes = [...new Set(cells.filter(h => h.startsWith('zZ')))]
      .sort((a, b) => Number(a.slice(2)) - Number(b.slice(2)));
    if (lanes.length >= Math.ceil(ids.length / 2)) {
      const placements: Record<string, string> = {};
      ids.forEach((id, index) => {
        const i = Math.floor(index / 2);
        const edge = i % 2 === 0 ? i / 2 : lanes.length - 1 - Math.floor(i / 2);
        placements[id] = lanes[(edge + 1) % lanes.length]!;
      });
      return { ...base, placements };
    }
  }
  // S7 only. Bound the facility-location approximation by four exchange sweeps.
  // The area and scoring cells are public. No other player's setup is needed.
  if (version >= 8 && actor === 'ge' && ids.length >= 4) {
    const sites = goals.filter(h => cells.includes(h));
    if (sites.length >= ids.length) {
      const weights = sites.map(h => Math.pow(0.6, 'R'.charCodeAt(0) - h.charCodeAt(1)));
      const loss = (centers: readonly string[]) => sites.reduce((sum, g, i) =>
        sum + weights[i]! * Math.pow(Math.min(...centers.map(x => dist(g, x))), 2), 0);
      const best = (centers: readonly string[]) => sites
        .filter(h => !centers.includes(h))
        .map(h => ({ h, cost: loss([...centers, h]) }))
        .sort((a, b) => a.cost - b.cost)[0]!.h;
      const centers: string[] = [];
      while (centers.length < ids.length - 2) centers.push(best(centers));
      for (let sweep = 0; sweep < 4; sweep++) {
        const before = loss(centers);
        for (let i = 0; i < centers.length; i++)
          centers[i] = best(centers.filter((_, j) => j !== i));
        if (loss(centers) >= before) break;
      }
      const mass = (h: string) => sites.reduce((sum, g, i) =>
        sum + weights[i]! / (1 + dist(h, g) ** 2), 0);
      centers.sort((a, b) => mass(b) - mass(a));
      centers.push(...centers.slice(0, 2));
      return { ...base, placements: Object.fromEntries(ids.map((id, i) => [id, centers[i]!])) };
    }
  }
  const score = (h: string) => {
    const row = Number(h.match(/[0-9]+$/)![0]);
    const center = actor === "am" ? 2 : 3;
    return actor === 'am'
      ? (h.startsWith('zZ') ? 1000 : 0) - Math.abs(row - center)
      : (goals.includes(h) ? 500 : 0) + h.charCodeAt(1) * 20 + goals.filter(t => dist(h,t) <= 3).length * 20 - Math.abs(row - center);
  };
  const ranked = cells.map((h) => ({ h, w: score(h) })).sort((a, b) => b.w - a.w);
  const placements: Record<string, string> = {};
  for (const id of ids) {
    const used = Object.values(placements);
    const utility = (h: string, w: number) =>
      w - (actor === 'am' ? 0 : 90) * used.reduce((v, t) => v + (dist(h, t) === 1 ? 1 : 0), 0);
    ranked.sort((a, b) => utility(b.h, b.w) - utility(a.h, a.w));
    placements[id] = ranked.shift()!.h;
  }
  return { ...base, placements };
}
