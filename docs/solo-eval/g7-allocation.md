# S7 scoring-cell assignment training

On the second L7 candidate, penalize overlapping claims by counting friendly
tokens already closer to the same goal (cap three), then add the weighted
count to the distance field for that goal. Separate exploratory labels, not
evidence for promotion. The first six variants use the active moving token
or first action origin as a fallback. Screen 347 discards that fallback to
avoid relying on menu order. Full training results: g7-allocation.jsonl.gz.

| Trial | Weight | Distance margin | First turn | Pairs | W–L |
|---|---:|---:|---:|---:|---:|
|341|1|0|1|24|31–17|
|342|2|0|1|24|25–23|
|343|3|1|1|24|27–21|
|344|2|1|3|24|26–22|
|345|4|0|3|24|28–20|
|346|6|0|4|24|27–21|
|347|1|0|1|96|100–92|

The six short screens went 164–124 as a group. This pooled figure is not
a score for a single policy. Screen 347, on further seeds, was less clear.
