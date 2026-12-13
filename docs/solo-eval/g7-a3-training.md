# S7 G7-A3 freeze (screen 348)

A2 plus one distinct public distance field for each potential starting cell.
A scoring cell receives one cost point per friendly token strictly closer,
capped at three. Both movement and advance choices use the actual origin.
No menu-order proxy, opponent ID, RNG or private information enters that field.
L1–L6 keep the single shared per-decision field. No changes to the engine,
victory, budget or defaults. Type check and eight focused tests passed.

Training only: confirm348, 96 pairs, 109–83 (+15, −2, 79 splits).
The formal predecessor comparison requires attempt 3, threshold 2400,
then independent checks against L1–5, all on this identical policy.
