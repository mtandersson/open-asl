import assert from 'node:assert/strict';
import { newGame } from '../packages/content/src/game';
import { SK_S19, SK_S7, SK_S8 } from '../packages/content/src/scenarios/skFree';
import { chosenSyntheticEntryProof } from './entry-window-fixture';
import { entryMode, windowProtocol } from './solo-s19-entry';
const { engine: e, state: base } = newGame(SK_S19, 's19-cc7-regression', { los: 'pixel' });
type State = typeof base;
const menu = (s: State) => e.legalActions(s, e.currentDecision(s)!.owner);
function until(s: State, ok: (s: State) => boolean) {
  for (let i = 0; i < 32 && !ok(s); i++) {
    assert.equal(s.turn, 1);
    const m = menu(s);
    s = e.submit(s, m.find((x) => x.type === 'endPhase') ?? m[0]!).state;
  }
  assert(ok(s));
  return s;
}
const off = until(base, (s) => e.currentDecision(s)?.kind === 'offboardSetup');
function check(s: State) {
  const m = menu(s),
    a = m[0]!,
    placements = { ...(a['placements'] as Record<string, string>) };
  const ids = Object.keys(placements);
  console.log(s.turn, s.attacker, m.length, placements);
  assert.equal(ids.length, s.attacker === 'am' ? 8 : 6);
  assert.equal(s.turn, 1);
  assert.equal(m.length, 1);
  assert.equal(a.type, 'setup.offboard');
  assert(!e.validate(s, a));
  delete placements[ids[0]!];
  for (const p of [placements, {}]) {
    const msg = e.validate(s, { ...a, placements: p });
    console.log(msg);
    assert.equal(msg, 'Place every unit before confirming');
  }
  return e.submit(s, a).state;
}
const first = check(off),
  mph = until(first, (s) => s.phase === 'MPh'),
  aph = until(mph, (s) => s.phase === 'APh');
const inf = Object.values(mph.pieces)
  .filter((p) => p.side === 'am' && p.loc.kind === 'offboard' && p.defId === 'am.747')
  .map((p) => p.id);
assert.equal(inf.length, 5);
const end = e.submit(
  aph,
  menu(aph).find((x) => x.type === 'endPhase')!,
);
console.log('elimination', end.events.filter((x) => x.type === 'piece.eliminated').length);
const ge = until(end.state, (s) => e.currentDecision(s)?.kind === 'offboardSetup');
assert.equal(ge.attacker, 'ge');
check(ge);
console.log(
  menu(aph)
    .filter((x) => x.type === 'advance' && x['to'] === 'yCC7')
    .map((x) => x['units']),
);
assert.equal(
  end.events.filter(
    (x) =>
      x.type === 'piece.eliminated' &&
      (x.payload as { reason?: string }).reason === 'failed to enter',
  ).length,
  8,
);
const dest = 'yCC7',
  candidate = inf[0]!;
const occupancy = (s: State) =>
  Object.values(s.pieces).filter(
    (p) => p.loc.kind === 'hex' && p.loc.hex === dest && p.defId === 'am.747',
  ).length;
const single = (s: State, id: string) =>
  menu(s).find(
    (x) =>
      x.type === 'advance' &&
      x['to'] === dest &&
      JSON.stringify(x['units']) === JSON.stringify([id]),
  );
let phase = aph;
for (let n = 1; n <= 3; n++) {
  assert.equal(occupancy(phase), n);
  const first = menu(phase)[0]!;
  const adv = {
    type: 'advance',
    side: first.side,
    decisionId: first.decisionId,
    to: dest,
    units: [candidate],
  };
  const msg = e.validate(phase, adv);
  console.log('APh occupancy', n, 'single', !!single(phase, candidate), msg);
  assert.equal(!!single(phase, candidate), n < 3);
  assert.equal(!msg, n < 3);
  if (n === 3) assert.match(msg!, /Stacking limit: 3/);
  if (n < 3) phase = e.submit(phase, single(phase, inf[n]!)!).state;
  // Copy the same occupancy into a synthetic MPh snapshot, holding other eligibility flags fixed.
  const m = structuredClone(mph);
  for (let i = 1; i < n; i++) m.pieces[inf[i]!]!.loc = { kind: 'hex', hex: dest };
  const start = menu(m).find(
    (x) => x.type === 'move.start' && JSON.stringify(x['units']) === JSON.stringify([candidate]),
  )!;
  const mid = e.submit(m, start).state;
  const step = menu(mid).find((x) => x.type === 'move.step' && x['to'] === dest);
  const d = e.currentDecision(mid)!;
  const denial = e.validate(mid, { type: 'move.step', side: 'am', decisionId: d.id, to: dest });
  console.log('MPh occupancy', n, 'single', !!step, denial);
  assert.equal(!!step, n < 3);
  assert.equal(!denial, n < 3);
  if (n === 3) assert.match(denial!, /Stacking limit: 3/);
}
const leader = Object.values(phase.pieces).find((p) => p.side === 'am' && p.defId === 'am.L92')!;
assert(single(phase, leader.id));
const away = menu(phase).find(
  (a) =>
    a.type === 'advance' &&
    a['to'] !== dest &&
    (a['units'] as string[]).some((id) => {
      const p = phase.pieces[id]!;
      return p.loc.kind === 'hex' && p.loc.hex === dest;
    }),
)!;
phase = e.submit(phase, away).state;
assert.equal(occupancy(phase), 2);
assert(single(phase, candidate));
console.log('PASS: leader still offered at capacity; vacating restored squad entry');

