# S7 generation 9 vs L7, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt bb09a159ef3bbfdbf15d0aba14bd7e8f, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 380 paired seeds: 398–362 (+32, −14), AM 34, GE 364 wins.
304,966 choices, peak 440.053 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-7.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-7.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 2e02d29daa6e6a25f47de7399c316f3aeae4ff3ebd2d692159012a36fd5af93e
and 760 timing rows.
