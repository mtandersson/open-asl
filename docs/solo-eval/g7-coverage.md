# Public scoring-cell coverage exploration, S7

Training only. Earlier group-action screens were interrupted and lost; they are
excluded from this archive. Six fresh A2 variants changed the GE setup proposal
to greedily maximize discounted coverage of public scoring cells, with one
manual slot per cell. The candidate sums 1/((1+distance) × (1+discount ×
prior coverage count)) within a fixed radius, adding a column score scaled
from H to R. No opponent details or version-specific strategies. The initial
24 pairs each do not establish strength.

| ID | Radius | Column weight | Discount | W–L |
|---|---:|---:|---:|---:|
|321|1|1|1|24–24|
|322|2|1|1|26–22|
|323|3|1|1|20–28|
|324|2|0|1|23–25|
|325|2|1|0.5|28–20|
|326|3|2|0.5|24–24|

Each stream in g7-coverage.jsonl.gz includes its own header and summary.
No official validation or promotion here.
