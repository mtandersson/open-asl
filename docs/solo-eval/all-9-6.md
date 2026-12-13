# S7 generation 9 vs L6, test index 2

Serial CPU0 v4, 5 seconds including context, one match at a time.
Salt ae525e003ef7502ba59a36e316dc5bab, bundle SHA256
d6a28117c5de51998748dad4ac5706722ef2a519cdbe509bbf8c0989e23de9b5.

Through 648 paired seeds: 692–604 (+78, −34), AM 82, GE 610 wins.
535,119 choices, peak 525.144 ms. Passed this contrast. E=1302.4427 vs 1200.
Not an S1 result. No promotion based solely on this comparison.

Reassemble paired output and individual timing records from this directory:
~~~sh
gzip -dc all-9-6.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-9-6.time.[0-9]*.jsonl.gz | wc -l
~~~
Expect 48b99bb68d1f78be9c6c594faccf8eb54ded11973c5066216e030762959c0aaa
and 1296 timing rows.
