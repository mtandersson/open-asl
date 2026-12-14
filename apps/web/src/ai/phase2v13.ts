import { boardHexes, COUNTERS } from '@asl/content';
import type { Action } from '@asl/engine';
import { isMmcDef, SK1_TERRAIN, type CcAttack, type FireDeclaration, type VictoryCondition } from '@asl/rules';
import { choosePhase2V12 } from './phase2v12';

type View = Parameters<typeof choosePhase2V12>[3];
type Menu = readonly Action[];

function leaves(v: VictoryCondition): VictoryCondition[] {
  return v.kind === 'all' || v.kind === 'any' ? v.of.flatMap(leaves) : [v];
}

/** Value the one ordinary recovery per player-turn by expected restored
 * capacity. Use only printed values and visible tags, not future rolls. */
function recoveryMenu(actions: Menu, v: View): Menu {
  const ordinary = new Map<Action, number>();
  const occupied = new Set<string>();
  const leaders = new Map<Action, string>();
  const terrain = boardHexes(v.board);
  const sites = new Set([...(v.goals ?? []), ...v.exitHexes]);
  for (const a of actions) {
    if (a.type !== 'rally.selfRally') continue;
    const p = v.pieces?.[String(a.unit)];
    if (!p || p.side !== v.side || p.loc.kind !== 'hex') continue;
    const def = COUNTERS[p.defId];
    if (!def) continue;
    const h = p.loc.hex;
    if (def.kind === 'leader') leaders.set(a, h);
    if (!isMmcDef(def) || def.selfRally) continue;
    occupied.add(h);
    const cover = SK1_TERRAIN[v.boardRules?.terrain[h] ?? terrain[h]?.terrain ?? '']?.rallyCover;
    const threshold = def.brokenMorale - 1 + (cover ? 1 : 0) - (p.tags.dm ? 4 : 0);
    // The denominator (36) is common; a natural twelve never succeeds.
    let ways = 0;
    for (let sum = 2; sum <= Math.min(11, threshold); sum++) ways += 6 - Math.abs(7 - sum);
    ordinary.set(a, ways * (def.kind === 'squad' ? 2 : 1) * (sites.has(h) ? 1.5 : 1));
  }
  // An eligible leader sharing a cell can unlock assisted attempts there
  // without spending the limited slot. Re-evaluate the menu after the roll.
  const unlock = actions.filter(a => leaders.has(a) && occupied.has(leaders.get(a)!));
  if (unlock.length) return unlock;
  if (ordinary.size > 1) {
    const best = Math.max(...ordinary.values());
    return actions.filter(a => !ordinary.has(a) || ordinary.get(a) === best);
  }
  return actions;
}

/** Do not choose a voluntary empty declaration at random when an actual
 * simultaneous contest is available. These are whole legal menu options. */
function contestMenu(actions: Menu): Menu {
  const size = actions.map(a => Array.isArray(a.attacks) ?
    (a.attacks as CcAttack[]).reduce((n, x) => n + x.attackers.length, 0) : 0);
  const best = Math.max(...size);
  return best > 0 ? actions.filter((_, i) => size[i] === best) : actions;
}

/** When guarding a scoring site, a counter already there may not need
 * mobility. Preserve the option of moving if the opponent has already
 * reached the threshold. Neither the map nor opponent identity is an input. */
function anchors(v: View): Set<string> {
  const goal = v.victory.flatMap(leaves).find(g => g.kind === 'controlHexes' || g.kind === 'exitForce');
  if (goal && goal.side !== v.side) {
    if (goal.kind === 'exitForce' && goal.perEnemyHsExit) {
      const their = v.exits[goal.side] ?? { hs: 0, smc: 0 };
      const required = goal.hsEquivalents + goal.perEnemyHsExit * (v.exits[v.side]?.hs ?? 0);
      if (their.hs < required || their.smc < goal.smc) return new Set(v.exitHexes);
    }
    if (goal.kind === 'controlHexes') {
      const held = goal.hexes.filter(h => v.control[h] === goal.side).length;
      // At lower pressure L12 already takes these opportunities.
      if (held >= 2 * goal.atLeast / 3 && held < goal.atLeast)
        return new Set(goal.hexes.filter(h => v.control[h] === v.side));
    }
  }
  return new Set();
}

function preparation(actions: Menu, random: () => number, v: View): Action {
  const sites = anchors(v);
  if (!sites.size || !v.expectation) return choosePhase2V12(12, actions, random, v);
  const ours = new Set(Object.values(v.pieces ?? {}).flatMap(p =>
    p.side === v.side && p.loc.kind === 'hex' ? [p.loc.hex] : []));
  const values = new Map<Action, number | undefined>();
  const expectation = (a: Action) => {
    if (!values.has(a)) values.set(a, v.expectation!(a));
    return values.get(a);
  };
  // Stay within the existing first-24 contract; each estimate is made once.
  const idle = actions.filter(a => a.type === 'fire' || a.type === 'defFire').slice(0, 24)
    .filter(a => {
      if (a.type !== 'fire') return false;
      const d = a.decl as FireDeclaration;
      if (!d.units.length || ours.has(d.target)) return false;
      return d.units.every(id => {
        const loc = v.pieces?.[id]?.loc;
        return loc?.kind === 'hex' && sites.has(loc.hex);
      }) && (expectation(a) ?? 0) >= 0.15;
    });
  return choosePhase2V12(12, idle.length ? idle : actions, random, { ...v, expectation });
}

/** L13: spend limited opportunities where they can change the position.
 * All other choices, including setup and compulsory actions, inherit L12. */
export function choosePhase2V13(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 13) throw Error('Unknown phase-two version: ' + version);
  let choices = actions;
  if (actions.length > 1) {
    if (view.phase === 'RPh') choices = recoveryMenu(actions, view);
    if (actions.every(a => a.type === 'cc.declare')) choices = contestMenu(actions);
    if (view.phase === 'PFPh' && actions.some(a => a.type === 'endPhase'))
      return preparation(actions, random, view);
  }
  return choosePhase2V12(12, choices, random, view);
}
