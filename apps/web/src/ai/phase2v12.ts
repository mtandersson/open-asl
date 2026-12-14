import { COUNTERS } from '@asl/content';
import type { Action } from '@asl/engine';
import { OPEN_STACK_LIMIT, type VictoryCondition } from '@asl/rules';
import { choosePhase2 } from './phase2';

type View = Parameters<typeof choosePhase2>[3];
type Menu = readonly Action[];
type Goal<K extends VictoryCondition['kind']> = Extract<VictoryCondition, { kind: K }>;

function leaves(vc: VictoryCondition): VictoryCondition[] {
  return vc.kind === 'all' || vc.kind === 'any' ? vc.of.flatMap(leaves) : [vc];
}

function units(a: Action, view: View): readonly string[] {
  if (a.type === 'move.exit') return [String(a.unit)];
  if (Array.isArray(a.units)) return a.units;
  return a.type === 'move.step' ? view.moving : [];
}

function hs(view: View, id: string) {
  const kind = COUNTERS[view.pieces?.[id]?.defId ?? '']?.kind;
  return kind === 'squad' ? 2 : kind === 'hs' || kind === 'crew' ? 1 : 0;
}

/** Lower bound on the utility of keeping an exit contested. Cashing all
 * counters raises the other side's score requirement but gives away the
 * destination. Keep two stacks per gate until a final response is needed. */
function conversionMenu(actions: Menu, view: View, goal: Goal<'exitForce'>): Menu {
  const rate = goal.perEnemyHsExit ?? 0;
  if (!rate || goal.side === view.side || !view.exitHexes.length) return actions;
  const theirs = view.exits[goal.side] ?? { hs: 0, smc: 0 };
  const threshold = goal.hsEquivalents + rate * (view.exits[view.side]?.hs ?? 0);
  const mustScore = view.turn === view.turns && theirs.hs >= threshold && theirs.smc >= goal.smc;
  const capacity = 2 * OPEN_STACK_LIMIT.se * new Set(view.exitHexes).size;
  const reserve = mustScore ? 0 : 2 * capacity;
  const live = Object.values(view.pieces ?? {}).reduce((sum, p) =>
    p.side === view.side && p.loc.kind === 'hex' && !p.tags.broken ? sum + hs(view, p.id) : sum, 0);
  return actions.filter(a => {
    const ids = units(a, view);
    const loc = view.pieces?.[ids[0] ?? '']?.loc;
    const origin = loc?.kind === 'hex' ? loc.hex : view.current;
    const atGate = !!origin && view.exitHexes.includes(origin);
    const conversion = a.type === 'move.exit' || (atGate &&
      (a.type === 'advance' || a.type === 'move.step') && !view.allHexes.includes(String(a.to)));
    if (!conversion && !(atGate && a.type === 'move.start')) return true;
    const amount = ids.reduce((n, id) => n + hs(view, id), 0);
    return amount > 0 && live - amount >= reserve;
  });
}

/** During the last stages of collection, take real scoring opportunities
 * before relying on an abstract path. Broken opposing counters still block
 * control, and a leader alone cannot claim a hex. */
function territoryMenu(actions: Menu, view: View, goal: Goal<'controlHexes'>,
  alternate?: Goal<'noGoodOrderEnemyIn'>): Menu {
  const owner = view.side === goal.side;
  const held = goal.hexes.filter(h => view.control[h] === goal.side).length;
  const pieces = Object.values(view.pieces ?? {});
  let choices = actions;
  if (!owner && alternate && alternate.side === goal.side && alternate.mmcOnly &&
      alternate.unbroken && !alternate.buildings && !alternate.allUnits) {
    // Don't voluntarily concede the last qualifying marker under a second
    // victory route just to gain pressure on another part of the board.
    const holders = new Set(pieces.filter(p => p.side === view.side && hs(view, p.id) &&
      !p.tags.broken && p.loc.kind === 'hex' && alternate.hexes.includes(p.loc.hex)).map(p => p.id));
    const margin = holders.size - (alternate.atMost ?? 0);
    if (margin > 0) {
      choices = choices.filter(a => {
        if ((a.type !== 'advance' && a.type !== 'move.step') ||
            alternate.hexes.includes(String(a.to))) return true;
        return units(a, view).filter(id => holders.has(id)).length < margin;
      });
    }
  }
  if (owner ? held !== goal.atLeast - 1 : held < goal.atLeast) return choices;
  const blocked = new Set(pieces.flatMap(p => p.side !== view.side && p.loc.kind === 'hex' &&
    (hs(view, p.id) || COUNTERS[p.defId]?.kind === 'leader') ? [p.loc.hex] : []));
  const immediate = choices.filter(a => {
    if (a.type !== 'advance' && a.type !== 'move.step') return false;
    const to = String(a.to);
    if (!goal.hexes.includes(to) || blocked.has(to) || view.boardRules?.blocked.has(to)) return false;
    if (owner ? view.control[to] === goal.side : view.control[to] !== goal.side) return false;
    return units(a, view).some(id => hs(view, id) && !view.pieces?.[id]?.tags.broken);
  });
  return immediate.length ? immediate : choices;
}

/** L12: preserve marginal objectives, then rank the remaining original
 * actions with the frozen generic evaluator. The engine is still the sole
 * authority on legality, including mandatory decisions and setup. */
export function choosePhase2V12(version: number, actions: Menu, random: () => number,
  view: View): Action {
  if (version !== 12) throw Error('Unknown phase-two version: ' + version);
  let choices = actions;
  if (actions.length > 1 && (view.phase === 'MPh' || view.phase === 'APh') &&
      actions.some(a => a.type === 'move.start' || a.type === 'move.exit' ||
        a.type === 'move.step' || a.type === 'advance')) {
    const rules = view.victory.flatMap(leaves);
    const goal = rules.find(v => v.kind === 'controlHexes' || v.kind === 'exitForce');
    if (goal?.kind === 'exitForce') choices = conversionMenu(actions, view, goal);
    if (goal?.kind === 'controlHexes' && !(view.side === goal.side && view.met))
      choices = territoryMenu(actions, view, goal, rules.find(v => v.kind === 'noGoodOrderEnemyIn'));
  }
  return choosePhase2(11, choices.length ? choices : actions, random, view);
}
