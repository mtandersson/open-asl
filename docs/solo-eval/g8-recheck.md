# S7 G8 training: recheck

Extended 936 and 937 over 80 fresh swap pairs each. Variant 937
scored 90–70 on the extension (+11/−1), 113–87 across 100 pairs
(+15/−2). This is selected training, not a validation result.
Freeze 937 as G8-A1. On both sides prefer a legal RtPh step
to a score cell or active friendly helper, with a small tie bonus
for the one-cell flag. Do not change options, validator or engine.
No opponent information beyond public game position. Keep L7
as default. Require k=1 (E>=400) vs L7 then k=2 (E>=1200) per
prior version L1–L6 on fresh labels using the same frozen binary,
serial v4 on one CPU, 5s per choice including context.

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g8-recheck.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|936x|80|80|10|10|
|937x|90|70|11|1|

Across variants: 170–150, not a single policy score. Maximum elapsed
per pick including context: 1427.023 ms. Single CPU; one game at a time.
