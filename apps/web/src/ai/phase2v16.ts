import { boardHexes, COUNTERS } from '@asl/content';
import type { Action } from '@asl/engine';
import { isMmcDef, SK1_TERRAIN, type VictoryCondition } from '@asl/rules';
import { choosePhase2V15 } from './phase2v15';

type View = Parameters<typeof choosePhase2V15>[3];
type Menu = readonly Action[];

function leaves(vc: VictoryCondition): VictoryCondition[] {
  return vc.kind === 'all' || vc.kind === 'any' ? vc.of.flatMap(leaves) : [vc];
}

/** Value the number of recoveries which need not compete for the single
 * ordinary self-recovery slot. This is potential, not a legality test. */
function ledger(v: View) {
  const available = new Map<string, number>();
  const waiting = new Map<string, number>();
  const blocked = new Set<string>();
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.loc.kind !== 'hex') continue;
    const h = p.loc.hex;
    const def = COUNTERS[p.defId];
    if (!def || !(isMmcDef(def) || def.kind === 'leader')) continue;
    if (p.side !== v.side) { blocked.add(h); continue; }
    if (def.kind === 'leader' && !p.tags.broken)
      available.set(h, (available.get(h) ?? 0) + 1);
    if (isMmcDef(def) && p.tags.broken && !def.selfRally)
      waiting.set(h, (waiting.get(h) ?? 0) + (def.kind === 'squad' ? 2 : 1));
  }
  const slots = (h: string) => blocked.has(h) ? 0 : available.get(h) ?? 0;
  const demand = (h: string) => blocked.has(h) ? 0 : waiting.get(h) ?? 0;
  return { slots, demand };
}

/** RtPh was formerly uniform even when an eligible co-location was
 * available. Compare marginal improvements, including the legal option
 * to finish. Never fabricate a stop when the menu requires another step. */
function restore(menu: Menu, v: View): Menu {
  if (!menu.some(a => a.type === 'rout.step')) return menu;
  const { slots } = ledger(v);
  const terrain = boardHexes(v.board);
  const goals = new Set([...(v.goals ?? []), ...v.exitHexes]);
  const cover = (h: string) => !!SK1_TERRAIN[v.boardRules?.terrain[h] ?? terrain[h]?.terrain ?? '']?.rallyCover;
  const value = (h: string) => (cover(h) ? 6 : 0) + (slots(h) ? 9 : 0) + (goals.has(h) ? 1 : 0);
  const stay = menu.filter(a => a.type === 'rout.stop' || a.type === 'endPhase');
  let best = stay.length ? 0 : -Infinity;
  const choices = [...stay];
  for (const a of menu) {
    if (a.type !== 'rout.step') continue;
    const loc = v.pieces?.[String(a.unit)]?.loc;
    if (loc?.kind !== 'hex' || typeof a.to !== 'string') continue;
    // With no immediate shelter, prefer the offered one-step stop to
    // an unpriced chain of further rolls. Never leave a useful cell on a tie.
    const delta = value(a.to) - value(loc.hex) + (a.lowCrawl && !cover(a.to) ? 0.5 : 0) - 0.75;
    if (delta < best) continue;
    if (delta > best) { choices.length = 0; best = delta; }
    choices.push(a);
  }
  return choices.length ? choices : menu;
}

/** The marginal value of the *first* eligible partner in a cell depends
 * on how many pieces it helps. Never borrow an outstanding exit category,
 * and never divert a scoring MMC or a stack for this speculative gain. */
function pair(menu: Menu, v: View): Menu {
  if (v.met || v.turn >= v.turns) return menu;
  const step = v.phase === 'MPh';
  const finish = step ? 'move.end' : 'endPhase';
  if (!menu.some(a => a.type === finish)) return menu;
  const options = menu.filter(a => a.type === (step ? 'move.step' : 'advance'));
  if (!options.length) return menu;
  if (v.victory.flatMap(leaves).some(g => g.kind === 'exitForce' && g.side === v.side &&
      g.smc > (v.exits[v.side]?.smc ?? 0))) return menu;
  const { slots, demand } = ledger(v);
  const departures = new Set<Action>();
  const gains: Action[] = [];
  let best = 0;
  for (const a of options) {
    const ids: readonly string[] = step ? v.moving : Array.isArray(a.units) ? a.units : [];
    if (ids.length !== 1 || typeof a.to !== 'string') continue;
    const p = v.pieces?.[ids[0]!];
    if (!p || p.side !== v.side || p.loc.kind !== 'hex' || p.tags.broken ||
        COUNTERS[p.defId]?.kind !== 'leader') continue;
    const from = p.loc.hex;
    const cost = slots(from) === 1 ? demand(from) : 0;
    const benefit = slots(a.to) === 0 ? demand(a.to) : 0;
    if (benefit <= cost) {
      if (cost) departures.add(a);
      continue;
    }
    const gain = benefit - cost;
    if (gain < best) continue;
    if (gain > best) { best = gain; gains.length = 0; }
    gains.push(a);
  }
  if (gains.length) return gains;
  if (step && departures.size) return menu.filter(a => a.type === finish);
  return departures.size ? menu.filter(a => !departures.has(a)) : menu;
}

export function choosePhase2V16(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 16) throw Error('Unknown phase-two version: ' + version);
  let menu = actions;
  if (actions.length > 1) {
    if (view.phase === 'RtPh') menu = restore(actions, view);
    if (view.phase === 'MPh' || view.phase === 'APh') menu = pair(actions, view);
    // Removal takes effect only at the end of the phase and consumes no
    // recovery slot. Avoid passing over it once actual attempts are done.
    if (view.phase === 'RPh' && actions.some(a => a.type === 'rally.dmRemove'))
      menu = actions.filter(a => a.type !== 'endPhase');
  }
  return choosePhase2V15(15, menu, random, view);
}
