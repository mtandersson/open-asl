# S7 proxy tournament

Offline engine test only. **Not S1**, not a browser or Grogbot benchmark. Upstream
3d1d782, Node v24.24.0, grid line-of-sight. Each decision receives the actor's
redacted legal menu and cloned public pieces, phase, side and objective cells.
No policy receives engine state or dice. Seeds are matched by side and decision
ordinal for choices, by dice draw ordinal for the engine. Divergent play does
not imply identical events. These are trusted policies, not a sandbox.

From a workspace with dependencies installed, reproduce with:

    node --import tsx scripts/solo-eval.ts smoke
    node --import tsx scripts/solo-eval.ts train > train.jsonl
    node --import tsx scripts/solo-eval.ts holdout 4 > h4.jsonl
    node --import tsx scripts/solo-eval.ts holdout 10 > h10.jsonl
    node --import tsx scripts/solo-eval.ts holdout 10 4 > h10v4.jsonl

Recorded runs used esbuild to bundle the TS before launching in Node. Direct tsx
and bundled smoke runs agreed on the 298-action hash. Each game record includes
the SHA-256 of JSON.stringify(action) followed by LF for each submitted action.
The only wall-clock checks are watchdogs, so runs can fail on a slow machine.
Each policy gets one legal menu per pick with the same 4096 random draw limit,
250 ms per pick, 6000 actions and 30 seconds per match including worker startup.

Twelve independent side-swapped pairs per training round. A positive pair
means the candidate won both games (or won one and drew the other); a split
is neutral. Promotion means strictly more wins than losses with no failures,
not a statistical claim. Incumbent v0 was uniform random. Only v4 advanced
(13–11); all nine other rounds were 12–12. The ge side won 237/240 training
games. The first candidate selected identical moves to v0 in the sampled pairs
where its new preference never affected any choice. No policy was changed
after observing holdouts. Validation uses fresh pairs, with separate seed
namespaces per matchup. The fixed v10 comparison is exploratory.

| Challenger vs incumbent | Wins–losses | ge wins /48 | am wins /48 | Positive / negative / neutral pairs |
|---|---:|---:|---:|---:|
| v4 vs v0 | 54–42 | 48 | 6 | 6 / 0 / 42 |
| v10 vs v0 | 49–47 | 48 | 1 | 1 / 0 / 47 |
| v10 vs v4 | 48–48 | 48 | 0 | 0 / 0 / 48 |

All 528 games finished (198,080 actions, 264 distinct engine seeds, no illegal
choices, errors, stalls or timeouts). Prefer v4 as the provisional tested choice
over random, not as a proven best policy. Only six informative pairs against
random and zero in the direct v10 comparison limit the inference. The higher
average count of objective hexes for v10 (+3.79 when playing am against v4)
did not translate into extra wins. Do not reuse these holdouts for further
selection or treat these results as evidence of ten consecutive improvements.
