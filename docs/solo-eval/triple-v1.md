# Three-map solo evaluation v1 (L20 candidate, not promoted)

Snapshot for independent review. An isolated unit check is **not**
authorization to start any game. The evaluator owns the single match slot.
Review the entire candidate including shared decision inputs, fix findings,
and obtain re-review of the final code before candidate play. Review this
protocol and register the bundle SHA-256, attempt number, ordered references
and stopping rules before a formal run. No UI or default change is implied.

## Policies and rule compatibility

The historical two-map program, its labels and its archived results stand
alone. The new candidate starts from frozen L16, not an L17 experiment.
For each decision `scripts/solo-triple.ts` obtains the actual owner, redacts
the state, clones legal options and reconstructs the public objectives.
The policy under `apps/web/src/ai/` follows this path:

* `expectation.ts` supplies the original 24-option public odds window.
  `proposePhase2` in `phase2.ts` may propose a manual setup; the engine
  validates every proposal. `buildingAdapter.ts` then narrows menus by
  reference only when a standalone building rule is present.
* `phase3View.ts` separates current targets (including partial and total
  stops) from the legacy moving stack. `comparePhase3V20` in
  `phase3v20.ts` calls L16 once. The shared stack is `phase2v16.ts`,
  `phase2v15.ts`, `phase2v14b.ts`, `phase2v13.ts`, `phase2v12.ts`,
  `phase2.ts` and `baseline.ts`. Unrelated inherited choices are kept.
  Optional geometry, occupancy and rule hooks are absent on S7 and S8.
* L20 values the marginal effect of removing a visible counter on the
  current objective: grouped sites with persistent control and diminishing
  substitutes, or an approximate independent-arrival model for signed
  exit quotas and scarce categories. It reorders only public bids already
  evaluated by that L16 call, accounting for shared participants and
  same-roll costs on repeated responses. The quote is still an aggregate;
  multiplying by the mean weight is a heuristic, not exact per-piece odds.
  It is not a prediction of random numbers. No scenario or opponent ID,
  hidden state, training result or seed is used by this policy.
* `tripleTempo` in `phase3View.ts` retains `tempo.ts` for prior objectives only.
  No legacy fixed seat/turn checkbox is applied to building games. Every
  returned selection must be one of the adapted options, indexed in the
  **original** menu, unchanged. The final choice must validate.

On **S19 all four policies are adapted**, including the three references.
The same input lens supplies one representative per actual building and
the true persistent owner, whole-site blockers, effective terrain and the
current quota including exited opposing MMC. This is a ranking lens, not
a change to game rules: actual outcome and scoring come only from the
engine. All footprint cells are available to L20, not separate points.
Off-board legal entry and scoring exit choices take precedence over a
legacy end-of-phase preference. The pressure flag only notices eligible
opposing counters already at open exit cells, not adjacent ones or future
routes. Effective terrain is used in shared geometry and recovery; L20
uses geometric proximity, not a complete simulated path, for marginal
influence. Neither legality nor tactical strength follows from that proxy.

## Proposed qualification

The first target is L20 against **L16, L15, L14** in that order. Maintain
an explicit accepted roster, taking its last three in reverse acceptance
order; append a candidate only after all three contrasts qualify. A failure
or inconclusive result stops that attempt and retains the prior default.
The runner reports one contrast at a time; it does not promote or publish.
Use the same frozen code, bundle and attempt k across all three contrasts.
Start k=1 for L20. Increment k for each subsequent formal challenger in
this generation, including after any abandoned or failed formal attempt.
Keep every result; do not retry an unlucky salt, tune mid-run, pool old
two-map games or treat a replay as fresh evidence.

A block has six completed games: S7, S8, S19, each once in each seat with
the same random seed within a map. The seed includes the protocol, mode,
candidate, reference, attempt, salt, block and map. Formal contrasts
generate a fresh random 128-bit salt after freeze. Common random numbers
for choices are separated by seat and decision ordinal; engine dice are
separate. No per-map, seat or score-margin veto. Wins score +1, losses
−1, draws 0. Require more wins than losses against **each reference**
across the balanced maps AND sufficient evidence on each complete block.
Every map and seat is reported separately, including regressions.

Let net be a complete block's score in [−6,6]. Start four arms at one.
Arm j=1..4 multiplies by (24+j×net)/24. Stop at the first positive
cumulative net and equal-mixture evidence ≥200 k(k+1), compared exactly
with BigInt. The 48th block stops the contrast if there have been no
positive blocks, the 96th if not ahead, and 1536 blocks is a hard cap.
Under fresh independent blocks and a nonpositive expected block score
each arm is a nonnegative supermartingale. Alpha 0.005/[k(k+1)] concerns
the intersection claim for this candidate over all three references;
this is not a simultaneous significance claim for individual maps.
A gate replay stops identically but never declares a new pass.

Use one CPU and exactly one serial worker. Pixel LOS, unmodified game
rules. The measured 5000 ms decision limit starts before identifying the
current decision and includes redaction, legal menu construction, setup,
adapter, choice, diagnostics, integrity and validation. Maximum 4096
policy draws per decision and 6000 decisions per game. The separate
longer watchdog handles a stalled worker. Any invalid or missing result,
timeout, illegal action or crash invalidates the run, not a scored loss.

## Reproduction by the independent evaluator

From the repository root with the locked dependencies and Node 24, bundle
once and retain the exact bytes for all comparisons. Run sequentially,
only with review and slot permission. Preserve both output streams. The compiler settings resolve all three
workspace packages to this tree even if dependencies are linked.

```sh
taskset -c 0 node_modules/.bin/tsc -p scripts/tsconfig.solo-triple.json
taskset -c 0 node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/bin/esbuild scripts/solo-triple.ts --bundle --platform=node --format=esm --tsconfig=scripts/tsconfig.solo-triple.json --outfile=../triple.mjs
sha256sum ../triple.mjs
taskset -c 0 node ../triple.mjs parity > ../triple-parity.jsonl 2> ../triple-parity.time
export TRIPLE_PARITY_FILE=../triple-parity.jsonl
taskset -c 0 node ../triple.mjs paired 20 16 3 preview > ../screen.jsonl 2> ../screen.time
# After preregistration only:
taskset -c 0 node ../triple.mjs gate 20 16 1 > ../gate16.jsonl 2> ../gate16.time
```

All training and gates require this same bundle's exact 24-job parity
report (12 archived L16 v L15, 12 L16 v L14; fixed input file hashes,
job order, full public action-stream hashes, step counts, objectives and
winners). Change of bundle requires new parity. To reproduce a formal
contrast set `TRIPLE_REPLAY_ONLY` to its original 32-hex-character salt;
it cannot declare a fresh pass. Never use `SOLO_REPLAY_ONLY`.

`train` runs six games per block. `paired` runs those six plus six
matched controls, replacing only the candidate seat with L16, keeping
map, seed, reference and seat unchanged. Compare gained/lost/equal
outcomes and actual changed/unchanged candidate decisions by map and
seat. An unchanged choice history must yield the same trajectory and
result. Neither diagnostic mode can qualify. This is a screen, not proof.
