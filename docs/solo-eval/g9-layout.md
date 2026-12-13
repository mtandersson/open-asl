# S7 G9 training: layout

AM initial arrangement using public GE token locations only. Each objective weight scales as inverse public occupancy potential, then decays with fifth power of lane distance. (occupancy exponent, spacing cost, slots per cell): (1,2,2),(2,3,2),(2,5,3),(1,0,3),(3,5,2),(-2,3,2).

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g9-layout.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|940|22|26|0|2|
|941|23|25|0|1|
|942|24|24|0|0|
|943|22|26|1|3|
|944|23|25|0|1|
|945|25|23|1|0|

Across variants: 139–149, not a single policy score. Maximum elapsed
per pick including context: 1193.030 ms. Single CPU; one game at a time.
