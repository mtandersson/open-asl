# S7 G7-A3 versus L5 and promotion

Original independent evaluation: serial v4, CPU0, 5000 ms end to end,
k=2, salt e514bca25ad4dea8d5200952d72a9e87, frozen bundle SHA256
2efd29b4e883bea2ff08c7ea5eaf573bec6213003597836186ad6ae4a5c6f8a9.
Passed at 1,104 pairs: 1,166–1,042 (+142, −80), E=1461.117349432395
vs 1200. All 2,208 games finished; 1,031,157 choices; peak 622.097 ms.
Original result stream SHA256:
c0ce6b8b4214f199aaa0c35c107a83a5eb1b36f3f3ac07901935bf9b668e4184.

The cloud workspace rolled back after verification and before publication.
The complete replay now matches the original SHA256 exactly. Timings are new,
and no replay counts as additional evidence.

G7 defeated L1–6 in six separate tests (4,788 games) on S7 only. TypeScript,
eight focused tests and a Chromium smoke check of both seats, suggested move,
pause/resume and exit passed before rollback. No full browser match or S1 claim.

Reconstruct the original results in this directory with:
~~~sh
gzip -dc all-7-5.[0-9]*.jsonl.gz | sha256sum
gzip -dc all-7-5.time.*.jsonl.gz | wc -l
~~~
Expected results digest above; 2,208 new individual timing rows (non-game
progress lines excluded). Only the recorded gate salt was supplied instead of
drawing a fresh label. Same frozen binary and serialized CPU0 execution.
