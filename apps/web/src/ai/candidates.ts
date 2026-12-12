import type { Action, Piece } from '@asl/engine';
import { chooseBaseline } from './baseline';

export interface Position {
  side: string;
  phase: string;
  goals?: readonly string[];
  pieces?: Readonly<Record<string, Piece>>;
}

// Offset-board approximation for ranking only; legality always comes from the engine.
function distance(a: string, b: string): number {
  const pos = (h: string) => {
    const m = /^[a-z]+([A-Z]+)([0-9]+)$/.exec(h);
    if (!m) return null;
    const x = m[1]!.charCodeAt(0) - 65 + 26 * (m[1]!.length - 1);
    return { x, y: Number(m[2]) - Math.floor(x / 2) };
  };
  if (a === b) return 0;
  const p = pos(a), q = pos(b);
  if (!p || !q) return 100;
  const x = p.x - q.x, y = p.y - q.y;
  return Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y));
}

export function chooseCandidate(version: number, actions: readonly Action[], random: () => number, context?: Position): Action {
  if (!Number.isInteger(version) || version < 0 || version > 10) throw new RangeError('Unknown policy');
  if (version === 0 || actions.length < 2) return chooseBaseline(actions, random);
  const goals = context?.goals ?? [];
  const pieces = Object.values(context?.pieces ?? {});
  const side = context?.side ?? actions[0]!.side;
  const occupied = (friend: boolean) => pieces.flatMap(p =>
    (p.side === side) === friend && p.loc.kind === 'hex' && !p.tags.broken ? [p.loc.hex] : []);
  const own = occupied(true), other = occupied(false);
  const minDist = (h: string, targets: readonly string[]) =>
    targets.length ? Math.min(...targets.map(t => distance(h, t))) : 0;
  const best = (scores: number[]) => Math.max(...scores);
  function score(a: Action): number {
    const to = typeof a.to === 'string' ? a.to : '';
    const n = Array.isArray(a.units) ? a.units.length : 0;
    const d = a.decl as {units?: string[]; sw?: string[]; directors?: string[]; target?: string} | undefined;
    let value = 0;
    if (version >= 1 && ['move.cancel', 'move.drop', 'sw.destroy', 'rally.transfer'].includes(a.type)) value -= 3;
    if (version >= 2) {
      if (['rally.rallyAll', 'rally.selfRally', 'rally.rally', 'rally.repair'].includes(a.type)) value += 3;
      if (['endPhase', 'defPass', 'move.end'].includes(a.type)) value -= 1;
    }
    if (version >= 3 && to && ['advance', 'move.step'].includes(a.type) && goals.length) {
      value += 18 - Math.min(16, minDist(to, goals));
    }
    if (version >= 4 && d && ['fire', 'defFire'].includes(a.type)) {
      value += (d.units?.length ?? 0) + (d.sw?.length ?? 0) + 0.6 * (d.directors?.length ?? 0);
    }
    if (version >= 5 && context?.phase === 'PFPh' && a.type === 'endPhase'
        && own.length && goals.length && own.some(h => minDist(h, goals) > 4)) value += 12;
    if (version >= 6 && to && goals.includes(to)) value += own.includes(to) ? -1 : 2;
    if (version >= 7 && (a.type === 'move.start' || a.type === 'advance')) value += n === 1 ? 1 : 0;
    if (version >= 8 && to && goals.length && other.length && ['advance', 'move.step'].includes(a.type)) {
      // Min backup over visible opponent tokens, not a simulator of the rules.
      const reply = Math.min(...other.map(h => Math.min(3, distance(to, h))));
      value += 0.35 * reply;
    }
    if (version >= 9 && to && goals.length && ['advance', 'move.step'].includes(a.type)) {
      // Surrogate chance tree: sample which visible opponent token contests a square,
      // then choose the best of up to four nearest future objectives. No game RNG.
      const near = goals.map(h => ({ h, cost: distance(to, h) })).sort((a,b) => a.cost - b.cost).slice(0, 4);
      let expected = 0;
      for (let i = 0; i < 6; i++) {
        const rival = other.length ? other[Math.floor(random() * other.length)] : undefined;
        expected += best(near.map(({h, cost}) => (own.includes(h) ? 0 : 1)
          + (rival && distance(rival, h) <= cost ? -1 : 0) - cost * 0.25));
      }
      value += expected / 6;
    }
    if (version >= 10 && a.type === 'advance' && Array.isArray(a.units) && !goals.includes(to)) {
      for (const id of a.units) {
        const loc = context?.pieces?.[String(id)]?.loc;
        if (loc?.kind === 'hex' && goals.includes(loc.hex)) value -= 22;
      }
    }
    return value;
  }
  const scores = actions.map(score);
  const high = best(scores);
  return chooseBaseline(actions.filter((_, i) => scores[i] === high), random);
}
