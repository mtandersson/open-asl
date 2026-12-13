# Balanced S7 + S8 ladder: protocol 1

The selected baseline is [S7 L10 A4](g10-baseline.md), not a qualified
upgrade. Do not pool prior S7 tests with this ladder. L11 is the first
candidate. Its fixed objective-aware policy sees the public conditions,
board geometry, current side, counters and choices, never an opponent
identifier, seed or future dice. A single ranker handles both maps;
changing an ID alone must not change the choice or setup. Exit progress
uses infantryCount and exitedPieces, matching the engine. These two open
scenarios are the whole scope; the runner rejects hidden-information games.

Legacy L8–10 keep their code and legal enumerated choices. Their optional
manual S7 setup generator runs only with actual control goals; S8 has no
such goals, so no invented S7 layout or surrogate score is supplied. They
can choose the ordinary setup in the public menu. The challenger can
submit one manual formation based on the public scenario. All proposals
are validated and an invalid proposal fails the comparison. The legacy
optional tempo checkbox rule is unchanged and common to all. A rejected
optional checkbox leaves the original enumerated action as before.
There is no fallback player. The engine validates the final action.
The clock starts before the current decision and includes view, menu,
setup proposal, vote, action integrity and validation. Any measured
decision over 5 seconds, invalid game, crash, or stall fails. As in the
prior runner a synchronous hang is covered by a separate longer match
watchdog. One game at a time on CPU0, pixel LOS, standard rules.

## Preregistration before formal play

For generation g = 11..20, compare the same frozen policy in descending
order against g-1, g-2 and g-3. Stop on any failure. Attempt k starts at
one for each generation and increments for each new candidate, never
reset by a failed comparison. Generate 128 fresh random bits per
contrast after freeze. A block consists of S7 AM, S7 GE, S8 AM, S8 GE,
with common seeds within a map, different seeds across maps and
blocks. No per-map veto, per-seat veto, control margin, or tie-break.
Report every map/seat result even if it regresses. Each win contributes
+1, loss -1 and draw 0. Strictly positive cumulative net wins required.

For each block score X = net / 4, use equal mixture of the four running
products of 1 + λX for λ = 1/4, 1/2, 3/4, 1. Decision arithmetic is
exact. Under independent fresh blocks and nonpositive expected block
score the mixture is a nonnegative supermartingale. Require crossing
200 k(k+1) and strict lead on the first qualifying completed block of
each contrast. Treat this as an intersection-union test: success is
one claim of superiority over **all three**; if any component null is
true, a false success requires rejecting that null. Spend at most
0.005/[k(k+1)] per candidate for that single claim, at most .05 over
ten generations. This is not a simultaneous claim for separate map,
seat or selected individual contrasts. Abort at block 48 if no positive
block, at 96 if not ahead, and cap at 1536 blocks per contrast; failure
or inconclusive retains the previous baseline. No mid-run adaptations.

## Reproduction

From the repository root, bundle scripts/solo-balanced.ts with esbuild
0.28.2 --bundle --platform=node --format=esm --outfile=../asl-climb/dual11a.mjs.
Use taskset -c 0 node ../asl-climb/dual11a.mjs train 11 10 3 p2-preview-10
for a diagnostic. Replace the train arguments with gate 11 10 1 for a
**new** formal draw (not a replay). SOLO_REPLAY_ONLY set to the recorded
32-hex salt restores the original stream and marks the header; count it
once, never as a fresh attempt. Stdout stores jobs, results and hashes;
stderr stores timing telemetry and progress summaries. Bundle hashes
can be path-dependent. The historical strict S7 runner remains separate.

## Candidate 11, attempt 1
Frozen source and executable SHA256. Web and runner typechecked and
17 focused tests passed including identifier invariance. A4's
policy source is identical to its original S7 freeze.

~~~
7c4a375ea784446f7aa98179f97278eee1a6468b2d533a423d6048284c35ddeb  dual11a.mjs
10c499ed2d3cd7ea95e732676c27afeb54a154e217d9e73bc909bc66d53d2d66  apps/web/src/ai/challenger.ts
9b06a66e93d0b442d15f39439fa480c4be1c9601874d38e73bea3dd32fe3e429  apps/web/src/ai/phase2.ts
f962b7386ee4e221e72f533bb5859f550867fe2a0d3aa01f8dce769177882693  apps/web/src/ai/tempo.ts
3fa3fb7eee88c896166bd995ef3c3de8c59c5c0c5af213a04630393225f33653  apps/web/src/ai/expectation.ts
bd5965dc99d3b47726a1f7418d69b54151dd27eacbf377cbc98d2b7a3d0e1994  scripts/solo-balanced-capital.ts
465cf00c9203ec5e6217f85abb32378e162838bce9f7ed321ae16459b954590d  scripts/solo-balanced.ts
~~~
