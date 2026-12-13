# S7 G8 training: pure

Based only on L7, not A1. GE: choose two fewer distinct scoring
centers than tokens, by minimizing weighted distance to the nearest center.
Greedy additions plus four or fewer one-center exchange sweeps. Two central
cells receive a second token. 951 to 954 squared distance with the column
factor 0.7, 0.6, 0.5 and 0.8; 955 and 956 distance with 0.6 and 0.5.
All six were directionally positive but none was independently validated.

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g8-pure.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|951|29|27|2|1|
|952|31|25|3|0|
|953|31|25|4|1|
|954|29|27|2|1|
|955|29|27|2|1|
|956|29|27|4|3|

Across variants: 178–158, not a single policy score. Maximum elapsed
per pick including context: 1305.718 ms. Single CPU; one game at a time.
