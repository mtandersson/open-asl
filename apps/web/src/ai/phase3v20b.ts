import type { Action, QueryEnv } from '@asl/engine';
import { otherSide, statics } from '../../../../packages/rules/src/common/pieces';
import { gameTurns } from '../../../../packages/rules/src/common/turn';
import { achieved, exitHexes } from '../../../../packages/rules/src/sk1/scenario';
import { isGoodOrder, mmc, smc } from '../../../../packages/rules/src/sk1/status';
import type { BuildingObjective } from './buildingAdapter';
import { comparePhase3V20 } from './phase3v20';

type View = Parameters<typeof comparePhase3V20>[3] & { buildings?: BuildingObjective };
type Menu = readonly Action[];
type Ally = { id: string; cell: string; canClaim: boolean };
type Rival = { near: ReadonlySet<string>; gates: readonly string[] };
export type Reserve = {
  objective: BuildingObjective;
  nextTurn: number;
  finalTurn: boolean;
  allies: readonly Ally[];
  rivals: readonly Rival[];
  open: ReadonlyMap<string, readonly string[]>;
};

/** Projection for a single opposing player turn, from the redacted actor view.
 * The current control test and the opening of exits are rule queries. Proximity
 * below is only a risk signal, never proof that a future action will be legal. */
export function publicReserve(env: QueryEnv, v: View, menu: Menu): Reserve | undefined {
  const b = v.buildings;
  if (!b || b.side !== v.side || v.side !== env.state.attacker ||
      !(v.phase === 'MPh' || v.phase === 'APh') ||
      !Number.isInteger(b.perEnemyExit) || b.perEnemyExit < 1 ||
      !menu.some(a => a.type === 'move.end' || a.type === 'endPhase')) return;
  const { scenario, map } = statics(env);
  const goal = scenario.victory[0];
  if (goal?.kind !== 'controlBuildings' || !achieved(env, goal)) return;
  const rival = otherSide(env.state, b.side);
  const nextTurn = env.state.turn + Number(scenario.firstSide === rival);
  const { turns, halfFinalTurn } = gameTurns(env);
  if (nextTurn > turns || (halfFinalTurn && nextTurn === turns && rival !== scenario.firstSide)) return;
  // Only exitHexes reads this calendar projection. No future piece, random
  // roll, ownership change or decision is requested from the game engine.
  const calendar = { ...env, state: { ...env.state, turn: nextTurn } };
  const allies: Ally[] = [], rivals: Rival[] = [];
  const occupied = new Set<string>();
  const passable = (h: string) => !v.boardRules?.impassable.has(h);
  for (const p of Object.values(env.state.pieces)) {
    if (p.loc.kind !== 'hex' || !(mmc(env, p) || smc(env, p))) continue;
    const cell = p.loc.hex;
    const canClaim = !!mmc(env, p) && isGoodOrder(env, p);
    if (p.side === b.side) allies.push({ id: p.id, cell, canClaim });
    else if (p.side === rival) {
      occupied.add(cell);
      if (!canClaim) continue;
      const near = new Set([cell, ...map.neighbors(cell).filter(passable)]);
      const allowed = exitHexes(calendar, rival, p.id);
      rivals.push({ near, gates: [...near].filter(h => allowed?.has(h)) });
    }
  }
  const open = new Map<string, string[]>();
  for (const { cell } of allies) if (!open.has(cell))
    open.set(cell, map.neighbors(cell).filter(h => passable(h) && !occupied.has(h)));
  return { objective: b, nextTurn, finalTurn: env.state.turn === turns, allies, rivals, open };
}

type Shift = { ids: readonly string[]; to: string };

/** Stress, not a minimax bound. A visible eligible opposing counter is
 * budgeted ONCE: it may add a surcharge or take one exposed site. Exits
 * are reusable and worth >= one, so allocate those counters first. Match
 * the rest to distinct whole buildings, allowing reassignment. Previously
 * exited counters are off board and already included in the true quota. */
