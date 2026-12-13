# S7 generation 9 vs L1, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 7553e291ad23fdd56fbe47f69f949631, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 14 paired seeds: 26–2 (+12, −0), AM 13, GE 13 wins.
11,395 choices, peak 718.778 ms. Passed this contrast. E=1266.3258 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-1.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-1.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 1295eb0eea75d3dfb39f0fbb0c9c4d650a0bf9b685c405a404d55d7d322a935c
and 28 timing rows.
