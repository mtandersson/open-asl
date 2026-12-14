# Fresh L20B screen: below the development threshold

No qualification or promotion. Both arms completed all 216 matched jobs. B gained two wins and lost none, short of the required three. The two gains came from reaching the exact quota, not changing the number of opposing exits.

| Reference | All wins A1 → B /72 | S19 AM wins A1 → B /12 | Blocks with changed action hashes (A1 → B held/quota) |
|---|---:|---:|---|
| L16 | 42 → 42 | 5 → 5 | 1: 9/9 → 10/9; 10: 8/9 → 8/9 |
| L15 | 45 → 46 | 3 → 4 | 9: 7/9 → 9/9 |
| L14 | 45 → 46 | 3 → 4 | 7: 6/7 → 7/7; 10: 6/9 → 8/9 |
| Total | 132 → 134 /216 | 11 → 13 /36 | 5 trajectories |

All 211 matching hashes also matched outcome and step count, including all 180 outside S19 AM. Five reserve choices changed, one per differing trajectory. The five final margins improved by 1, 0, 2, 1 and 2. A1: 106,979 decisions; B: 106,977. Peak end-to-end choice time 1,408.843 ms and 1,435.072 ms respectively. All 432 rows matched telemetry keys and decision counts.

## Evaluator freeze record

Transcribed from the evaluator's pre-execution message, not an independently timestamped registration file. Sequential A1 then B per reference on CPU0, 5 s per choice, no retuning or early selection. solo-triple-v1/train, train 20 REF 12 fresh20b-SALT, both seats on S7/S8/S19 with common building adaptation, 432 games. Require exact unchanged hashes, steps and results. Development screen: at least three net S19 AM gains with gains against two or more references and no negative reference. No qualification from this screen.

- L16 d3698c7bc08df7db457d754f46588ac8
- L15 6b2dc2f03fede72e4529754e7e2461a2
- L14 2df74b0eaf26083ef089ad56399651da

Use only the complete B-15r restart, not the interrupted three-game prefix. SHA256.txt lists the uncompressed byte streams (including stderr telemetry) and the original A1/B bundle and parity fingerprints as external references. The B source is 313b7b95ef92e250b0cb90c2d98bd655846adbe2. The paired pilot uses separate labels and is not included.
