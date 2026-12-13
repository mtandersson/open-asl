# S7 generation 8 vs L2, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt 7e76d2fa771d960b3abf019e949dbca2, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 19 paired seeds: 31–7 (+12, −0), AM 14, GE 17 wins.
17,515 choices, peak 1168.508 ms. Passed this contrast. E=1266.3258 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-2.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-2.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 311872dff150dabbf9199ead40c6a1b9f4986be9404db32462e5940e3cbbbca3
and 38 timing rows.
