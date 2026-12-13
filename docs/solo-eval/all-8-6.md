# S7 generation 8 vs L6, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt c9a86c50bcee2ca7049f169d6ab36381, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 269 paired seeds: 298–240 (+41, −12), AM 43, GE 255 wins.
234,629 choices, peak 717.689 ms. Passed this contrast. E=1224.1344 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-6.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-6.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect def868530d50de9eb69ff256b8dc158b650db811984bff5dbdf7778c14782df4
and 538 timing rows.
