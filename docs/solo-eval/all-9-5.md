# S7 generation 9 vs L5, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 0580545db18c95236a820bce29b9cd68, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 240 paired seeds: 272–208 (+47, −15), AM 50, GE 222 wins.
209,247 choices, peak 938.487 ms. Passed this contrast. E=1622.8653 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-5.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 073d40db688b1d4bb6863e8bc07adaa74cf1a463771a202d07d383f2cbaaa77d
and 480 timing rows.
