# Four-map candidate-only qualification (local, preregistered)

This is the separate four-map instruction: **S7, S8, local group-window S19
and native S29 (No Monumental Acclaim)**, same pixel LOS, same engine and
scenario/rules on each side. Frozen L20 (A1), L16 and L15 retain all original
code; the candidate uses exactly that L20 chooser on old cards, and only its
public native building-objective projection expands on a valid conjunction.
No scenario-number/row/opponent switch in the new policy. The native engine
alone resolves victories.

Four fixed paired repetitions per map against each of the three references
(96 seat slots; pair uses the same keyed dice basis for swapped seats, and
policy draws are isolated by side and ordinal). No adaptive extension or
cutoff. To qualify, the candidate needs strictly more cumulative wins than
**each** reference across the slots, not a separate win on every map. Draws
credit neither; candidate-v-candidate smoke never scores. This is a modest
fixed sample and does not establish a statistical confidence threshold.
Independently validate a close result rather than rerunning this scope.

## Native S29 and walkovers

S29 keeps both native goals (control P1 AND at least five of the other nine
multi-hex buildings), the German area setup, American north Turn 1 entry,
SK2 support weapons, and its normal 6½-turn limit. The compound projection
prioritizes an unmet component but does not collapse the two native goals
into 'any six buildings'.

First require one full integrated candidate self-play with manual-choice
receipts on both seats, actual German setup, American offboard placement and
north Turn 1 entry, and ordinary native game-end outcome consistent with the
two goals. This is a compatibility check, not a strength claim.

Only a fixed detached **actual native Advance multichoice** capability
witness on S29 can designate a frozen reference/seat unsupported. It catches
that exact code path's original Unsupported objective error and requires an
independently valid native menu. It is not a match and cannot adjudicate a
game. Apply WOs to only the corresponding S29 slots, only after the integrated
candidate smoke receipt succeeds. Unexpected timeouts, errors, extension
failures, transport, illegal actions and over-budget clocks never yield a
WO; they hold the scope. A supported reference plays the scheduled S29
game. Report played candidate wins, played reference wins, draws, and WOs
separately, for each reference; with all six frozen seat probes unsupported,
the planned split is 72 played and 24 WOs.

## Build and held execution

In this exact clean worktree, use Node 24, TypeScript and esbuild from the
repo's existing toolchain. Build away from git-tracked files:

```sh
esbuild scripts/solo-four-qualification.ts --bundle --platform=node --target=node24 --format=esm --tsconfig=scripts/tsconfig.solo-four-preflight.json --outfile=.four-map-gauntlet.mjs
env -u NODE_OPTIONS -u NODE_PATH -u LD_PRELOAD -u LD_LIBRARY_PATH taskset -c 0 node .four-map-gauntlet.mjs describe
env -u NODE_OPTIONS -u NODE_PATH -u LD_PRELOAD -u LD_LIBRARY_PATH taskset -c 0 node .four-map-gauntlet.mjs probe
```

Describe and probe are inert; there is no game creation, submit or seed
in either. All other commands are held unless the parent supplies a
fresh private local worktree directory `.four-map-qualification-v1` after
three independent whole-effective-code approvals (scope, policy, timing).
Create nothing in another run directory or old branch. The local operator
supplies `release.json` with protocol `offline-asl-four-map-wo-v1`,
full `source` and `tree` Git hashes, SHA-256 `bundle`, `seedCommitment`
(the SHA-256 of exact lowercase 64-hex text, without newline), and
`approvals` (three distinct reviewer identities; each entry has
`reviewer, source, tree, bundle, decision: "APPROVE"`). This is a local
operator gate, not a delegated signing or publishing mechanism; this code
does not create reviews, releases or fresh input. Store that hex text
separately as `fresh.secret` in the same private directory. Do not copy
it into notes, terminal output, a tracked file, or report. No permissions
to reuse any old review, release scope, match keys, or data.

Once released on the exact bytes, same taskset command with `smoke`,
then `next` once per slot, `status` for progress, and finally `finish`.
`next` requires a valid smoke receipt and performs at most one scheduled
seat-game (or one WO). The executable enforces one allowed CPU, a single
process-owned local flock, one worker at a time, and at most 5 seconds
from before menu/choice through full native validation and submit. The
worker completes its own inclusive check; an independent thread watches
it. A crash or unsealed attempt visibly holds, never automatically retries
and never scores. Only `finish`, after every exact ordered slot, seals.

The coordinator and worker are independent local admission checks on a trusted
computer, not a security sandbox. The worker rechecks exact Git/source/tree
and executable bytes, the three locally released approvals, its own one-CPU
affinity, the coordinator's open-file-description lock (including contention
on a fresh descriptor), and the complete ordered prefix. It verifies the
registered attempt names its current coordinator PID and the exact computed
next slot (or the sole first smoke), creates a one-time exclusive worker
claim, and reads only the separately committed fresh input locally. No seed
or raw fresh input is passed to the worker in its launch arguments or data.
Never swap the checkout, bundle, owned control files, or CPU/environment
settings mid-run. Use a real owner-only directory (`0700`), owner-only
regular control files (`0600`), and no symbolic links. An orphan attempt/
claim, partial write, missing release or corrupted prefix holds the scope,
not a retry or credited row.

On S7, S8 and local S19 the candidate is the same effective policy as frozen
L20. Their equal-key mirrored seats must therefore yield the same *native
winning side*, action/event digest, step/event counts and end reason. Any
drift holds rather than awarding a result. Report played-only figures and
totals including WOs for each reference; a win over L20 under this scoring
convention is not evidence that the candidate plays the original maps better.
