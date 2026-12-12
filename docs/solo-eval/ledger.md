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
