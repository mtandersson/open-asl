# S7 G9 training: relax

Relax AM route penalty values simultaneously. Target proximity price, edge proximity factor, overlap factor and immediate score bonus: (0,0,.1,2),(0,0,0,0),(-.5,.2,.25,2),(-1,.5,.25,2),(-1,0,0,0),(.5,.3,.25,3).

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g9-relax.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|972|25|23|2|1|
|973|23|25|0|1|
|974|25|23|2|1|
|975|27|21|3|0|
|976|22|26|0|2|
|977|23|25|0|1|

Across variants: 145–143, not a single policy score. Maximum elapsed
per pick including context: 799.090 ms. Single CPU; one game at a time.
