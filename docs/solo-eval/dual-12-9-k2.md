# S7 + S8 aggregate generation 12 vs L9, test index 2

Serial CPU0 balanced v1, 5 seconds including context, one match at a time.
Salt fb6a55de7cbb680420a168581f7b014c, bundle SHA256
d1459605cd0bd8b035c3e7e0de8666ceff90133b33586888bd0238b687f8c593.

Through 17 four-game blocks: 56–12 (+17, −0), AM 23, GE 33 wins.
Wins/losses [S7 AM, S7 GE, S8 AM, S8 GE]: [[6, 11], [16, 1], [17, 0], [17, 0]].
25,657 choices, peak 2867.350 ms. Passed this contrast. E=1256.1292 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc dual-12-9-k2.[0-9]*.jsonl.gz | sha256sum
gzip -dc dual-12-9-k2.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect df577b369bd2f94c9259704b4b672492b6642b3d8e2151d8f2af532a3f7c3578
and 68 timing rows.
