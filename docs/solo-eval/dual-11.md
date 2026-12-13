# Balanced 1 (L11)

First qualifying shared policy, under balanced-v1. The three separate
four-game-block gates passed on attempt one. See dual-11-{10,9,8}-k1
for individual logs, sample counts, seat splits and replay salts.

| Reference | S7 | S8 | Aggregate |
|---|---:|---:|---:|
| L10 A4 (selected baseline) |18–18|36–0|54–18|
| L9 |19–11|30–0|49–11|
| L8 |19–15|34–0|53–15|

Across 200 games and 75,240 decisions the peak was 2191.362 ms. This is
not a pooled test. Most of the difference came from S8, whose scoring
objective none of the old bots optimized. S7 results alone do not
establish improvement; on S7 the AM seat won only 10 of 50 for L11.
No inference about S1. Legacy S7 L10 and L9 remain selectable.

Run pnpm --filter @asl/web dev and open /solo.html at the printed
address. Choose a scenario and either side. Play suggested move uses
the selected policy on your own turn. This is local, not network play.
Browser smoke checked both seats on both maps through two actions,
pause/resume and exit, not a human full-game endurance test.
