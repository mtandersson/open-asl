# S7 G9 training: slots

Keep unique L8 starting cells unchanged. Assign helpers to cell indexes 0+1, 1+2, 2+3 and 3+4 on AM with same slot counts, then GE 1+0 or 2+3 while preserving scoring-token positions.

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g9-slots.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|946|24|24|1|1|
|947|23|25|0|1|
|948|25|23|1|0|
|949|23|25|0|1|
|950|23|25|0|1|
|951|24|24|1|1|

Across variants: 142–146, not a single policy score. Maximum elapsed
per pick including context: 624.499 ms. Single CPU; one game at a time.
