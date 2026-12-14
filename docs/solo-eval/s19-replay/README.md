# S19: two contrasting matched examples, not additional games

These four rows replay **selected** AM-side training cases. They are intentionally opposite examples, not a representative sample, a causal comparison, a seat switch, or gate evidence. Both trials and both L16 controls ended in a GE win at scenario end. The engine found the AM building requirement unmet in all four. An interim tie at the quota is not a terminal win.

| Opponent / block | AM | Decisions | Held / quota after GE turns 3, 4, 5, 6 | GE MMC exits in turns 4, 5, 6 |
|---|---|---:|---|---|
| L15 / 3 | L20 | 434 | 0/6, 1/9, 0/9, 0/9 | 3, 0, 0 |
| L15 / 3 | L16 | 498 | 2/6, 3/9, 5/10, 9/10 | 3, 1, 0 |
| L14 / 2 | L20 | 516 | 1/6, 4/8, 5/8, 6/9 | 2, 0, 1 |
| L14 / 2 | L16 | 392 | 1/6, 1/9, 1/9, 1/9 | 3, 0, 0 |

Against L15, both AM players reached 1/6 in turn 2. L20 lost that point in turn 3 and peaked at 2 during turn 4. L16 gained four in turn 6 but finished one short. Against L14, L20 reached 6/6 in AM turn 4 and 8/8 in AM turn 6. The last GE movement interval shifted 8/8 to 6/9: two fewer sites and one additional qualifying exit. Inspect both components of the gap, not just peak control.

Observed entry counts match within each comparison. In turn 1 movement, AM recorded two MMC and three SMC entries and GE four MMC and two SMC in each game. Only the L15 pair also recorded one AM MMC entry in turn 1 advance. Counts track same-ID offboard-to-hex transitions during movement and advance, **not** opening placement, total units, or an audit of every arrival. Reverse transitions to the exited edge are logged separately; only GE MMC exits raise the quota, one per piece.

## Trace and provenance

Each line of phases.jsonl is one game. The seed includes the matched block. Phase fields show turn, active side, phase, last action index (one-based), sparse personnel transitions, AM holdings, quota and cumulative GE MMC exits at interval end. A boundary includes automatic resolutions; the side field is not attribution of every change. The interval list is not a complete engine event trace. No raw action lists or private state are included.

The archived solo-triple-v1 paired pilot (670f4e3, pixel LOS, common building projection) was checked by original bundle and parity SHA-256. A temporary copy replaced the launcher with a four-row serial driver and captured the same action JSON used by the original digest plus post-submit state hashes. The original picker was unchanged. Each row matched its archived action SHA-256, steps, winner, held, quota, exit count and margin. A fresh engine using the analysis helper and a transition observer validated all 1,840 actions, compared each resulting state and checked the final rule predicate and result independently. The states field is SHA-256 of concatenated lowercase SHA-256 hex strings of JSON.stringify(state) after each action. State hashes compare the two diagnostic paths **now**, not against unavailable historical intermediate states. No clocks from this diagnostic are competitive timing evidence.

SHA-256:
- Original bundle: 7dc129d89ef0ed6c149c9d83afcfb7d502b67d62053b4777f1bdae782f0a2ccd
- Parity: c471286ffdd732b107c807b737e54d872aae297fe1e2656817c060ad264a8ae2
- Pilot ind20-15: d0fbca0f9a3547299c61ba90e5594f642ac4264990aadd27b47b20b6505418e9
- Pilot ind20-14: baf420820b7c61c1fb202df3a3ee52c72938498e0cc76a5c66face8e018c2cdf
- phases.jsonl: 509342318729325b21d32913e8021638953ab58048be40b8cb1c7c41ad9dc2f1
