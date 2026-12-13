# S7 generation 9 vs L6, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt ae525e003ef7502ba59a36e316dc5bab, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 190 paired seeds: 196–184 (+17, −11), AM 18, GE 178 wins.
155,154 choices, peak 525.144 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-6.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-6.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 146bb8b2840359bcb3121f07809c0637172f89b33b4942e8ee863e0914d0b90d
and 380 timing rows.