export function holdMargin(r: Reserve, shift?: Shift) {
  const { objective: b } = r;
  const occupied = new Set<string>();
  let arrival = false;
  for (const p of r.allies) {
    if (shift && shift.ids.includes(p.id)) {
      occupied.add(shift.to);
      if (p.canClaim) arrival = true;
    } else occupied.add(p.cell);
  }
  const owned = b.sites.filter(s => s.owner === b.side ||
    (arrival && shift && !s.blocked && s.hexes.includes(shift.to)));
  const exposed = owned.filter(s => !s.hexes.some(h => occupied.has(h)));
  const claimants = r.rivals.filter(p => !p.gates.some(h => !occupied.has(h)));
  const links = claimants.map(p => exposed.filter(s => s.hexes.some(h => p.near.has(h))));
  const matched = new Map<string, number>();
  function assign(i: number, used: Set<string>): boolean {
    for (const site of links[i]!) {
      if (used.has(site.id)) continue;
      used.add(site.id);
      const previous = matched.get(site.id);
      if (previous === undefined || assign(previous, used)) {
        matched.set(site.id, i);
        return true;
      }
    }
    return false;
  }
  for (let i = 0; i < links.length; i++) assign(i, new Set());
  const exits = r.rivals.length - claimants.length;
  return { held: owned.length, exits, exposed: matched.size,
    margin: owned.length - b.quota - exits * b.perEnemyExit - matched.size };
}

type Estimate = ReturnType<typeof holdMargin>;
export type ReserveRecord = {
  actualMet: true; finalTurn: boolean; nextTurn: number; quota: number; rate: number;
  before: Estimate; prior: Estimate; selected: Estimate;
  priorType: string; selectedType: string; changed: boolean;
};

/** Keep A1 exactly once. Only compare moves that are actually offered
 * alongside a voluntary stop. A start is a legal declaration, not a step:
 * use the best adjacent opportunity as a proxy and check the real menu
 * again on the next decision. Never borrow an off-board entrant or assume
 * an occupied destination will be cleared. */
export function comparePhase3V20B(version: number, menu: Menu, random: () => number,
  v: View, r?: Reserve): ReturnType<typeof comparePhase3V20> & { reserve?: ReserveRecord } {
  const prior = comparePhase3V20(version, menu, random, v);
  if (!r) return prior;
  const before = holdMargin(r);
  const estimate = (a: Action): Estimate | undefined => {
    if (a.type === 'move.end' || a.type === 'endPhase') return before;
    if (a.type !== 'move.start' && a.type !== 'move.step' && a.type !== 'advance') return;
    const ids = Array.isArray(a.units) ? a.units.map(String) : a.type === 'move.step' ? v.moving : [];
    if (!ids.length || a.bypass || a.manhandle) return;
    const origin = r.allies.find(p => p.id === ids[0])?.cell;
    if (!origin || !ids.every(id => r.allies.some(p => p.id === id && p.cell === origin))) return;
    const adjacent = r.open.get(origin) ?? [];
    if (a.type !== 'move.start') return typeof a.to === 'string' && adjacent.includes(a.to)
      ? holdMargin(r, { ids, to: a.to }) : undefined;
    let best = before;
    for (const to of adjacent) {
      const offer = holdMargin(r, { ids, to });
      if (offer.margin > best.margin) best = offer;
    }
    return best;
  };
  const base = estimate(prior.action);
  if (!base) return prior;
  let action = prior.action, best = base;
  // A non-negative residual already covers the modeled pressure. On a
  // tie keep the incumbent's exact menu object and original draw stream.
  if (base.margin < 0) for (const option of menu) {
    if (option === prior.action) continue;
    const value = estimate(option);
    if (value && value.margin > best.margin) { action = option; best = value; }
  }
  return { ...prior, action, priced: true, reserve: {
    actualMet: true, finalTurn: r.finalTurn, nextTurn: r.nextTurn,
    quota: r.objective.quota, rate: r.objective.perEnemyExit,
    before, prior: base, selected: best, priorType: prior.action.type,
    selectedType: action.type, changed: action !== prior.action,
  } };
}
