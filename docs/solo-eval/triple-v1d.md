# L20D: bounded goal allocation (diagnostic arm)

L20D is an explicit opt-in experiment on the unchanged A1 / L16 decision
chain. It does not import B or C strategy, change default play, alter S19's
fixed turn-1 workspace rules, launch a promotion gate, or claim a result.
Use the archived local L20C successor (tree 607c995c...) matching public
solo/three-map at 2a1672e; the runner still requires same-arm archive parity.

Advance only, collecting side only, before the final own turn. An ordinary
single-counter Advance can change when a static view of the entire eligible
team covers more of the outstanding quota or reaches it at lower cost.
One cell per control-hex objective, one footprint per whole-building
objective. A bounded rectangular minimum-cost assignment gives any counter
to at most one site and any site to at most one counter. Opposing presence
anywhere in a building or unresolved combat blocks the footprint. Existing
ownership and the engine's S19 dynamic quota are authoritative.

The exit branch reserves separate half-squad equivalents and leader slots
and charges actual opposing exits to the threshold. A full squad supplies
two equivalents once. An exit path must terminate at an exit gate allowed
that turn and adjacent to an actually valid exit action, checked statically
with the real validator. Arriving at a gate is not an exit or banked credit.
No exit category can worsen in exchange for another.

The static route graph allows at most two on-board hex steps past the
candidate position. It respects effective passable terrain, visible
opposing occupants and combat markers; it does not forecast future fire,
stack contention, actual Movement allowance, rolls or replies. It does
not reprice direct captures, entry, direct exits, stacks, last turns,
leadership/recovery choices, or moves next to a visible opposing unit.
The overlay keeps A1 on ties, unfamiliar rules, large workloads and
validation failure. The graph and exact assignment are bounded by 24
actors, 48 sites, 64 evaluated Advance bids, 180 menu actions, 8 exit
gates and 192 per-counter gate validations. Engine state is never mutated,
no later hidden state or dice is consulted, and the original draw budget
and time check through final validation remain in force.

Unit fixtures are single decision snapshots, not played games. A1 logs a
prior-history hash and selected index at its APh choices. D logs each real
change with prior/selected original indices, the same prefix hash, quota,
assigned coverage/cost, coordinates and duration. Compare only first
divergences against a matching A1 run (same label, reference, map, seat);
succeeding positions may be different. Log negative controls (all
noncollecting seats), S19 fixed-T1 caveat and category separately.
Predeclare objective progress measures and seed labels after independent
review. No matches or replays are run by the builder.
