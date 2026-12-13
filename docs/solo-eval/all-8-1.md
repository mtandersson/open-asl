# S7 generation 8 vs L1, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt b9ecb493538000502f90500a648312bb, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 16 paired seeds: 28–4 (+12, −0), AM 12, GE 16 wins.
13,247 choices, peak 481.941 ms. Passed this contrast. E=1266.3258 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-1.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-1.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 5d94994be4279cc3e2433e86adda40e04a206340c7a96437e552524b8dc940f5
and 32 timing rows.
