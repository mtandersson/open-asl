# S7 generation 9 vs L5, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 0580545db18c95236a820bce29b9cd68, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 180 paired seeds: 201–159 (+35, −14), AM 36, GE 165 wins.
155,984 choices, peak 938.487 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-5.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 5a907e03472d025ccfd0870228a04d2c55c0580d520ce1eb41946c7e6f9d620c
and 360 timing rows.
