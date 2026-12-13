# S7 generation 8 vs L4, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt fda18f0a5090acc01a6ee969266b5573, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 200 paired seeds: 230–170 (+52, −22), AM 61, GE 169 wins.
198,261 choices, peak 696.485 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-4.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-4.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect ac00ea7e11e5243915b8a805a7eeade5390444a4eff3cf4214db19cf55838f98
and 400 timing rows.
