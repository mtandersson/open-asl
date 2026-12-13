# S7 generation 8 vs L5, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 4f507f682e874bf09b3b43040b85b0a4, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 787 paired seeds: 834–740 (+102, −55), AM 112, GE 722 wins.
724,612 choices, peak 1191.553 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-5.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect ee825ec5948bec8a297f6fd8e7546415bb80441de84177104e559655b233d889
and 1574 timing rows.
