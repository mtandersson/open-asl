import { hiddenPossible } from '@asl/content';
import type { Action, Engine, Piece, QueryEnv } from '@asl/engine';
import { isGroundLoc } from '../../../../packages/rules/src/common/location';
import { statics } from '../../../../packages/rules/src/common/pieces';
import { gameTurns } from '../../../../packages/rules/src/common/turn';
import { moveState } from '../../../../packages/rules/src/sk1/moveState';
import { exitedPieces, exitHexes, infantryCount } from '../../../../packages/rules/src/sk1/scenario';
import { isGoodOrder, isPinned, mmc, smc } from '../../../../packages/rules/src/sk1/status';
import { inPlay, terrainOf } from '../../../../packages/rules/src/sk1/terrain';
import { comparePhase3V20 } from './phase3v20';

type View = Parameters<typeof comparePhase3V20>[3];
type Reader = Pick<Engine, 'env' | 'validate'>;
type Menu = readonly Action[];
type Witness = { before: Menu; after: Menu };
type Score = { hs: number; smc: number };
type Coverage = { gateHs: number; nearHs: number; nearCells: number };
export type BankingRecord = {
  guard: 'L14B.cover'; units: readonly string[]; gate: string; to?: string;
  source: 'move.exit' | 'move.step' | 'advance';
  theirs: Score; ours: Score; staged: Score; neededSmc: number; rivalTurn: number;
  hsNeededBefore: number; hsNeededAfter: number; surcharge: number;
  staying: Coverage; remaining: Coverage;
};
const MAX_MENU = 180, MAX_PIECES = 100, MAX_GATES = 8, MAX_EXIT_OFFERS = 24;
function ground(p: Piece | undefined) {
  return p?.loc.kind === 'hex' && !p.loc.level && !p.loc.sub ? p.loc.hex : undefined;
}
function participants(a: Action, moving: readonly string[]) {
  const explicit = Array.isArray(a.units) ? a.units.map(String) : undefined;
  if (a.type === 'move.exit') {
    const id = String(a.unit);
    return !explicit || explicit.length === 1 && explicit[0] === id ? [id] : [];
  }
  return explicit ?? (a.type === 'move.step' ? moving : []);
}
export function directExitShape(a: Action, map: ReturnType<typeof statics>['map']) {
  return a.type === 'move.exit' || (a.type === 'advance' || a.type === 'move.step') &&
    typeof a.to === 'string' && isGroundLoc(a.to) && !map.hex(a.to) && !!map.offboardHex(a.to);
}

export function crossesThreshold(theirs: Score, staged: Score, neededHs: number, neededSmc: number, surcharge: number) {
  // An early bank matters only if nearby visible staging would satisfy
  // both actual categories and the raised quota would cut off that estimate.
  if (theirs.hs >= neededHs && theirs.smc >= neededSmc) return false; // existing urgent path
  const projected = theirs.hs + staged.hs;
  return surcharge > 0 && theirs.smc + staged.smc >= neededSmc &&
    projected >= neededHs && projected < neededHs + surcharge;
}

/** One conservative reconsideration of an actual filtered action. It uses
 * redacted, current public state and the game-defined quota, not test seeds,
 * board IDs, new engine submissions or tactics specific to any scenario. */
