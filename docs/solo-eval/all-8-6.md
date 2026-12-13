# S7 generation 8 vs L6, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt c9a86c50bcee2ca7049f169d6ab36381, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 200 paired seeds: 222–178 (+32, −10), AM 34, GE 188 wins.
173,754 choices, peak 548.218 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-6.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-6.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 4f47dd7b4f7a0f94e170a58520529e191e4f25286a0c40b36a5c3dff61cffca8
and 400 timing rows.
