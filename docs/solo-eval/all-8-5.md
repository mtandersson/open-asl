# S7 generation 8 vs L5, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 4f507f682e874bf09b3b43040b85b0a4, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 590 paired seeds: 632–548 (+82, −40), AM 92, GE 540 wins.
545,684 choices, peak 938.044 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-5.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 7fe453db6d767c38e4f2cec05a586c610c04b7308ea24ae16bf6c146970711a0
and 1180 timing rows.
