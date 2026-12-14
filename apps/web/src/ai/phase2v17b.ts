import { COUNTERS } from '@asl/content';
import type { Action } from '@asl/engine';
import { isMmcDef, type VictoryCondition } from '@asl/rules';
import { choosePhase2V16 } from './phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];
type Menu = readonly Action[];
type Goal = Extract<VictoryCondition, { kind: 'controlHexes' | 'exitForce' }>;

function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}

/** Value the outstanding categories against the *whole side's* public
 * available supply, not the contents of a single promising location.
 * This is a pressure estimate, not the engine's result calculation. */
function capacity(v: View, g: Goal) {
  const ordinary = new Map<string, number>();
  const specialists = new Set<string>();
  const pending = new Set<string>();
  for (const p of Object.values(v.pieces ?? {})) {
    if (p.side !== g.side || p.loc.kind !== 'hex' || p.tags.broken || p.tags.pinned) continue;
    const def = COUNTERS[p.defId];
    if (!def) continue;
    if (isMmcDef(def)) ordinary.set(p.id, def.kind === 'squad' ? 2 : 1);
    else if (def.kind === 'leader') specialists.add(p.id);
    else continue;
    if (!p.tags.moved && p.tags.fire !== 'prep' && !p.tags.firedSw) pending.add(p.id);
  }
  const ratio = (gap: number, supply: number) => gap <= 0 ? 0 : Math.min(1, gap / Math.max(1, supply));
  if (g.kind === 'controlHexes') {
    const gap = g.atLeast - g.hexes.filter(h => v.control[h] === g.side).length;
    // A single collector can contribute in more than one remaining turn.
    const load = ratio(gap, ordinary.size * Math.max(1, v.turns - v.turn + 1));
    return { ordinary, specialists, pending, load, rare: 0 };
  }
  const current = v.exits[g.side] ?? { hs: 0, smc: 0 };
  const raised = Object.entries(v.exits).reduce((n, [side, score]) =>
    n + (side === g.side ? 0 : score.hs * (g.perEnemyHsExit ?? 0)), 0);
  const load = ratio(g.hsEquivalents + raised - current.hs, [...ordinary.values()].reduce((a, b) => a + b, 0));
  const rare = ratio(g.smc - current.smc, specialists.size);
  return { ordinary, specialists, pending, load, rare };
}

type Supply = ReturnType<typeof capacity>;

/** Schedule ordinary scoring starts before committing a scarcer class.
 * Do not delay a conversion at the gate or replace a player's mandatory
 * decision. The next menu is priced afresh after every activation. */
function schedule(actions: Menu, v: View, g: Goal, supply: Supply): Menu {
  const { ordinary, specialists, load, rare } = supply;
  if (!specialists.size || !ordinary.size || (g.kind === 'controlHexes' ? !load : rare < load || !rare))
    return actions;
  const starts = actions.filter((a): a is Action & { units: string[] } =>
    a.type === 'move.start' && Array.isArray(a.units));
  if (!starts.some(a => a.units.some(id => specialists.has(id)))) return actions;
  if (g.kind === 'exitForce' && starts.some(a => a.units.some(id => {
    const loc = v.pieces?.[id]?.loc;
    return loc?.kind === 'hex' && v.exitHexes.includes(loc.hex);
  }))) return actions;
  const initial = starts.filter(a => a.units.length === 1 &&
    ordinary.has(String(a.units[0])));
  return initial.length ? initial : actions;
}

/** Adjust the existing public estimate, preserving the original 24-action
 * window. Reserve low-value responses while an uncommitted scarce category
 * could still move. Co-located spectators never count as movers. */
function price(v: View, g: Goal, supply: Supply): View {
  const quote = v.expectation;
  if (!quote || !v.moving.length) return v;
  const { ordinary, specialists, pending, load, rare } = supply;
  const group = v.moving.some(id => ordinary.has(id));
  const special = v.moving.some(id => specialists.has(id));
  if (!group && !special) return v;
  const laterSpecial = [...specialists].some(id => pending.has(id) && !v.moving.includes(id));
  const laterGroup = [...ordinary.keys()].some(id => pending.has(id) && !v.moving.includes(id));
  let weight = 1;
  if (g.kind === 'exitForce') {
    if (special && rare > 0) weight = 1.8 + 2.2 * rare;
    else if (group && load < rare && laterSpecial) weight = 0.65;
    else if (group && load > 0) weight = 1 + load;
  } else if (load > 0) {
    if (group) weight = 1 + 0.65 * load;
    else if (laterGroup) weight = 0.65;
  }
  if (weight === 1) return v;
  return { ...v, expectation(a) {
    const value = quote(a);
    return value !== undefined && a.type === 'defFire' ? weight * value : value;
  } };
}

export function choosePhase2V17B(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 17) throw Error('Unknown phase-two version: ' + version);
  let menu = actions, v = view;
  if (view.phase === 'MPh' && actions.length > 1 && !view.met &&
      actions.some(a => a.type === 'move.start' || a.type === 'defFire')) {
    const g = view.victory.flatMap(leaves).find(r => r.kind === 'controlHexes' || r.kind === 'exitForce');
    if (g && g.side === view.side && actions.some(a => a.type === 'endPhase'))
      menu = schedule(actions, view, g, capacity(view, g));
    else if (g && g.side !== view.side && actions.some(a => a.type === 'defPass'))
      v = price(view, g, capacity(view, g));
  }
  return choosePhase2V16(16, menu, random, v);
}
