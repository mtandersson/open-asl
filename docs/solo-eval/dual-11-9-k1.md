# S7 + S8 aggregate generation 11 vs L9, test index 1

Serial CPU0 balanced v1, 5 seconds including context, one match at a time.
Salt ba425d11aa08161e38a45065638159ca, bundle SHA256
7c4a375ea784446f7aa98179f97278eee1a6468b2d533a423d6048284c35ddeb.

Through 15 four-game blocks: 49–11 (+15, −0), AM 20, GE 29 wins.
Wins/losses [S7 AM, S7 GE, S8 AM, S8 GE]: [[5, 10], [14, 1], [15, 0], [15, 0]].
22,413 choices, peak 1906.874 ms. Passed this contrast. E=440.83308 vs 400.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc dual-11-9-k1.[0-9]*.jsonl.gz | sha256sum
gzip -dc dual-11-9-k1.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect db83b501891c09f38423b53ea3d14524ceaca6468912b10a462b575f2d5fa9aa
and 60 timing rows.
