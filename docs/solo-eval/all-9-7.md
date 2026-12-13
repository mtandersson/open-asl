# S7 generation 9 vs L7, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt bb09a159ef3bbfdbf15d0aba14bd7e8f, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 176 paired seeds: 185–167 (+15, −6), AM 16, GE 169 wins.
141,219 choices, peak 409.103 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-7.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-7.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect e5c369a195cfdd0fdadd7be975328319443154634f4b12b7577417fed76a9afc
and 352 timing rows.
