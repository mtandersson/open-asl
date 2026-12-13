# Common exact-odds optimization after L12 A1

The original 102nd block, fourth job, overran the 5s deadline. That
attempt remains failed. Six repeats using the frozen binary timed out at
exactly the same step. Instrumentation isolated five repeated seven-token
probability evaluations in the eleven-option menu, not a slow route search.

No chooser, game outcome rules or random draws changed. This is the common
pure odds helper for both players. Within one call, the same ordered
per-target outcome vector has the same grouping and pickings. Cache its
individual distribution increments; replay them in original order, not
a floating-point multiplication by frequency. Inside a single picking for
a single target cache distributions by fate or modifier, then by effective
loss sequence. Distributions are never mutated after being cached.

Diagnostic only: replay the last four jobs from dual-12-11-k1 using the
worker IPC entry point sequentially, CPU0, before and after. For this
comparison only, a scratch bundle logs JSON.stringify of each shotOdds
return to stdout, then the driver logs status, steps and SHA256 of the
action sequence after each game (single spaces, LF). Allow the slow
oracle to finish by raising the rejection threshold to 120s in these
offline trace copies only. No gate limits, scores or outcomes changed.

Both traces: 4098 odds objects + 4 completed game hashes, 4102 identical
lines, SHA256 9c9bef63ab2b80157ec66f49a0d0d8a0228b8ac396d70d290fcc219a180e393e.
Slow step 10227.948 ms vs 665.805 ms in this comparison. Separate run of
the optimized uninstrumented binary with normal 5s deadline: 943.525 ms,
500 steps, same final action hash
09a345af4740830777fc948f8f061260dfcc24ade6a479fb69e92c3ff9c01e65.
All six shotOdds tests and runner typecheck passed. Finite replay evidence,
not a universal guarantee of runtime. All diagnostic games excluded.
