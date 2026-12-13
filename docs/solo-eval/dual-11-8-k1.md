# S7 + S8 aggregate generation 11 vs L8, test index 1

Serial CPU0 balanced v1, 5 seconds including context, one match at a time.
Salt 506f111156c55b9620dff94106f1caa8, bundle SHA256
7c4a375ea784446f7aa98179f97278eee1a6468b2d533a423d6048284c35ddeb.

Through 17 four-game blocks: 53–15 (+17, −0), AM 19, GE 34 wins.
Wins/losses [S7 AM, S7 GE, S8 AM, S8 GE]: [[2, 15], [17, 0], [17, 0], [17, 0]].
25,821 choices, peak 2191.362 ms. Passed this contrast. E=547.06542 vs 400.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc dual-11-8-k1.[0-9]*.jsonl.gz | sha256sum
gzip -dc dual-11-8-k1.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 2b03b10f8e04afb61ea9dbab9b123a97e195aa386f87d30ddd11017bb18fd596
and 68 timing rows.
