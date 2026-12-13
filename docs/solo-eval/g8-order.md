# S7 G8 training: order

First: 895x repeats recovery policy 895 on fresh training labels.
Then AM activation ordering by nearest score distance and/or
count of unclaimed cells within two steps, adjusting helper priority.
881/882 nearest/farthest first, 883/884 similar but helpers first from
turn 3, 885/886 densest/sparsest first, 887/888 combine from turn 4.

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g8-order.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|895x|77|83|7|10|
|881|14|18|1|3|
|882|15|17|0|1|
|883|16|16|2|2|
|884|16|16|2|2|
|885|16|16|2|2|
|886|12|20|0|4|
|887|16|16|1|1|
|888|15|17|0|1|

Across variants: 197–219, not a single policy score. Maximum elapsed
per pick including context: 1593.412 ms. Single CPU; one game at a time.
