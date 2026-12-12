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
