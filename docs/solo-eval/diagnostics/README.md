# Why the old policies stalled

Only the bundled proxy S7. Run `node --import tsx scripts/solo-diagnostics.ts 0 16 V`
for V = 0, 4, 10. AM is V, GE is random. The same 16 diagnostic seeds are
shared across all three runs. These are not promotion tests. The diagnostic
checks the terminal winner against the actual engine's three predicate results.

| old policy | mean controlled cells | maximum | control wins | alternate wins | cap failures |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 0 | 0 | 0 | 2 | 0 |
| 4 | 0 | 0 | 0 | 2 | 0 |
| 10 | 4.375 | 8 | 0 | 0 | 0 |

Neither v0 nor v4 reached even one scoring cell on this sample. Earlier wins
were possible with no controlled cells via the alternate condition. v10's
higher score still fell short of the required 15. In particular its generic
ranking could finish an entire phase rather than end only the selected token's
move; the new ladder treats those choices separately.
