# S7 generation 9 vs L4, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 468f0aa000d7c2f4a1af0127e5670dac, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 229 paired seeds: 266–192 (+59, −22), AM 67, GE 199 wins.
209,360 choices, peak 694.658 ms. Passed this contrast. E=1696.9489 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-4.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-4.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect baa4eae335e950c59f32ebebbd09930c7a4c8b18d10f93105e05fc5b9541f973
and 458 timing rows.
