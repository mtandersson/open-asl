import type { Action, QueryEnv } from '@asl/engine';
import { otherSide, statics } from '../../../../packages/rules/src/common/pieces';
import { controlState, exitedPieces, exitHexes } from '../../../../packages/rules/src/sk1/scenario';
import { terrainOf } from '../../../../packages/rules/src/sk1/terrain';
import { isGoodOrder, mmc, smc } from '../../../../packages/rules/src/sk1/status';
import type { choosePhase2V16 } from './phase2v16';

type View = Parameters<typeof choosePhase2V16>[3];
export interface BuildingObjective {
  sites: { id: string; hexes: string[]; owner?: string; blocked: boolean }[];
  side: string;
  quota: number;
  exitedMmc: number;
  perEnemyExit: number;
  original: View['victory'];
}

/** Open games only. Supply engine.env(redactState(...)), never a full hidden state.
 * One record per actual building, not one per cell. Use the same exit unit
 * definition as the engine's controlBuildings outcome, including half squads. */
export function buildingObjective(env: QueryEnv, actor?: string): BuildingObjective | undefined {
  const { scenario, map } = statics(env);
  const [goal] = scenario.victory;
  if (goal?.kind !== 'controlBuildings') return undefined;
  if (scenario.victory.length !== 1 || goal.immediate || goal.moreThanEnemy ||
      new Set(goal.buildings).size !== goal.buildings.length || !goal.buildings.length)
    throw Error('Unsupported building objective');
  const owned = controlState(env).buildings;
  const footprints = new Map(goal.buildings.map(id => [id, [] as string[]]));
  for (const h of map.hexes()) if (h.buildingId) footprints.get(h.buildingId)?.push(h.id);
  // The actual rule checks presence anywhere, not merely the selected
  // waypoint. Broken personnel still count, and a pending CC freezes control.
  const occupied = new Set<string>();
  for (const p of Object.values(env.state.pieces)) {
    if (p.loc.kind === 'hex' && p.side !== (actor ?? goal.side) && (mmc(env,p) || smc(env,p)))
      occupied.add(p.loc.hex);
  }
  const sites = goal.buildings.map(id => {
    const hexes = footprints.get(id)!;
    if (!hexes.length) throw Error('Missing scoring footprint: ' + id);
    return { id, hexes: hexes.sort(), owner: owned[id], blocked: hexes.some(h => occupied.has(h) || !!env.state.hexMarkers[h]?.cc) };
  });
  const exitedMmc = exitedPieces(env, otherSide(env.state, goal.side)).filter(p => mmc(env,p)).length;
  const perEnemyExit = goal.perEnemyExit ?? 0;
  return { sites, side: goal.side, quota: goal.atLeast + perEnemyExit * exitedMmc,
    exitedMmc, perEnemyExit, original: structuredClone(scenario.victory) };
}

/** Compatibility lens for every seat, never used to adjudicate a result.
 * Give the legacy ranker one waypoint per building. Where possible show
 * an actually offered entrance instead of a different part of that site.
 * Its waypoint ownership reflects building control, not cell occupancy.
 * Only explicit legal scoring exits get priority; never invent an action. */
export function adaptBuildingObjective(env: QueryEnv, context: View, options: readonly Action[]):
  { context: View & { buildings?: BuildingObjective }; options: readonly Action[] } {
  const buildings = buildingObjective(env,context.side);
  if (!buildings) return { context, options };
  const { map } = statics(env);
  const offered = new Set(options.flatMap(a =>
    (a.type === 'advance' || a.type === 'move.step') && typeof a.to === 'string' ? [a.to] : []));
  const control = { ...context.control };
  const blocked = new Set<string>();
  const terrain: Record<string,string> = {};
  const impassable = new Set<string>();
  for (const h of context.allHexes) {
    const t = terrainOf(env,h);
    terrain[h] = t.id;
    if (!Number.isFinite(t.mf)) impassable.add(h);
  }
  const goals = buildings.sites.map(({ hexes, owner, blocked: contested }) => {
    const h = hexes.find(x => offered.has(x)) ?? hexes[0]!;
    if (contested) blocked.add(h);
    if (owner) control[h] = owner;
    else delete control[h];
    return h;
  });
  // Never let an inherited territory score pass over an offered entry.
  // Non-entry phases, unrelated reactions, and virtual sideways moves
  // cannot satisfy this predicate. Only consider the original menu.
  const incoming = (id: string) => {
    const p = env.state.pieces[id];
    return p && p.side === context.side && p.loc.kind === 'offboard' && p.loc.edge !== 'exited';
  };
  const entries = options.filter(a => {
    if (a.type === 'move.start') return Array.isArray(a.units) && a.units.some(incoming);
    if (typeof a.to !== 'string' || !map.hex(a.to)) return false;
    return a.type === 'move.step' ? context.moving.some(incoming) :
      a.type === 'advance' && Array.isArray(a.units) && a.units.some(incoming);
  });
  const exits = context.side !== buildings.side && buildings.perEnemyExit > 0
    ? options.filter(a => {
      if (a.type === 'move.start' && Array.isArray(a.units)) {
        return a.units.some(id => {
          const p = env.state.pieces[String(id)];
          return p && p.side === context.side && p.loc.kind === 'hex' && mmc(env,p) &&
            isGoodOrder(env,p) && exitHexes(env,context.side,p.id)?.has(p.loc.hex);
        });
      }
      const out = (a.type === 'advance' || a.type === 'move.step') &&
        typeof a.to === 'string' && !map.hex(a.to) && map.offboardHex(a.to);
      const ids = a.type === 'move.exit' ? [a.unit] :
        !out ? [] : a.type === 'move.step' ? context.moving : Array.isArray(a.units) ? a.units : [];
      return ids.some(id => {
        const p = env.state.pieces[String(id)];
        return p && p.side === context.side && p.loc.kind === 'hex' && mmc(env,p);
      });
    }) : [];
  // The actual quota and achieved flag remain untouched. Continue seeking
  // a surplus while a visible, eligible enemy scorer can still leave from
  // an open edge after the collecting side's turn (not a predicted exit).
  const sc = statics(env).scenario;
  const rival = otherSide(env.state,buildings.side);
  const later = context.turn < sc.turns || (!sc.halfFinalTurn && sc.firstSide === buildings.side &&
    env.state.attacker === buildings.side);
  const pressure = later && context.side === buildings.side && buildings.perEnemyExit > 0 &&
    Object.values(env.state.pieces).some(p => p.side === rival && p.loc.kind === 'hex' &&
      mmc(env,p) && isGoodOrder(env,p) && exitHexes(env,rival,p.id)?.has(p.loc.hex));
  return { context: { ...context, buildings, goals, control, boardRules: { terrain, impassable, blocked, pressure },
    victory: [{ kind:'controlHexes', side: buildings.side, hexes: goals, atLeast: buildings.quota }] },
    options: entries.length ? entries : exits.length ? exits : options };
}
