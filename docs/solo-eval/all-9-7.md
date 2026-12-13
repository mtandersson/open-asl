# S7 generation 9 vs L7, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt bb09a159ef3bbfdbf15d0aba14bd7e8f, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 588 paired seeds: 621–555 (+53, −20), AM 55, GE 566 wins.
472,703 choices, peak 440.053 ms. IN PROGRESS. The score is not a validation result.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-7.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-7.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 61b5e7a33125ee46f4abcbc3c36210c6c31995b7ddceedf373ca0a8c08c140cc
and 1176 timing rows.
