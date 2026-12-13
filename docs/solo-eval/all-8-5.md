# S7 generation 8 vs L5, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 4f507f682e874bf09b3b43040b85b0a4, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 400 paired seeds: 429–371 (+55, −26), AM 61, GE 368 wins.
370,505 choices, peak 938.044 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-5.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 47d28d65f31f7d14510733094217343b41397f4ac499208d090f1ed2603f4c3d
and 800 timing rows.
