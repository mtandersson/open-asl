# S7 engineering test ledger (not S1)

## Generation 1, attempt 1

* Frozen build 62903b19bfea7ad7dfbc122f822a4d27751efa65, challenger.ts SHA256
  9e401d769b746c0c7f846287d9e99d9db2bca39f91bf292daf264b6601277fea.
  Harness 83b8c8a, pixel LOS, v1 vs uniform v0. Bundled with esbuild.
* Cloud restart after five games. Rebuilt same harness replacing the random
  salt with the original 3e1a29bc1a3af2bb80f1b3e2f6e839e4. The interrupted
  file is a byte-identical prefix of the replay and is not counted twice.
* g1-a1.jsonl SHA256 edf95c5e6d7d76eb1f9b362e9770eea5d4077737c1bcdcc97894d5345cc8f341.
  First threshold crossing at 15 pairs, 11 positive sweeps, four splits,
  zero negative sweeps; E 654.392630815506 vs 400. Score 26–4, am 11/15 vs
  0/15 and ge 15/15 vs 4/15. All games finished normally. Pass for S7 only.

## Generation 2, attempt 1

* Frozen 1181ce19cfe9199bc1520fc75cd2df45b1526a55, challenger.ts SHA256
  dc992faaa128617275efc31f1b76e0c7ee4bbc8a59e8fb129ddaf5492af18629.
  Harness 83b8c8a, pixel LOS, v2 vs v1 (previous winner's policy unchanged).
* g2-a1.jsonl SHA256 e9b42de367715695c53dd52871e4c08faa745e36c8a84d72eb62e8ed88944841.
  First threshold crossing at 90 pairs; 31 positive sweeps, 51 splits and
  eight negative sweeps; E 436.6661305607911 vs 400. Score 113–67, am 73/90
  vs 50/90 and ge 40/90 vs 17/90. All 180 games finished normally (87,633
  actions). Pass for S7 only.

## Generation 3, attempts 1 and 2

Both compared against L2 on separate fresh namespaces. A2 could only replace
L2 if A1 failed. Both hit the 512-pair cap without qualifying. Neither is
promoted. All 2,048 games finished with no logged failures.

* Attempt 1: b4fd65b4178346c16a693c2d01424e9b5399015d, actor observation
  included public analytical probabilities. Score 550–474; am 273 vs 235,
  ge 277 vs 239, +120 / −82 / 310 neutral, 521,832 actions. E 6.056 < 400.
  g3-a1.jsonl SHA256 4ee9a97b50487cc61a30189f7e1ca7d07046b0bc7c3a2841034428c4c97b619e.
* Attempt 2: 82b22efa213feeeebca08ccb5b46c7ca790ff9b6, actor observation added
  public points, not A1 probability helper. Score 546–478; am 303 vs 269,
  ge 243 vs 209, +133 / −99 / 280 neutral, 550,904 actions. E 0.828 < 1200.
  g3-a2.jsonl SHA256 6b072c5ec6abeacc9f0d1587cc2b43c0375c2bdbe63f74399f6634448482443d.

A cloud restart interrupted A1 after 689 games and A2 after 287 games.
Resumption used the original bundles and namespaces with prefix results
fed back in order, replaying each final three games from scratch. Both
original JSONL prefixes matched byte-for-byte, and all pair assignments,
cumulative evidence and first-stopping constraints were rechecked.

## Generation 3 attempt 3 and ineligible conditional generation 4 attempt 1

* A3, frozen 31f04255b38aa4e040090e4e36047cf64db0e9f3, 512 full pairs vs L2,
  567–457 (am 297 vs 242, ge 270 vs 215), 159 positive / 104 negative /
  249 neutral. All games finished, 543,626 actions. E=65.014 <2400. No promotion.
  g3-a3.jsonl SHA256 5726f8498c90baf818b676d24abcebf1dcd361508ebb51fcb90aca6e1ab81e26.
* Conditional G4 attempt 1 be7af05c4b2725d6b2074459b8b5cb6803341814 vs A3
  was only eligible if A3 passed. A3 failed; this attempt is ineligible
  regardless of results. Archive contains first 226 pairs only. Its alpha
  is spent. The next G4 test must use k >= 2. Current incumbent is L2.

## Generation 3 attempts 4 and 5

* A4, b121237f093b3a97132373b377aba183e9adcdf6 vs L2 on fresh labels,
  218–134 at 176 pairs (am 124 vs 82, ge 94 vs 52). 67 positive, 25
  negative, 84 neutral. 188,477 actions; E 5270.284 >4000. Passed; L3 is A4.
  g3-a4.jsonl SHA256 0999d2a52575688ba85a8be572960d73f598c8a9df2bb37f6db947858a8181cc.
* Conditional A5 7c3a822bb2ac8ced2075c84943393564418b2da0 vs L2 reached
  43–13 at 28 pairs (E 9413.957 >6000) but is ineligible because A4 passed.
  Alpha spent, never count this as a promotion. Must retest against A4 on
  fresh seeds. g3-a5-ineligible.jsonl SHA256
  f75a96f2186b7887b3fe9c599ae0833ebad66f037a14ddfc4f71bb39f31bfc93.

G4-A1 shutdown detail: 149 additional games were logged after the archived
226-pair prefix before termination. All 601 games ineligible, no score used.

## Generation 4, attempt 2

* Frozen 91d68fbea53b2b475c9b893c12563b084b2915f6; L4 vs accepted L3
  (G3-A4). New labels, no reuse of conditional G3-A5 holdout.
* 29–5 at 17 pairs; am 13 vs 1, ge 16 vs 4; 12 positive, 0 negative,
  5 neutral. All 34 games finished, 18,263 actions. E=1266.326 >1200.
  Accepted. g4-a2.jsonl SHA256
  f533509aad6e19172a5f241dc166a7a0bc41889011711a378df7907a1c06f297.
* Compatibility: ran train 3 2 4 with fixedA and fixedB under both frozen
  implementations (G3-A4 and G4-A2). Byte-identical JSONL for both labels,
  including all 16 game action hashes. One copy of each file archived.

## Generation 5, attempts 1 and 2

Both hit the original 512-pair cap, no crossing. All 2,048 games finished.
Neither policy is promoted, and neither test can be extended.

* A1 31bcf0e01d80be66d6fc6a5a54ad932ea756dab6: 547–477 (am 142 vs 107,
  ge 405 vs 370), 100 positive, 65 negative, 347 neutral, 508,900 actions.
  E=9.291 <400. g5-a1.jsonl SHA256
  4719c5472a506ce352b7acb51a829d409084efe26be8035a79f2b012aede66a4.
* A2 d5707e6499b8e5a23d0b055446f7a969dc886f3f: 562–462 (am 142 vs 92,
  ge 420 vs 370), 114 positive, 64 negative, 334 neutral, 505,878 actions.
  E=283.189 <1200. g5-a2.jsonl SHA256
  366751d7163937bd11a89e2e4acfb121e2e978464ace572ef7ffa9d9bc5f5c06.
* train 4 3 4 fixed4 replayed byte-identically under G4-A2 and G5-A2.
  All eight individual game rows also repeated exactly with the future
  two-worker runner. Only one copy of the serial replay is archived.

## Generation 5, attempt 3

* Frozen 6f79259be955666f486665507bc62c6d1ecd9605 vs L4, original cap.
  A3 scored 217–147 at 182 pairs (am 68 vs 33, ge 149 vs 114); 52 positive,
  17 negative, 113 neutral. 186,328 actions; all games finished.
  E=3005.333 >2400. Accepted as L5.
  g5-a3.jsonl SHA256
  1c8ed0b14d51415006d3f29a997c89148bd6ffff7a02ee92d228add9b05f9a01.

## Generation 6, attempt 1

* Frozen 504b733582b5e6d42f46ce4089c354db640ffcea vs L5, 1536-pair cap;
  L6-only public manual setup proposal. Training replay fixed5 L5 vs L4
  matched all eight game records byte-for-byte with original L5 runner.
  G6 A1 scored 93–99 at 96 pairs (am 14 vs 17, ge 79 vs 82); 13 positive,
  16 negative, 67 neutral. 87,931 actions; all games finished.
  E=0.04632 <400. Stopped for futility, L5 retained.
  g6-a1.jsonl SHA256
  8b8f263f020794e181e5ef9279fc148b02289c8135ad443b33354a51227e9427.

## Generation 6, attempt 2

* Frozen b9dbc35e9a3d41e91104982e9d817eae86edb7d3 vs L5, no extra setup
  action. A2 scored 1568–1504 after 1536 pairs (am 364 vs 332, ge 1204 vs
  1172); 128 positive, 96 negative, 1312 neutral. All games finished in
  1,515,221 actions; E=0.64314 <1200 at cap. No promotion.
  Switched to serial CPU0 after pair 163, then recovered interrupted cloud
  after pair 293; both times preserved seed namespace and 250 ms budget,
  replayed final four games of previous prefix, verified byte-identical
  prefixes. Replays counted only once.
  g6-a2.jsonl SHA256
  8861dd1b9904457490b9238c807b8587cef7710aab3ce65c11627241c2f7caae.
  Stored losslessly as g6-a2.jsonl.gz; use gzip -dc g6-a2.jsonl.gz to recover the exact JSONL bytes before hashing.

## Generation 6, attempt 3

* Frozen 923a45a27139bb4015ea3c47d9ca0bf8c4582689 vs L5, serial v3, 5s
  ceiling for both, one CPU, L6-only manual proposal. Accepted L6 on S7
  with 341–265 after 303 pairs (am 63 vs 25, ge 278 vs 240); 60 positive,
  22 negative, 221 neutral. E=2488 >2400. All games finished. Recovered
  after pair 114, replayed final four games of previous prefix, verified
  byte-identical prefix. No double-counting. Separate g6-a3.time.jsonl
  contains first observed seat timings for each game: max 244.203 ms,
  0 of 289,630 picks above 250 ms.
  g6-a3.jsonl SHA256
  04bbe104a1528165dfd7e004fb763404ae2a227a456ab0edf12795cb72ad19e1.
