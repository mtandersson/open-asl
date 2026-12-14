# Replay analysis v1 — descriptive, never scored

Use this to locate a game, seat and decision interval worth inspecting.
It is **not** a new player, a formal sample, or evidence that a specific
choice caused a loss. No normal log or runner is changed. Nothing is
passed back to a chooser. Use a separate CPU slot, one replay at a time,
never alongside a live qualification. Do not mix samples, versions or
runner revisions in a report. Use only these public, open scenarios.

## How to run

Use the source revision of the archived worker plus these analysis files.
Node, the project's installed dependencies, Python 3 and esbuild 0.28.2
are required. The generator on stdout stitches in the capture only in a
temporary bundle. It rejects an unknown insertion point. From project root,
with esbuild available on PATH:

~~~sh
set -eo pipefail
(cd scripts && python3 solo-analysis-build.py balanced |
  esbuild --loader=ts --platform=node --format=esm --bundle --outfile=/tmp/observe.mjs)
# Example: select *both* seats of one archived S7 diagnostic seed.
gzip -dc docs/solo-eval/direct169/direct169.jsonl.gz | sed -n '2,3p' > /tmp/selected.jsonl
taskset -c 0 node /tmp/observe.mjs < /tmp/selected.jsonl > /tmp/observed.jsonl
python3 scripts/solo-analysis-read.py 16 < /tmp/observed.jsonl > /tmp/summary.json
python3 scripts/solo-analysis-read.py 16 --text < /tmp/observed.jsonl
~~~

Use `triple` instead of `balanced` only with a matching solo-triple.ts
checkout for S7/S8/S19. Input is ordinary **finished game rows only** with
job, seed, seat versions, action hash, winner and steps. Exclude headers,
summaries, experimental route overlays and same-version controls. The
reader requires one identical nonempty replay source (runner file SHA and
diagnostic bundle SHA) across all games, including switched seats. This is
replay provenance, not proof of the original archive revision: keep separate
series separate even if replayed by the same binary. The number given to the reader selects the focal version, not a seat. If any
command fails, discard its output; do not combine partial streams or
retry a different label as replacement. Large archives: select a few
representative matched pairs before replaying. No new seed is drawn.

The temporary runner reuses the already serialized chosen actions after
the measured choice, then checks the exact stored SHA256, outcome and step
count. A separate fresh engine revalidates the sequence, checks the
terminal winner and objective and only then releases a game's records.
No diagnostic timings enter qualification. A mismatch (including timeout,
non-round-trippable JSON, unsupported objective, or stale code) fails
closed. Diagnostic replay itself is not a watchdog for an untrusted program.

## Read the evidence

Each JSONL object has v=1, a game id and kind. Start records include seed,
map, seat versions, ruleset, LOS, runner source and diagnostic bundle hashes.
Phase records identify the **source** turn, attacking side, phase, inclusive
one-based action interval and counts by acting seat and menu family; the
objective snapshot is at the interval's **end**. Phases without choices
may be skipped by the engine. These interval boundaries are not a complete
engine event trace. Failed replays raise errors rather than emitting
partial phase records for that game. Broken/recovered means a tag transition
between submitted actions for the same surviving on-board counter; it
does not count disappearance, replacement or transient internal events.
End records include the real winner and reason, action hash, and engine
objective checks. Gap is required minus achieved; positive means short.

* S7: count held, remaining unbroken opposing MMC in the alternative
  area, clearance gap, casualty points and strict ceiling. Preserve both
  route flags even if the ceiling denies the win.
* S8: both sides' half-squad equivalents and leaders, adjusted group
  quota, and separate group and leader gaps.
* S19: true building ownership, exited opposing MMC (not half-squad
  equivalents) and adjusted quota. No cell surrogate.

For each game the reader selects at most three intervals: a change in
whether the objective is met, another progress change, and a status-only
change. Largest absolute numerical movement wins within each class, then
status transition count, then later interval. These are inspection clues,
not calibrated effect sizes. JSON keeps both snapshots, exact seed, game
id, map, seat, opponent and action span; unpaired seeds remain explicit.

Example **synthetic fixture**, not trial results:

~~~text
s19 vs 16 am 1 0 0 W/L/D
s19 vs 16 ge 0 1 0 W/L/D
s19 vs 16 AM/GE pairs {'win/loss': 1}
example ge loss T 4 am APh [1, 2] objective-flip {'gap': -1} {'am.recovered': 1}
~~~

Here AM won in both seat assignments. Inspect the other seat's interval
and analogous losses on other seeds before proposing a change. To test
causation later, isolate one policy difference, use matched replay or a
controlled branch, then evaluate on independent fresh seeds.

Isolated checks (no match): tsc -p scripts/tsconfig.solo-analysis.json,
vitest run apps/web/test/soloAnalysis.test.ts --maxWorkers=1, and
python3 scripts/solo-analysis-test.py. These do not replace full replay
verification against the chosen archived revision.

## Verified S7 replay example

Rows 2 and 3 of the [direct comparison](direct169/README.md), same seed
`direct169/5edb917fb42d847cadd7bcaca20b5fe0/s7`. Both action hashes,
winners, counts and final controlled-site totals matched the original.
The paired reader reported **loss/win** from L16's AM/GE perspectives.

| L16 seat | Actions | Intervals | AM held / 15 | Remaining | AM CVP (must be <9) |
|---|---:|---:|---:|---:|---:|
| AM | 291 | 38 | 2 | 6 | 9 |
| GE | 418 | 54 | 9 | 5 | 10 |

GE won both. The CVP condition failed in both games and neither alternative
route was met, so the CVP label does not mean that fixing CVP alone would
have reversed the result. Inspect the AM turn 3 MPh: steps 227–273 in the
first game gained one site while CVP rose six; steps 261–303 after switching
seats gained two while CVP rose two. Compare the preceding positions before
attributing any difference to policy. Ignore the setup-only objective flip
in steps 1–2: the predicate is sampled before all pieces are placed.

SHA256 action digests, in order:
~~~
6ed17d982e2f2de42e3912cc701de2fb3b109d575e1aaf4c377e1d1b17895ce6
9802b8c4b932ea810db52f72f14e39915b7a5c07c51f7da893a20c8163384b59
~~~
