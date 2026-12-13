# S7 generation 9 vs L7, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt bb09a159ef3bbfdbf15d0aba14bd7e8f, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 606 paired seeds: 641–571 (+55, −20), AM 57, GE 584 wins.
487,439 choices, peak 440.053 ms. Passed this contrast. E=1329.2207 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-7.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-7.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect aa8058147b8f027c8e61bce36a0ba9203e4609179c9820fae83465a6dd2559dd
and 1212 timing rows.
