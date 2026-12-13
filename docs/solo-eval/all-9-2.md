# S7 generation 9 vs L2, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 7349d00633758c58b49864ac70cc392e, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 23 paired seeds: 35–11 (+12, −0), AM 13, GE 22 wins.
19,425 choices, peak 1130.995 ms. Passed this contrast. E=1266.3258 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-2.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-2.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect e24646057eaffec9b6980bcb98a75715ab365be1d221f18f3ed6f73f6a2933c1
and 46 timing rows.
