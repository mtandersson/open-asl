import { COUNTERS } from '@asl/content';
import { cubeDistance, offsetToCube, type Action, type Cube } from '@asl/engine';
import { columnIndex, directorsOf, fireMarker, isMmcDef, p2d6, parseHexName, wounds,
  type FireDeclaration, type VictoryCondition } from '@asl/rules';
import { choosePhase2V16 } from './phase2v16';

type Building = { id: string; hexes: readonly string[]; owner?: string };
type View = Parameters<typeof choosePhase2V16>[3] & {
  // Separate from moving (the active stack) for partial/full stops.
  reactionTargets?: readonly string[];
  // One group per actual scoring site, never one point per printed cell.
  buildings?: { sites: readonly Building[]; side: string; quota: number; exitedMmc: number; perEnemyExit: number };
};
type Menu = readonly Action[];
type Goal<K extends VictoryCondition['kind']> = Extract<VictoryCondition, { kind: K }>;
type Row = { id: string; side: string; at: Cube; cell: string; hs: number; ready: number; stake: number };
function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}
function cell(h: string) {
  const pos = parseHexName(h);
  return pos && offsetToCube({ col: columnIndex(pos.col), row: pos.row }, 'odd-q');
}

/** Leave-one-out share of the scoring field. Ownership persists without
 * occupants. Each site has inertia of one and diminishing returns from
 * substitute claimants. Removing a counter changes its side's share by
 * w*(1 - share)/(total - w), without recomputing the rest of the board. */
function territory(v: View, g: Goal<'controlHexes'>, rows: Row[]) {
  const left = Math.max(1, v.turns - v.turn + 1);
  const sites = v.buildings?.sites ?? g.hexes.map(h => ({ owner: v.control[h], hexes: [h] }));
  const held = sites.filter(s => s.owner === g.side).length;
  const pressure = 1 + 1 / (1 + Math.abs(held - (v.buildings?.quota ?? g.atLeast)));
  for (const s of sites) {
    const cells = s.hexes.flatMap(h => cell(h) ?? []);
    if (!cells.length) continue;
    const owner = s.owner === g.side;
    let total = 1, claim = Number(owner);
    const stakes: [Row, number][] = [];
    for (const row of rows) {
      const d = Math.min(...cells.map(site => cubeDistance(row.at, site)));
      if (d > Math.min(4, left + 1)) continue;
      // Only a group can claim. Anyone standing on an owned cell, even
      // an inactive counter, can prevent it from changing hands.
      const holding = owner === (row.side === g.side);
      const w = Math.max(!d && holding ? 1 : 0, row.hs ? row.ready * 2 / (1 + d) ** 2 : 0);
      if (!w) continue;
      total += w;
      if (row.side === g.side) claim += w;
      stakes.push([row, w]);
    }
    for (const [row, w] of stakes) {
      const share = (row.side === g.side ? claim : total - claim) / total;
      row.stake += pressure * w * (1 - share) / (total - w);
    }
  }
}

/** Probability of reaching a signed quota in an abstract independent
 * arrival model. It is not a forecast of the engine's next dice. */
type Slot = { row: Row; amount: number; p: number };
function reach(slots: Slot[], needed: number, omit?: Row) {
  let sums = new Map([[0, 1]]);
  for (const s of slots) {
    if (s.row === omit || !s.p || !s.amount) continue;
    const next = new Map<number, number>();
    for (const [score, prob] of sums) {
      next.set(score, (next.get(score) ?? 0) + prob * (1 - s.p));
      const n = score + s.amount;
      next.set(n, (next.get(n) ?? 0) + prob * s.p);
    }
    sums = next;
  }
  let chance = 0;
  for (const [n, prob] of sums) if (n >= needed) chance += prob;
  return chance;
}

function conversion(v: View, g: Goal<'exitForce'>, rows: Row[]) {
  const sites = v.exitHexes.flatMap(h => cell(h) ?? []);
  if (!sites.length) return;
  const rate = g.perEnemyHsExit ?? 0;
  const theirs = Object.entries(v.exits).reduce((n, [s, x]) => s === g.side ? n : n + x.hs, 0);
  const mine = v.exits[g.side];
  const need = g.hsEquivalents + rate * theirs - (mine?.hs ?? 0);
  const rare = g.smc - (mine?.smc ?? 0);
  const groups: Slot[] = [], helpers: Slot[] = [];
  for (const row of rows) {
    const d = Math.min(...sites.map(h => cubeDistance(row.at, h)));
    const horizon = 2 * Math.max(1, v.turns - v.turn + 1);
    const p = 0.85 * row.ready / (1 + ((1 + d) / horizon) ** 2);
    if (row.hs) groups.push({ row, amount: row.side === g.side ? row.hs : -row.hs * rate, p });
    else if (row.side === g.side && rare > 0) helpers.push({ row, amount: 1, p });
    // The shared gate itself has value even before anyone can cash in.
    if (row.side !== g.side && row.hs) row.stake += row.ready / (1 + d) ** 2;
  }
  const ordinary = reach(groups, need), special = reach(helpers, rare);
  // Approximate marginal impact on the conjunction. Retain a small share
  // for progress if the other category is temporarily off the board.
  for (const { row } of groups)
    row.stake += 4 * Math.abs(ordinary - reach(groups, need, row)) * (0.25 + 0.75 * special);
  for (const { row } of helpers)
    row.stake += 4 * Math.abs(special - reach(helpers, rare, row)) * (0.25 + 0.75 * ordinary);
}

