import type { Action, Engine, Piece, QueryEnv } from '@asl/engine';
import type { VictoryCondition } from '@asl/rules';
import { statics } from '../../../../packages/rules/src/common/pieces';
import { gameTurns } from '../../../../packages/rules/src/common/turn';
import { isRoadHex, isWoodsRoad, terrainOf } from '../../../../packages/rules/src/sk1/terrain';
import { moveState, MOVE } from '../../../../packages/rules/src/sk1/moveState';
import { remaining } from '../../../../packages/rules/src/sk1/movement';
import { achieved } from '../../../../packages/rules/src/sk1/scenario';
import { isBroken, isGoodOrder, isPinned, mmc, smc } from '../../../../packages/rules/src/sk1/status';
import { comparePhase3V20 } from './phase3v20';

type View = Parameters<typeof comparePhase3V20>[3];
type Menu = readonly Action[];
type Reader = Pick<Engine, 'env' | 'validate'>;
type Need = { cell: string; ids: string[]; near: boolean; peers: string[] };
type Option = { first: Action; path: string[]; mf: number; need: Need; gain: number };
export type RendezvousRecord = {
  leader: string; from: string; mfLeft: number; nextOwnTurn: number;
  prior: string; selected: string; changed: boolean;
  target: string; cohort: string[]; near: boolean; path: string[]; mf: number;
  peerCapacity: number; priorGain: number; gain: number;
  needs: Need[]; alternatives: { to: string; gain: number }[];
};

function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}

// One nearby spare leader can cover one cell, not every nearby cell.
// On the bounded set, use exact maximum-weight matching via bit masks.
function value(s: Need) { return 2 * s.ids.length + Number(s.near); }
export function spareCapacity(needs: readonly Need[], omit?: Need) {
  if (needs.length > 8) throw Error('Rendezvous capacity bound');
  const peers = [...new Set(needs.flatMap(s => s.peers))];
  const best = new Map<number, number>([[0, 0]]);
  for (const id of peers) {
    for (const [used, gain] of [...best]) needs.forEach((s, i) => {
      const bit = 1 << i;
      if (s !== omit && !(used & bit) && s.peers.includes(id))
        best.set(used | bit, Math.max(best.get(used | bit) ?? 0, gain + value(s)));
    });
  }
  return Math.max(...best.values());
}

/** Narrow public probe: an activated solo leader, before a territorial
 * quota is met, with a later own turn in which a recovery can matter.
 * No declaration, stack, entry, exit, reaction, or scoring group changes.
 * Supply only the actor's redacted engine view, never the original state. */
