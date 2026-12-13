# S7 generation 8 vs L5, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 4f507f682e874bf09b3b43040b85b0a4, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 976 paired seeds: 1029–923 (+123, −70), AM 138, GE 891 wins.
897,942 choices, peak 1191.553 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-5.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect dc3a2e7c88b7f6dd5aae65160136ce8f9417ff31aae8ee39a020efc4d4e226ba
and 1952 timing rows.