function banking(engine: Reader, env: QueryEnv, menu: Menu, v: View, prior: Action, w: Witness) {
  const { state } = env;
  const { scenario, map } = statics(env);
  const own = v.side;
  const top = state.decisions.at(-1);
  if (hiddenPossible(scenario) || state.result || state.attacker !== own ||
      state.phase !== v.phase || state.turn !== v.turn || top?.kind !== 'phase' || top.owner !== own ||
      (state.phase !== 'APh' && state.phase !== 'MPh') || menu.length > MAX_MENU ||
      !menu.includes(prior) || !w.after.includes(prior) || w.before === w.after ||
      !['advance', 'move.step', 'move.end', 'endPhase'].includes(prior.type) || directExitShape(prior,map)) return;

  // If there is a second victory route, an early end condition, or an own
  // scoring objective, do not trade board coverage on this narrow proxy.
  const [goal] = scenario.victory;
  const [viewGoal] = v.victory;
  if (scenario.victory.length !== 1 || v.victory.length !== 1 || goal?.kind !== 'exitForce' ||
      goal.immediate || viewGoal?.kind !== 'exitForce' || viewGoal.immediate || goal.side === own ||
      state.sides.length !== 2 || !state.sides.includes(own) || !state.sides.includes(goal.side) ||
      viewGoal.side !== goal.side || viewGoal.hsEquivalents !== goal.hsEquivalents ||
      viewGoal.smc !== goal.smc || viewGoal.perEnemyHsExit !== goal.perEnemyHsExit) return;
  const rate = goal.perEnemyHsExit ?? 0;
  if (!Number.isSafeInteger(rate) || rate <= 0 ||
      !Number.isSafeInteger(goal.hsEquivalents) || goal.hsEquivalents < 0 ||
      !Number.isSafeInteger(goal.smc) || goal.smc < 0) return;

  const original = new Set(menu);
  const covered = new Set(w.after);
  const candidates = w.before.filter(a => original.has(a) && !covered.has(a) && directExitShape(a,map));
  if (!candidates.length || candidates.length > MAX_EXIT_OFFERS) return;
  const pieces = Object.values(state.pieces);
  if (pieces.length > MAX_PIECES) return;
  const enemy = goal.side;
  const theirs = infantryCount(env, exitedPieces(env, enemy));
  const ours = infantryCount(env, exitedPieces(env, own));
  if ([enemy, own].some((s, i) => {
    const current = i === 0 ? theirs : ours, view = v.exits[s];
    return !view || view.hs !== current.hs || view.smc !== current.smc;
  })) return; // stale or incompatible view
  const hsNeededBefore = goal.hsEquivalents + rate * ours.hs;
  if (!Number.isSafeInteger(hsNeededBefore) ||
      theirs.hs >= hsNeededBefore && theirs.smc >= goal.smc) return;

  // Mirror the same two-side next Player Turn boundary as the rules.
  const { turns, halfFinalTurn } = gameTurns(env);
  const rivalTurn = state.turn + Number(enemy === scenario.firstSide);
  if (rivalTurn > turns || halfFinalTurn && rivalTurn === turns && enemy !== scenario.firstSide) return;
  // This public time shift is used only to read the next turns' exit gates.
  // It is not a forecast state, action validator, or replacement ruleset.
  const upcoming = rivalTurn === state.turn ? env : engine.env({...state, turn: rivalTurn, attacker: enemy});
  const rivalGates = exitHexes(upcoming, enemy);
  if (!rivalGates?.size || rivalGates.size > MAX_GATES) return;
  const passable = (h: string) => !!map.hex(h) && inPlay(env,h) && Number.isFinite(terrainOf(env,h).mf);
  const lane = new Map([...rivalGates].filter(passable).map(g => [g, new Set([g,...map.neighbors(g).filter(passable)])]));
  if (!lane.size) return;
  const active = (p: Piece) => {
    const h = ground(p);
    return h && passable(h) && !state.hexMarkers[h]?.cc && isGoodOrder(env,p) &&
      !isPinned(p) && (mmc(env,p) || smc(env,p)) ? h : undefined;
  };
  const stagedPieces = pieces.filter(p => {
    if (p.side !== enemy) return false;
    const h = active(p), gates = h ? exitHexes(upcoming,enemy,p.id) : undefined;
    return !!h && !!gates && [...gates].some(g => lane.get(g)?.has(h));
  });
  const staged = infantryCount(env,stagedPieces); // single count per ID across all lanes
  if (theirs.hs + staged.hs < hsNeededBefore || theirs.smc + staged.smc < goal.smc) return;

  const allowed = exitHexes(env,own);
  if (!allowed?.size || allowed.size > MAX_GATES) return;
  const moving = moveState(env)?.units ?? [];
  if (moving.length !== v.moving.length || moving.some(id => !v.moving.includes(id))) return;
  const activeFriends = pieces.flatMap(p => {
    if (p.side !== own || !mmc(env,p)) return [];
    const h = active(p);
    return h ? [{ p, h, hs: infantryCount(env,[p]).hs }] : [];
  });
  function keepCover(gate: string, omit: ReadonlySet<string>) {
    const near = new Set(map.neighbors(gate).filter(passable));
    const cells = new Set<string>();
    let gateHs = 0, nearHs = 0;
    for (const { p, h, hs } of activeFriends) {
      if (omit.has(p.id)) continue;
      if (h === gate) gateHs += hs;
      else if (near.has(h)) { nearHs += hs; cells.add(h); }
    }
    return { gateHs, nearHs, nearCells: cells.size };
  }
  // Prefer retained direct occupation, then the least adequate exit
  // conversion, then more residual coverage. Exact ties leave the A1 pick:
  // a heuristic cannot distinguish two equally valued original options.
  const strength = (r: BankingRecord) => [Number(r.remaining.gateHs > 0), -r.surcharge,
    r.remaining.gateHs, r.remaining.nearCells, r.remaining.nearHs];
  const compare = (a: BankingRecord, b: BankingRecord) => {
    const x = strength(a), y = strength(b);
    for (let i=0;i<x.length;i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
    return 0;
  };
  let best: { action: Action; record: BankingRecord } | undefined, tied = false;
  for (const a of candidates) {
    const ids = participants(a,moving), omit = new Set(ids);
    if (!ids.length || ids.length !== omit.size || ids.length > 4) continue;
    // The executable stack, not the incumbent action type, is authoritative.
    // In particular a legal single-unit wheel exit can split an active group
    // even when A1 proposed ending the whole move. Do not trade that duty.
    if (state.phase === 'MPh' && (ids.length !== moving.length || moving.some(id => !omit.has(id)))) continue;
    const group = ids.map(id=>state.pieces[id]);
    const gate = ground(group[0]);
    if (!gate || !allowed.has(gate) ||
        group.some(p => !p || p.side !== own || !mmc(env,p) || active(p) !== gate ||
          !exitHexes(env,own,p.id)?.has(gate))) continue;
    // Do not override another counter's placement, splitting a move group,
    // a serious conflicting duty, or a redeployment to another exit gate.
    if (prior.type === 'advance' || prior.type === 'move.step') {
      const current = participants(prior,moving), destination = String(prior.to);
      if (current.length !== ids.length || current.some(id=>!omit.has(id)) || !isGroundLoc(destination) ||
          allowed.has(destination) && destination !== gate) continue;
    }
    const to = typeof a.to === 'string' ? a.to : undefined;
    if (to && !map.offboardNeighbors(to).onboard.includes(gate)) continue;
    const surcharge = rate * infantryCount(env,group as Piece[]).hs;
    const hsNeededAfter = hsNeededBefore + surcharge;
    if (!Number.isSafeInteger(hsNeededAfter) ||
        !crossesThreshold(theirs,staged,hsNeededBefore,goal.smc,surcharge)) continue;
    const remaining = keepCover(gate,omit);
    if (!(remaining.gateHs > 0 || remaining.nearCells >= 2 && remaining.nearHs >= 2)) continue;
    if (engine.validate(state,a) !== null) continue;
    const record: BankingRecord = { guard:'L14B.cover', units:ids, gate,
      ...(to ? {to} : {}), source:a.type as BankingRecord['source'], theirs, ours, staged,
      neededSmc:goal.smc, rivalTurn, hsNeededBefore, hsNeededAfter, surcharge,
      staying:keepCover(gate,new Set()), remaining };
    const delta = best ? compare(record,best.record) : 1;
    if (delta > 0) { best = { action:a, record }; tied = false; }
    else if (!delta && best && (record.gate !== best.record.gate ||
      record.units.length !== best.record.units.length || record.units.some(id=>!best!.record.units.includes(id))))
      tied = true;
    // Equivalent ways of sending exactly the same group out the same gate
    // are not conflicting decisions: retain the first original engine offer.
  }
  return tied ? undefined : best;
}

export function comparePhase3V20E(version: number, menu: Menu, draw: () => number,
  v: View, engine: Reader, env: QueryEnv): ReturnType<typeof comparePhase3V20> & { banking?: BankingRecord } {
  let witnessed: Witness | undefined;
  const base = comparePhase3V20(version,menu,draw,{...v, observeNonurgentExitCover(before,after) {
    witnessed = {before,after};
  }});
  if (base.action !== base.incumbent) return base; // never override A1's own market decision
  const alternative = witnessed ? banking(engine,env,menu,v,base.action,witnessed) : undefined;
  return alternative ? {...base, action:alternative.action, priced:true, banking:alternative.record} : base;
}
