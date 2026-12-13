# S7 generation 9 vs L3, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 3d82fd123b1cbf322b48f032eb16dab7, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 18 paired seeds: 30–6 (+12, −0), AM 13, GE 17 wins.
15,855 choices, peak 609.104 ms. Passed this contrast. E=1266.3258 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-3.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-3.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 9e6e00c3cd18c2ce6658caed8944b72b421e85f7f3eb858a72a7b8b908ca091e
and 36 timing rows.
