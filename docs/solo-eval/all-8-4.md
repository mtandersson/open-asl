# S7 generation 8 vs L4, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt fda18f0a5090acc01a6ee969266b5573, bundle SHA256
b2cf9d7ac05af98ad38fe884148a8393cd1b0f67df7e8aca53069f96dbde4386.

Through 356 paired seeds: 403–309 (+85, −38), AM 97, GE 306 wins.
351,702 choices, peak 696.485 ms. Passed this contrast. E=1616.4222 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-8-4.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-8-4.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect e589255b8c85acf65c6bda721e717c4455b0da59103185416c9a75a9de9b201c
and 712 timing rows.