import { experimentalS19, defer, protocol } from './entry-window';
const { engine: x, state: initial } = experimentalS19();
assert.equal(initial.rulesetId, protocol);
assert.notEqual(x.ruleset.versionHash, e.ruleset.versionHash);
const offers = (s: State) => x.legalActions(s, x.currentDecision(s)!.owner);
function next(s: State, stop: (s: State) => boolean) {
  for (let i = 0; i < 60 && !stop(s); i++) {
    assert(s.turn <= 4 && !s.result);
    const options = offers(s);
    s = x.submit(s, options.find((a) => a.type === 'endPhase') ?? options[0]!).state;
  }
  assert(stop(s));
  return s;
}
const offboard = (s: State) => x.currentDecision(s)?.kind === 'offboardSetup';
let staged = next(initial, offboard);
assert.deepEqual(
  offers(staged).map((a) => a.type),
  ['setup.offboard', defer],
);
const stepDelay = (s: State) => {
  const a = offers(s).find((a) => a.type === defer)!;
  assert(a);
  const normal = offers(s)[0]!;
  const ids = Object.keys(normal['placements'] as object);
  assert(x.validate(s, { ...a, units: [ids[0]] }));
  assert(x.validate(s, { ...a, turn: 5 }));
  assert(x.validate(s, { ...a, side: 'other' }));
  assert(x.validate(s, { ...normal, placements: {} }));
  const placed = x.submit(s, normal).state;
  assert(x.validate(placed, a));
  assert(!offers(placed).some((v) => v.type === defer));
  const after = x.submit(s, a).state;
  for (const id of ids) {
    assert.equal(after.pieces[id]!.tags['entryTurn'], s.turn + 1);
    assert.deepEqual(after.pieces[id]!.loc, s.pieces[id]!.loc);
  }
  return after;
};
const amid = stepDelay(staged);
const ge1 = next(amid, offboard);
assert.equal(ge1.attacker, 'ge');
assert.equal(ge1.turn, 1);
const gehold = stepDelay(ge1);
const am2 = next(gehold, offboard);
assert.equal(am2.attacker, 'am');
assert.equal(am2.turn, 2);
assert.deepEqual(offers(am2)[0]!['placements'], offers(staged)[0]!['placements']);
stepDelay(am2);
const placed2 = x.submit(am2, offers(am2)[0]!).state;
const a2 = next(placed2, (s) => s.phase === 'APh');
const missed = x.submit(
  a2,
  offers(a2).find((a) => a.type === 'endPhase')!,
);
assert.equal(
  missed.events.filter(
    (v) =>
      v.type === 'piece.eliminated' &&
      (v.payload as { reason?: string }).reason === 'failed to enter',
  ).length,
  8,
);
const ge2 = next(missed.state, offboard);
assert.equal(ge2.attacker, 'ge');
assert.equal(ge2.turn, 2);
assert.deepEqual(offers(ge2)[0]!['placements'], offers(ge1)[0]!['placements']);
const last = structuredClone(am2);
last.turn = 6;
for (const p of Object.values(last.pieces)) if (p.tags['entryTurn'] === 2) p.tags['entryTurn'] = 6;
assert(!offers(last).some((a) => a.type === defer));
assert(
  x.validate(last, {
    ...offers(am2).find((a) => a.type === defer)!,
    decisionId: x.currentDecision(last)!.id,
  }),
);
assert.equal(menu(off).length, 1);
console.log(
  'PASS: both whole groups T1→T2; same placements; T2 repeat option; no subset, stale, final-turn deferral; declared T2 still due',
);

