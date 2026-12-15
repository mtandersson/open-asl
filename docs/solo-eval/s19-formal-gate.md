# L20A1: local three-map qualification

This is the separate formal harness for the exact L20A1, L16, L15 and L14B
policies from the S19 integration freeze. Both sides use the same local S19
whole-group Rally entry rule and shared public timing policy. This is not a
publisher ruling on split entry or a result for all official ASL play.
There is no candidate code, default rule or diagnostic mode change here.

## Preregistration

One formal k=1 claim (no prior formal attempt under this local condition).
This harness deliberately has no second attempt or replay-to-pass mode.
It generates three private, independent 128-bit salts and commits them
together in a single fsynced genesis before the first game. It runs L16,
then L15, then L14B, stopping if any comparison fails. A new qualifying
claim would need separate approval and explicit attempt accounting, never a
clean directory and an unrecorded new draw. Unsuccessful diagnostics do not
count as formal attempts and cannot be imported.

Each sealed block consists of S7 AM+GE, S8 AM+GE and S19 AM+GE in that order.
The two games of a map share a seed, and no other games do. The seed syntax
is `solo-triple-s19-window-v1/gate/20/<ref>/1/<salt>/<block>/<map>`. Its
domain cannot reuse old fixed-T1, training, paired or replay seeds. The two
side orientations and all three maps have equal weight. Only engine
terminal winner counts: win +1, draw 0, loss -1.

For complete block score s, exact BigInt capital is the mean of four
products, each multiplying by (24+j*s)/24 (j=1..4). At the first full
block with positive cumulative net and exact E >= 200*k*(k+1), the
comparison passes. At 48 blocks, no positive block is futile; at 96, a
non-positive total is futile; hard cap is 1536 blocks, allowing a last
block crossing. A timeout, malformed/illegal choice, stall, worker
failure, impossible evidence or lost game invalidates the attempt, not a
loss or a fallback. Only six validated rows are eligible to seal a block.
All three refs must pass, with no per-map veto and no automatic publication.

## Exact release and CLI

Build using the repository dependencies from the reviewed checkout. Use
an unused and independently reviewed SHA-256 bundle, current reviewed
commit/tree, Node version recorded in the ledger, and pair provenance from
the same executable. Do not execute parity or qualification before the
required reviews and explicit launch authorization.

1. For the frozen .mjs, run supported `parity` with `TRIPLE_ARM=L20A1`
   and `TRIPLE_S19_RULE=group-window-v1`; save stdout, all 24 fixed
   S7/S8 parity rows. Run `legacy-s19-parity` with `TRIPLE_ARM=L20A1`
   and explicit `TRIPLE_S19_RULE=fixed-t1`; save stdout, both fixed S19
   orientations. Neither parity can count as a formal row.
2. In the exact, clean reviewed checkout root, set `TRIPLE_ARM=L20A1`,
   `TRIPLE_S19_RULE=group-window-v1`, `TRIPLE_PARITY_FILE` and
   `TRIPLE_LEGACY_S19_PARITY_FILE` to those paths, `TRIPLE_QUAL_SOURCE`
   and `TRIPLE_QUAL_TREE` to the actual tracked freeze, and
   `TRIPLE_QUAL_RELEASE` to the reviewed SHA-256. Run
   `node <bundle.mjs> qualification-init` once. It writes no results.
3. Securely archive the reported genesis/checkpoint hashes
   (not salts). Run `taskset -c 0 node <bundle.mjs> qualification-run <blocks>`
   with those same environment values plus `TRIPLE_QUAL_GENESIS` and
   `TRIPLE_QUAL_HEAD` from the last verified checkpoint. This processes at
   most that many **complete** blocks, with one active job at a time.
4. `node <bundle.mjs> qualification-verify` recalculates the private
   ledger without playing, requires matching checkout and both exact
   parity receipts, and does not change anything. A planned block budget
   permits resuming from the last durable complete block using its head.
   If a block was interrupted or a stale lock remains, preserve the
   evidence and stop. No reset/rescue/re-roll is implemented.

The private ledger is fixed beneath the shared Git metadata directory so
linked worktrees cannot each register an attempt. It holds hash-chained
JSON Lines (preregistration, block-start, per-game, block-seal or invalid);
successful writes are fsynced. It records exact job, seat, terminal status,
steps, action-stream hash, objective summaries and timing maxima/counts.
The single writer lock prevents simultaneous runs in the same repository.
The hash chain detects accidental mismatch and supports auditing against
externally recorded heads; it is not a signature against someone who can
rewrite the entire file and also replace those checkpoints. Preserve the
private ledger and separately recorded checkpoint heads.
