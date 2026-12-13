# S7 generation 8 vs L5, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 4f507f682e874bf09b3b43040b85b0a4, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 1082 paired seeds: 1142–1022 (+135, −75), AM 152, GE 990 wins.
995,824 choices, peak 1191.553 ms. Passed this contrast. E=1293.3141 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-5.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 473035b58315760e7ceff3a9b80c113c688f750a67a76b775e4f7af912b23983
and 2164 timing rows.