function market(v: View) {
  const rules = v.victory.flatMap(leaves);
  const goal = rules.find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
  if (!goal) return undefined;
  const rows: Row[] = [];
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex') continue;
    const at = cell(p.loc.hex), def = COUNTERS[p.defId];
    if (!at || !def || !(isMmcDef(def) || def.kind === 'leader')) continue;
    const hs = def.kind === 'leader' ? 0 : def.kind === 'squad' ? 2 : 1;
    rows.push({ id: p.id, side: p.side, cell: p.loc.hex, at, hs,
      ready: p.tags.broken ? 0 : p.tags.pinned ? 0.5 : 1, stake: 0 });
  }
  if (goal.kind === 'controlHexes') territory(v, goal, rows);
  else conversion(v, goal, rows);
  for (const g of rules) {
    if (g.kind !== 'noGoodOrderEnemyIn' || g.side !== goal.side || !g.mmcOnly ||
        !g.unbroken || g.buildings || g.allUnits) continue;
    const holders = rows.filter(r => r.side !== g.side && r.hs && r.ready && g.hexes.includes(r.cell));
    const gap = holders.length - (g.atMost ?? 0);
    if (gap > 0) for (const row of holders) row.stake += 1.5 / gap;
  }
  // Keep the underlying public quote meaningful for distant pieces too.
  const price = new Map(rows.map(r => [r.id, (r.ready ? 0.8 : 0.6) + Math.min(2, r.stake)]));
  const value = (id: string) => price.get(id) ?? 1;
  function impact(target: string, responding: boolean) {
    const here = rows.filter(r => r.cell === target && (responding ? (v.reactionTargets ?? v.moving).includes(r.id) : true));
    // The available quote is aggregate; use the mean weight of visible
    // movers, not stationary spectators. Never favour a mixed ordinary cell.
    if (!here.length || here.some(r => r.side === v.side)) return undefined;
    return here.reduce((sum, r) => sum + value(r.id), 0) / here.length;
  }
  return { impact, value };
}

// Retain the G prototype's same-roll accounting locally; do not alter
// a frozen policy or invoke a second chooser for its estimate.
/** Mirror the public marker conditions for a repeat response. Each
 * participating counter pays once even if listed in more than one role.
 * A director joins a check but cannot trigger it by directing alone. */
function checked(d: FireDeclaration, v: View) {
  const pieces = v.pieces ?? {};
  const marked = (id: string) => !!pieces[id] && fireMarker(pieces[id]!) === 'final';
  const users = new Set((d.units ?? []).filter(marked));
  let repeat = users.size > 0;
  for (const id of d.sw ?? []) {
    const loc = pieces[id]?.loc;
    if (loc?.kind !== 'held') continue;
    const k = COUNTERS[pieces[loc.by]?.defId ?? '']?.kind;
    if (marked(id) || ((k === 'hs' || k === 'crew') && marked(loc.by))) repeat = true;
    if (marked(id) || marked(loc.by)) users.add(loc.by);
  }
  if (!repeat) return [];
  const directors = new Set(directorsOf(d));
  for (const id of directors) users.add(id);
  const rows = [];
  for (const id of users) {
    const p = pieces[id], def = p && COUNTERS[p.defId];
    if (!p || p.side !== v.side || p.loc.kind !== 'hex' || !def ||
        !(isMmcDef(def) || def.kind === 'leader')) continue;
    const leader = def.kind === 'leader';
    const penalty = wounds(p) > 0 ? 1 : 0;
    rows.push({
      id, leader, morale: def.morale - penalty, printed: def.morale,
      directing: directors.has(id),
      skill: def.kind === 'leader' ? def.leadership : 0,
      penalty, canLend: !p.tags.pinned && !p.tags.broken,
      // Same utility scale as makeExpectation: reduction or removal,
      // not a second charge for a break on the same natural twelve.
      twelve: leader ? 4 + 0.5 * penalty : def.kind === 'squad' && def.reducesTo ? 3 : 6,
    });
  }
  return rows.sort((a, b) => Number(b.leader) - Number(a.leader) ||
    a.skill - b.skill || b.printed - a.printed || (a.id < b.id ? -1 : 1));
}

