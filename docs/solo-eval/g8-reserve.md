# S7 G8 training: reserve

Minimum-cost matching of other AM scoring tokens to free goal cells
using dummy slots. Penalize taking a reserved cell if another token is
already as close or closer. Weights 2/5 from turn 1; 3/6 from turn 4;
3/6 from turn 2 with local demand and replacing the old overlap price.

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g8-reserve.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|871|24|24|3|3|
|872|23|25|2|3|
|873|24|24|1|1|
|874|26|22|2|0|
|875|21|27|2|5|
|876|23|25|2|3|

Across variants: 141–147, not a single policy score. Maximum elapsed
per pick including context: 1314.357 ms. Single CPU; one game at a time.
