# S7 scoring-menu diagnostic, not a promotion

Probe before introducing a G7 policy. IDs 7 and 6 both ran unchanged L6, eight training seeds each twice, swapping seats. All eight action-hash pairs matched. The first-24 expectation shortlist truncated **662 of 2,252 nonempty menus** (29.4%, including both runs); 13,098 of 41,190 entries lay beyond the shortlist. Maximum menu size was 72. This is coverage, not measured win loss: the policy still ranks other options using a fallback. There are only eight independent games here.

Replay for the version of the repository introducing this note. Build outside production and insert this logging statement immediately before `const context = {` in a temporary **sibling copy** of scripts/solo-strict.ts; do not modify the strict runner:

```ts
const count = options.filter(a=>a.type==='fire' || a.type==='defFire').length;
if (count) console.error("HIST", actor, count);
```

Bundle the copy with esbuild --platform=node --format=esm --bundle and run the resulting .mjs pinned to one CPU with arguments `train 7 6 8 scout7-8-220`. Count all HIST records, also when the policy can return early. Results are in menu-probe.jsonl.gz (stdout), menu-probe.time.gz (stderr). Decision times include diagnostic printing; don't use them to compare speed. Both runs count in menu totals; don't count them as separate seeds.

The original training workspace reverted. Replay recovered the same aggregate menu counts and maximum size. Earlier path screens (including an interrupted extension) lack complete raw logs; no promotion or holdout claims use them. Each future candidate must earn its own fresh validation.
