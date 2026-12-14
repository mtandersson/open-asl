# L20 paired pilot — diagnostic, not qualification

Reviewed source 670f4e3506b03405ac8dd1f75351ddcbe65233ba, tree
b64ba14b27f2c534ea8e6e722af1373bd4d36c7e. No policy/default change.
[Protocol and build instructions](../triple-v1.md); Node 24, esbuild 0.28.2,
bundle SHA256 7dc129d89ef0ed6c149c9d83afcfb7d502b67d62053b4777f1bdae782f0a2ccd.
Strict project typecheck and all 23 focused tests passed (soloTriple,
soloBuildingAdapter, soloPhase3v20). Pixel LOS, serial CPU0, 5 s end-to-end.
Use sha256sum -c SHA256SUMS here. Decompress each gzip stream to recover
original stdout (.jsonl) and stderr (.time); actual timing is not deterministic.

Parity ran first: 24/24 matching archived jobs, action digests, winners,
step counts and objective fields. Sources in scripts/solo-triple-parity.ts:
12 L16–15 from routes606 parity and first 12 L16–14 from archived gate
chunk 0001. Raw parity stdout SHA256
c471286ffdd732b107c807b737e54d872aae297fe1e2656817c060ad264a8ae2.
11,723 parity decisions, 927.04 ms peak. Not counted as pilot games.

Use that bundle's parity report as TRIPLE_PARITY_FILE. Arguments in order:
paired 20 16 3 ind20; paired 20 15 3 ind20; paired 20 14 3 ind20.
The L14 process was interrupted with just a header recorded; resumed
with identical seed label after checking the header, no games counted twice.
All 108 training games completed: 53,313 decisions, 935.31 ms peak,
zero illegal, stalled, timed out or missing games. All S8 exit margins and
S19 held/quota/winner relationships checked against logged terminal values;
zero mismatches. S7 winners from the engine (control alone is insufficient).

Trial wins / matched L16 control wins, each out of three per cell.
The control replaces only the candidate seat. All seats share the S19
adapter, so S19 is not an unadapted historical policy comparison.

|Reference|S7 AM|S7 GE|S8 AM|S8 GE|S19 AM|S19 GE|Total /18|
|---|---|---|---|---|---|---|---|
|16|2/1|2/2|3/2|1/1|0/0|3/3|11/9|
|15|1/1|2/3|2/2|3/2|0/0|3/3|11/11|
|14|2/1|3/2|2/2|2/3|0/0|3/3|12/11|

L20 34–20 vs control 31–23: 10 gains, 7 losses, 37 equal outcomes.
568 changed choices among 13,682 trial decisions (3,847 priced).
S7 12 vs 10 wins, S8 13 vs 12, S19 9 vs 9. Small shared-seed screen,
not evidence of superiority. No gate or promotion.

S19: all 36 rows ended GE (9 distinct map seeds, 32 unique trajectories).
AM held median 3.5 buildings in trials (0–8) vs 5 in controls (1–9).
The required count was 6 plus GE MMC exits, median 8, range 7–10.
Exit counts 1/2/3/4 occurred 2/9/6/1 times for trials, 2/9/5/2 for
controls. 13 trials and 12 controls fell below even six; the remainder
reached six but missed the increased quota. Within one building: 0/18
trials vs 1/18 controls. Within two: 4/18 vs 6/18. The logs do not
establish individual entry timing or why a particular move was chosen.
