# S7 generation 8 vs L3, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt cd684e31bf339bd26410fff0f9cb50cc, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 45 paired seeds: 65–25 (+23, −3), AM 25, GE 40 wins.
46,417 choices, peak 574.513 ms. Passed this contrast. E=1887.8484 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-3.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-3.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 1b1f612eebf2e4720cfb7286f47f9167c9822bfb88c4500aa0403e1ce59c889d
and 90 timing rows.