import { buildingObjective } from '../apps/web/src/ai/buildingAdapter';
import { exitedPieces } from '../packages/rules/src/sk1/scenario';
// Defer GE as a full group until the first permitted exit turn. No scoring by an offboard-only unit.
const ge3 = next(stepDelay(ge2), offboard);
assert.equal(ge3.turn, 3);
const ge4 = next(stepDelay(ge3), offboard);
assert.equal(ge4.turn, 4);
const dueIds = Object.keys(offers(ge4)[0]!['placements'] as object);
const entrant = dueIds[2]!,
  absent = dueIds[3]!;
function enterOn(s: State) {
  const m = next(x.submit(s, offers(s)[0]!).state, (u) => u.phase === 'MPh');
  const a = offers(m).find(
    (v) => v.type === 'move.start' && JSON.stringify(v['units']) === JSON.stringify([entrant]),
  )!;
  assert(a);
  const moving = x.submit(m, a).state;
  const attempt = {
    type: 'move.exit',
    side: 'ge',
    unit: entrant,
    decisionId: x.currentDecision(moving)!.id,
  };
  assert(x.validate(moving, attempt));
  const step = offers(moving).find((v) => v.type === 'move.step' && v['to'] === 'yO10');
  assert(step, JSON.stringify(offers(moving)));
  const entered = x.submit(moving, step).state;
  assert.equal(entered.pieces[entrant]!.loc.kind, 'hex');
  return next(entered, (u) => x.currentDecision(u)?.owner === 'ge');
}
const early = enterOn(ge3);
assert(!offers(early).some((a) => a.type === 'move.exit'));
assert(
  x.validate(early, {
    type: 'move.exit',
    unit: entrant,
    side: 'ge',
    decisionId: x.currentDecision(early)!.id,
  }),
);
assert.equal(buildingObjective(x.env(early))!.quota, 6);
const legal4 = enterOn(ge4);
const chosen = offers(legal4).find((a) => a.type === 'move.exit' && a['unit'] === entrant);
assert(chosen, JSON.stringify(offers(legal4)));
assert.equal(x.validate(legal4, chosen), null);
const exit = x.submit(legal4, chosen);
assert(exit.events.some((v) => v.type === 'sk1.exited'));
assert.equal(buildingObjective(x.env(exit.state))!.quota, 7);
let close = next(exit.state, (u) => u.phase === 'APh');
for (const id of dueIds.filter((id) => id !== entrant && id !== absent)) {
  const advance = offers(close).find(
    (v) => v.type === 'advance' && JSON.stringify(v['units']) === JSON.stringify([id]),
  );
  assert(advance, id);
  close = x.submit(close, advance).state;
}
const finished = x.submit(
  close,
  offers(close).find((v) => v.type === 'endPhase')!,
);
const losses = finished.events
  .filter(
    (v) =>
      v.type === 'piece.eliminated' &&
      (v.payload as { reason?: string }).reason === 'failed to enter',
  )
  .map((v) => (v.payload as { id: string }).id);
console.log(
  'T4 missing',
  losses,
  'exits',
  exitedPieces(x.env(finished.state), 'ge').map((p) => p.id),
  'quota',
  buildingObjective(x.env(finished.state))!.quota,
);
assert.deepEqual(losses, [absent]);
assert.deepEqual(
  exitedPieces(x.env(finished.state), 'ge').map((p) => p.id),
  [entrant],
);
assert.equal(buildingObjective(x.env(finished.state))!.quota, 7);

assert.equal(entryMode(undefined),'fixed-t1');
assert.equal(entryMode('fixed-t1'),'fixed-t1');
assert.equal(entryMode('group-window-v1'),'group-window-v1');
assert.throws(()=>entryMode('stale'));
assert.notEqual(windowProtocol,'solo-triple-v1');
for(const [sc,orig] of [[SK_S7,'asl-sk1'],[SK_S8,'asl-sk1'],[SK_S19,e.ruleset.id]] as const) {
  const regular = newGame(sc,'unmodified-entry-fixture',{los:'pixel'});
  assert.equal(regular.engine.ruleset.id,orig);
  assert(!regular.engine.ruleset.actions.has(defer));
  assert.notEqual(regular.engine.ruleset.versionHash,x.ruleset.versionHash);
}
chosenSyntheticEntryProof(x,staged,ge1,ge2,stepDelay);