/** The usual quote is gross: it values effects on the moving group.
 * Subtract our own check on the SAME two dice. A helper that fails or
 * ties cannot lend its modifier to later checks for that roll. Estimate
 * immediate costs only; secondary checks and upgrades are not simulated. */
function cost(d: FireDeclaration, v: View, value: (id: string) => number) {
  const users = checked(d, v);
  if (!users.length) return 0;
  let total = 0;
  for (let roll = 2; roll <= 12; roll++) {
    const lending = new Set(users.filter(u => u.directing && u.canLend));
    let loss = 0;
    for (const u of users) {
      let modifier = -Infinity;
      for (const l of lending) if (l !== u) modifier = Math.max(modifier, l.skill + l.penalty);
      const excess = roll + (Number.isFinite(modifier) ? modifier : 0) - u.morale;
      if (excess >= 0 || roll === 12) lending.delete(u);
      const impact = roll === 12 ? u.twelve : excess > 0 ? 1.5 : excess === 0 ? 0.25 : 0;
      loss += impact * value(u.id);
    }
    total += p2d6(roll) * loss;
  }
  return total;
}

function participants(d: FireDeclaration, v: View) {
  const ids = new Set([...(d.units ?? []), ...directorsOf(d), ...Object.values(d.mgHelpers ?? {})]);
  for (const id of d.sw ?? []) {
    const loc = v.pieces?.[id]?.loc;
    if (loc?.kind === 'held') ids.add(loc.by);
  }
  return ids;
}

/** One actual L16 invocation, including the same draw and first-24 quote
 * window. Re-price only already evaluated, public options. The comparison
 * is conditional on this menu, not a second playthrough or a prediction. */
export function comparePhase3V20(version: number, actions: Menu, random: () => number, v: View) {
  if (version !== 20) throw Error('Unknown phase-three version: ' + version);
  const quote = v.expectation;
  const pass = v.phase === 'MPh' ? actions.find(a => a.type === 'defPass') : undefined;
  const ordinary = ['PFPh', 'DFPh', 'AFPh'].includes(v.phase) && actions.some(a => a.type === 'endPhase');
  const prices = new Map<Action, number>();
  const watch = quote && actions.length > 1 && (pass || ordinary);
  const incumbent = choosePhase2V16(16, actions, random, watch && quote ? { ...v, expectation(a) {
    const raw = quote(a);
    if (raw !== undefined && Number.isFinite(raw)) prices.set(a, raw);
    return raw;
  } } : v);
  const keep = { incumbent, action: incumbent, priced: false };
  if (!prices.size || (!pass && prices.size < 2) ||
      (incumbent !== pass && !prices.has(incumbent))) return keep;
  const board = market(v);
  if (!board) return keep;
  const bids: { action: Action; amount: number; ids: Set<string>; target: string }[] = [];
  for (const [a, raw] of prices) {
    if (a.type !== (pass ? 'defFire' : 'fire')) continue;
    const d = a.decl as FireDeclaration;
    const weight = board.impact(d.target, !!pass);
    if (weight === undefined) continue;
    const amount = raw * weight - (pass ? cost(d, v, board.value) : 0);
    bids.push({ action: a, amount, ids: participants(d, v), target: d.target });
  }
  const base = bids.find(b => b.action === incumbent);
  if ((incumbent !== pass && !base) || !bids.length) return keep;

  // Preserve the existing option to move instead of spending a PFPh
  // activation. Only compare alternative destinations for the same users.
  const offered = v.phase === 'PFPh' && base ? bids.filter(b =>
    b.ids.size === base.ids.size && [...b.ids].every(id => base.ids.has(id))) : bids;
  function utility(b: typeof bids[number]) {
    if (pass || v.phase === 'PFPh') return b.amount;
    let reserve = 0;
    for (const other of bids) {
      if (other.target === b.target || [...other.ids].some(id => b.ids.has(id))) continue;
      reserve = Math.max(reserve, other.amount);
    }
    return b.amount + 0.85 * reserve;
  }
  let action = incumbent, best = base ? utility(base) : 0.4;
  if (pass && best < 0.4) { action = pass; best = 0.4; }
  for (const bid of offered) {
    const amount = utility(bid);
    if (amount > best + 1e-9) { best = amount; action = bid.action; }
  }
  return { incumbent, action, priced: true };
}

export function choosePhase3V20(version: number, actions: Menu, random: () => number,
  view: View): Action {
  return comparePhase3V20(version, actions, random, view).action;
}
