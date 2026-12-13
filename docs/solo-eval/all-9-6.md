# S7 generation 9 vs L6, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt ae525e003ef7502ba59a36e316dc5bab, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 630 paired seeds: 671–589 (+75, −34), AM 79, GE 592 wins.
520,207 choices, peak 525.144 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-6.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-6.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 37c58e65e09e04f25f27a17cd6ca225bab69113bce6c32e2cb8d8e16e3ff3d8d
and 1260 timing rows.
