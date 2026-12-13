# S7 release 8 (second candidate)
One frozen policy passed each independent comparison against L1 through L7:
28–4, 31–7, 65–25, 403–309, 1142–1022, 298–240, 238–192.
See all-8-1 through all-8-6 and g8-a2. No pooling for acceptance.
4,004 distinct action hashes; SHA256 concatenating the raw 32-byte hashes
in that opponent order, then row order:
5073870f7a3f47b26d6d7d7d6438fa2a251018592a02b0d40faa9efcb1777baa.
1,846,677 choices, peak end-to-end 1,338.929 ms rounded up. Single CPU.
L5 pairs 591–787 were recovered by replay after a storage rollback; identical
outcome prefix SHA256, timings remeasured. The predecessor comparison also
restarted with its original salt. No duplicate games counted.
Web TypeScript clean, nine tests passed across five solo suites, Chromium
smoke showed generation 8 at #1, pause/resume, suggested move to #2,
exit and other seat at #0. Not a full browser match. Not an S1 result.
