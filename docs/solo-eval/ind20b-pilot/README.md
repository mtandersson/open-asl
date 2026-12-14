# L20B paired screening only: same labels as A

Source 313b7b95ef92e250b0cb90c2d98bd655846adbe2, tree f1217c9ffef58c6fcd7ea1f86e2c9cb9dcc5da43. Protocol solo-triple-v1, pixel LOS, original paired label ind20. Both sides use the shared building adapter on S19. No formal test or promotion. These are development labels reused deliberately; the single additional win is not independent confirmation.

| Wins (9 observations in each cell) | S7 AM | S7 GE | S8 AM | S8 GE | S19 AM | S19 GE | Combined |
|---|---:|---:|---:|---:|---:|---:|---:|
| L20B | 5 | 7 | 7 | 6 | 1 | 9 | 35–19 |
| L20A | 5 | 7 | 7 | 6 | 0 | 9 | 34–20 |
| L16 matched control | 3 | 7 | 6 | 6 | 0 | 9 | 31–23 |

Per reference, three blocks of six trial games and six matched controls. The 108 finished rows include 54 controls; control self-play for reference L16 can repeat a trajectory under opposite seat labels. No pooling as independent samples. All 106 matching action hashes agreed on steps and result, including all 99 outside S19 AM trials. Three changed reserve choices affected two S19 AM trajectories, both in block 2. Against L16 the final score moved from 6/8 to 7/8 (still short). Against L15 it moved from 6/8 to 8/8 (met). Each had two qualifying exits. No other outcome changed.

The 24-row parity check is separate. All 108 paired rows matched their telemetry keys, with 53,316 choices and no game errors. Peak full decision time 1,041.24 ms, peak reserve substep 13.475 ms. The 5 s limit is on the full decision. Archives use complete parity2 and 14r outputs rather than counting interrupted runs. SHA256.txt lists checksums of the uncompressed original byte streams and comparison references. Only completed B files are packaged; decompress each .gz to check the original digest. Treat the supplemental .time records as telemetry, not results.
