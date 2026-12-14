# L20C: earlier recovery in two cases, no additional wins

Training only. **No promotion.** The declared screen required at least three net additional distinct recoveries at the first subsequent rally opportunity and no net loss of wins. The result was +2 recoveries, zero wins gained or lost. Only two jobs changed, with one tracked recipient each. Do not treat the later observations of these same pieces as independent interventions.

| Board | A1 AM wins | C AM wins | A1 GE wins | C GE wins |
|---|---:|---:|---:|---:|
| S7 | 3 | 3 | 10 | 10 |
| S8 | 11 | 11 | 4 | 4 |
| S19 | 4 | 4 | 10 | 10 |

Each cell is out of 12. Both arms finished 42–30 overall, 14–10 on S19. S19 uses the historical fixed-turn-1 setup with the shared building adapter, **not** an alternate timing rule. This is a result for the implementation, not a validation of tabletop timing.

## Two differences among 72 matched jobs

Both were S19 AM against L15. The first changed index in C differed from its prior selection, and A1 selected that prior index at the identical step and preceding action digest. All 70 other pairs matched on game action hash, steps and outcome.

* Block 1, step 258. At the GE turn-3 rally interval the tracked counter recovered in C, not A1. It also recovered in A1 at the following own rally interval. Terminal holdings went from 4/9 to 8/9.
* Block 2, step 181. At the GE turn-2 rally interval the tracked counter recovered in C, not A1. The difference persisted through the next AM rally interval. Terminal holdings went from 4/7 to 6/7.

Thus +2 at the first window becomes +1 by the next own window. Both remained losses. These are matched observations, not proof of cause: actions can change the subsequent random sequence.

## Reproduction and integrity

Reviewed freeze, bundle, arm-specific parity fingerprints, labels and observer job keys are in observer-manifest.json. The two complete 24-game parity runs matched the original parity rows exactly. The early header without games is excluded. Four six-game training blocks per reference (16, 15, 14) per arm; both seats, same labels, pixel LOS, CPU0 serial. All 144 training results matched their telemetry keys and decision counts, 35,028 decisions for A1, 34,968 for C. Peak end-to-end choice times were 901.539 and 875.605 ms (5,000 ms ceiling).

The separate observer captured only the changed jobs from the first differing choice onward. Its four records match training job, hash, winner and frozen cohort. They do not add games to the sample. The observer examines actual attempts and before/after status at rally, advance and phase boundaries; it is not a trace of every action. See triple-v1c.md in the parent directory. SHA256.txt lists the uncompressed original byte streams and the metadata file. The raw ZIP uses those filenames directly; decompress the repository .gz files before checking.
