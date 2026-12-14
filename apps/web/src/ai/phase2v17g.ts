import { COUNTERS } from '@asl/content';
import type { Action } from '@asl/engine';
import { directorsOf, fireMarker, isMmcDef, p2d6, wounds,
  type FireDeclaration, type VictoryCondition } from '@asl/rules';
import { choosePhase2V16 } from './phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];

function leaves(g: VictoryCondition): VictoryCondition[] {
  return g.kind === 'all' || g.kind === 'any' ? g.of.flatMap(leaves) : [g];
}

/** Value a participant which is currently necessary for a scoring route.
 * The alternate condition counts unbroken markers even if pinned. */
function pivotal(v: View): Set<string> {
  const critical = new Set<string>();
  const live = Object.values(v.pieces ?? {}).filter(p =>
    p.side === v.side && p.loc.kind === 'hex' && !p.tags.broken);
  for (const g of v.victory.flatMap(leaves)) {
    if (g.kind === 'exitForce' && g.side === v.side) {
      const remaining = g.smc - (v.exits[v.side]?.smc ?? 0);
      const helpers = live.filter(p => COUNTERS[p.defId]?.kind === 'leader');
      if (remaining > 0 && helpers.length <= remaining)
        for (const p of helpers) critical.add(p.id);
    }
    if (g.kind === 'noGoodOrderEnemyIn' && g.side !== v.side && g.unbroken &&
        g.mmcOnly && !g.buildings && !g.allUnits) {
      const eligible = live.filter(p => {
        const d = COUNTERS[p.defId];
        return d && isMmcDef(d) && p.loc.kind === 'hex' && g.hexes.includes(p.loc.hex);
      });
      if (eligible.length === (g.atMost ?? 0) + 1)
        for (const p of eligible) critical.add(p.id);
    }
  }
  return critical;
}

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
function cost(d: FireDeclaration, v: View, critical: Set<string>) {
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
      loss += impact * (critical.has(u.id) ? 2 : 1);
    }
    total += p2d6(roll) * loss;
  }
  return total;
}

export function choosePhase2V17G(version: number, actions: readonly Action[], random: () => number,
  view: View): Action {
  if (version !== 17) throw Error('Unknown phase-two version: ' + version);
  const quote = view.expectation;
  if (view.phase !== 'MPh' || !quote || !actions.some(a => a.type === 'defPass') ||
      !actions.some(a => a.type === 'defFire'))
    return choosePhase2V16(16, actions, random, view);
  const critical = pivotal(view);
  // Don't reorder, filter or extend the incumbent's original quote window.
  return choosePhase2V16(16, actions, random, { ...view, expectation(a) {
    const raw = quote(a);
    return raw === undefined || a.type !== 'defFire' ? raw :
      Math.max(0, raw - cost(a.decl as FireDeclaration, view, critical));
  } });
}