export function rendezvous(engine: Reader, env: QueryEnv, menu: Menu, v: View, prior: Action):
  { action: Action; record: RendezvousRecord } | undefined {
  const { state } = env;
  if (state.phase !== 'MPh' || state.attacker !== v.side || v.exitHexes.length ||
      !menu.some(a => a.type === 'move.end') || !menu.some(a => a.type === 'move.step') ||
      (prior.type !== 'move.end' && prior.type !== 'move.step')) return;
  const ms = moveState(env);
  if (!ms?.hex || ms.units.length !== 1 || ms.started?.length !== 1 ||
      ms.started[0] !== ms.units[0] || ms.stopped?.length || ms.leaderBonus.length || ms.level || ms.sub ||
      ms.assault || ms.manhandle || ms.vehicle || ms.bypass || ms.halted || ms.off) return;
  const id = ms.units[0]!, from = ms.hex;
  const p = state.pieces[id];
  const { scenario, map } = statics(env);
  const { turns, halfFinalTurn } = gameTurns(env);
  if (state.turn >= turns || (halfFinalTurn && state.turn + 1 === turns && v.side !== scenario.firstSide)) return;
  const rules = v.victory.flatMap(leaves);
  const goal = rules.find(g => g.kind === 'controlHexes');
  if (!goal || goal.side !== v.side || rules.some(g => g.kind === 'exitForce' || g.kind === 'exitVp') ||
      scenario.victory.some(g => achieved(env, g))) return;
  const sites = v.buildings?.sites ?? goal.hexes.map(h => ({ hexes: [h], owner: v.control[h] }));
  if (sites.filter(s => s.owner === v.side).length >= (v.buildings?.quota ?? goal.atLeast)) return;

  const pieces = Object.values(state.pieces);
  const ground = (q: Piece) => q.loc.kind === 'hex' && !q.loc.level && !q.loc.sub ? q.loc.hex : undefined;
  const team = pieces.filter(q => q.side === v.side && ground(q));
  const groups = team.filter(q => mmc(env, q));
  const helpers = team.filter(q => smc(env, q)?.kind === 'leader' && isGoodOrder(env, q));
  const assigned = new Set(groups.map(ground));
  const duties = new Set([...sites.flatMap(s => s.hexes),
    ...rules.flatMap(g => g.kind === 'noGoodOrderEnemyIn' ? g.hexes : [])]);
  const free = (q: Piece) => !isPinned(q) && !assigned.has(ground(q)) && !duties.has(ground(q)!) &&
    !(typeof q.tags.entryTurn === 'number' && q.tags.entryTurn >= state.turn) &&
    !pieces.some(x => x.loc.kind === 'held' && x.loc.by === q.id) &&
    !env.query('rally.actionIllegal', { unit: q.id, action: 'rally' }, null);
  if (!p || !helpers.includes(p) || ground(p) !== from || !free(p)) return;
  // Do not replace an immediate link-up or a move onto an objective.
  if (prior.type === 'move.step' && (typeof prior.to !== 'string' || assigned.has(prior.to) ||
      duties.has(prior.to) || !map.hex(prior.to))) return;

  const targets = new Map<string, string[]>();
  for (const q of groups) {
    const cell = ground(q)!;
    if (!isBroken(q) || helpers.some(h => ground(h) === cell) ||
        env.query('unit.selfRally', { unit: q.id }, !!mmc(env, q)?.selfRally) ||
        env.query('rally.byLeaderIllegal', { leader: id, unit: q.id }, null)) continue;
    const ids = targets.get(cell) ?? [];
    ids.push(q.id);
    targets.set(cell, ids);
  }
  if (!targets.size || targets.size > 8) return;
  // The direct adjacent case is already handled by the inherited pairing
  // rule. Don't substitute a different priority at that decision.
  if (menu.some(a => a.type === 'move.step' && targets.has(String(a.to)))) return;
  const danger = new Set<string>();
  for (const q of pieces) if (q.side !== v.side && ground(q) && (mmc(env, q) || smc(env, q))) {
    const cell = ground(q)!;
    danger.add(cell);
    for (const h of map.neighbors(cell)) danger.add(h);
  }
  const clear = (h: string) => {
    const mark = state.hexMarkers[h];
    return !!map.hex(h) && !danger.has(h) && Number.isFinite(terrainOf(env, h).mf) && !v.boardRules?.impassable.has(h) &&
      !mark?.melee && !mark?.cc && !Number(mark?.residualFp ?? 0);
  };
  const spare = helpers.filter(q => q !== p && free(q) &&
    !env.query('move.cannotStart', { units: [q.id], assault: false, doubleTime: false }, null));
  const live = sites.filter(s => s.owner !== v.side).flatMap(s => s.hexes);
  const needs: Need[] = [];
  for (const [cell, ids] of targets) {
    if (!clear(cell)) continue;
    const ring = map.neighbors(cell);
    const near = live.some(h => h === cell || ring.includes(h) ||
      ring.some(n => map.neighbors(n).includes(h)));
    const peers = spare.filter(q => ring.includes(ground(q)!) && ids.every(unit =>
      !env.query('rally.byLeaderIllegal', { leader: q.id, unit }, null))).map(q => q.id);
    needs.push({ cell, ids, near, peers });
  }
  if (!needs.length) return;
  const capacity = spareCapacity(needs);
  const gains = needs.map(n => value(n) + spareCapacity(needs, n) - capacity);
  const mfLeft = remaining(env, ms, id);
  const options: Option[] = [];

  // Geometry is only a pruning lower bound, never a proof of legality.
  const rings = [new Set(needs.filter((_, i) => gains[i]! > 0).map(n => n.cell))];
  if (!rings[0]!.size) return;
  for (let d = 1; d <= 2; d++) {
    const next = new Set(rings[d - 1]);
    for (const cell of rings[d - 1]!) for (const h of map.neighbors(cell)) next.add(h);
    rings.push(next);
  }
  // A bounded static continuation: validate each edge against a public
  // snapshot with only this piece and its movement accounting advanced.
  // Never submit a hypothetical move or assume a future response or roll.
  // Ignore road bonuses. The next real menu may interrupt this estimate.
  function visit(at: QueryEnv, step: Action, first: Action, path: string[], spent: number) {
    const to = step.to;
    if (typeof to !== 'string' || !rings[2 - path.length]!.has(to) || !clear(to) || path.includes(to) || to === from ||
        to === ms?.from || ms?.trail?.some(t => t.hex === to) ||
        engine.validate(at.state, step) !== null) return;
    const movement = moveState(at)!;
    const viaRoad = !step.woods && !!map.roadHexside?.(movement.hex!, to) &&
      (isRoadHex(at, to) || isWoodsRoad(at, to));
    const cost = at.query('move.stepCost', { ms: movement, to, ...(step.woods ? { woods: true } : {}) }, Infinity);
    const total = spent + cost;
    if (!Number.isFinite(cost) || cost <= 0 || total > mfLeft) return;
    const cells = [...path, to];
    const index = needs.findIndex(n => n.cell === to);
    if (index >= 0) {
      if (gains[index]! > 0) options.push({ first, path: cells, mf: total,
        need: needs[index]!, gain: gains[index]! });
      return;
    }
    if (cells.length >= 3 || total >= mfLeft || assigned.has(to) || duties.has(to)) return;
    const next = { ...movement, from: movement.hex, hex: to, roadOnly: false, viaRoad,
      spent: { ...movement.spent, [id]: (movement.spent[id] ?? 0) + cost },
      hexesEntered: movement.hexesEntered + 1, mfHere: cost, firedHere: {}, residualDrmHere: null,
      trail: [...(movement.trail ?? []), { hex: to, mp: cost }] };
    const position = engine.env({ ...at.state, ext: { ...at.state.ext, [MOVE]: next },
      pieces: { ...at.state.pieces, [id]: { ...at.state.pieces[id]!, loc: { kind: 'hex', hex: to } } } });
    for (const dest of map.neighbors(to))
      visit(position, { type: 'move.step', to: dest, side: step.side, decisionId: step.decisionId },
        first, cells, total);
  }
  for (const a of menu) if (a.type === 'move.step' && !a.units && !a.bypass)
    visit(env, a, a, [], 0);
  if (!options.length) return;
  // Keep the original legal first step on equal value, including any
  // variant entering the same cell. Cost only breaks ties between new bids.
  const priorGain = Math.max(0, ...options.filter(o => o.first.to === prior.to).map(o => o.gain));
  const sorted = options.sort((a, b) => b.gain - a.gain || a.mf - b.mf || a.path.length - b.path.length);
  const best = sorted.find(o => o.gain === sorted[0]!.gain && o.first.to === prior.to) ?? sorted[0]!;
  const alternatives = [...new Set(menu.filter(a => a.type === 'move.step').map(a => String(a.to)))]
    .map(to => ({ to, gain: sorted.find(o => o.first.to === to)?.gain ?? 0 }));
  const action = best.gain > priorGain ? best.first : prior;
  return { action, record: {
    leader: id, from, mfLeft, nextOwnTurn: state.turn + 1, prior: String(prior.to ?? prior.type),
    selected: String(action.to ?? action.type), changed: action !== prior,
    target: best.need.cell, cohort: best.need.ids, near: best.need.near, path: best.path,
    mf: best.mf, peerCapacity: capacity, priorGain, gain: best.gain, needs, alternatives,
  } };
}

export function comparePhase3V20C(version: number, menu: Menu, random: () => number,
  v: View, probe: (prior: Action) => ReturnType<typeof rendezvous>):
  ReturnType<typeof comparePhase3V20> & { rendezvous?: RendezvousRecord } {
  const a1 = comparePhase3V20(version, menu, random, v);
  const pick = probe(a1.action);
  return pick ? { ...a1, action: pick.action, priced: true, rendezvous: pick.record } : a1;
}
