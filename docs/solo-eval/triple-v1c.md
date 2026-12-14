# L20C: single-leader rendezvous diagnostic

This diagnostic is a narrow alternative to A1, **not** B plus another change,
not a promoted bot and not a qualification run. Base d69246d includes the B
appendix. The engine, entry rules, adapters, frozen L14B/L15/L16, A1 and B
policy sources, user defaults and original protocols are unchanged. Rebuilding
an earlier executable requires its own historical revision. Do not mix their
hashes, parity files, or results with the diagnostic.

## Mechanism

Choose once via A1, with no second draw. Only reconsider a voluntary step or
stop for an already activated solo leader on the side still needing territorial
control. Do not divert a group, an entrant, a leader with companions to help,
an indispensable exit category, a current objective holder, an immediate
link-up or an immediate goal step. Decline the bid without a later own turn.
Keep adjacent recovery with the incumbent. Nothing here changes the ability
to start moving, a response, a rally, a scoring group or a move onto the board.

Look for an uncovered, broken, non-self-rally cohort two or three cells away.
Its weight is twice its size plus one for proximity to an unresolved site.
Price the incremental coverage over nearby spare leaders via a bounded
one-leader/one-cell maximum-weight assignment (at most eight needs), not by
assuming every unresolved cell is independently covered. Spare availability
is heuristic; nearby does not imply the other leader will actually help.
Compare the best path sharing A1's first destination with the best available
bid and keep A1 on equal value. For a strict improvement, select the exact
offered first action. Discard paths exceeding current ordinary movement
points or crossing visible residual, contested, occupied-by-opponent or
opponent-adjacent cells. Check every edge with public static rule validation.
Only the first step is offered now. No future turn, response, line of sight,
roll, later positioning, co-location or successful recovery is assumed. The
policy is recomputed at the next actual decision. A legal route is not a
guarantee of arrival or safety.

## Evaluation contract (after independent review)

Use the original bundle command in triple-v1.md on this revision and set
`TRIPLE_ARM` to exactly `L20A1`, `L20B` or `L20C`, even for parity. This
executable has no default arm and rejects `gate`. Parity is checked against
the same executable **and arm**. One worker, one serial game, single CPU,
unchanged outcome and time accounting: a returned pick over 5 s invalidates
the run, not a synchronous interruption. Full match watchdog unchanged.

For a matched A1-to-C comparison use the **same explicit** training label,
mode, block count and reference for both arms. The seed contains no arm.
`paired` still emits historical L16 controls; it does not replace the required
A1 run. Compare trial jobs by seed, map, seat and reference. Report all six
cells separately, including zero-change cells. By design, sides without a
territorial collection goal and scenarios with exit goals are negative
controls. Do not add a fallback if triggers are rare.

* On the first C rendezvous with `changed:true`, verify the A1
  `prefixChecks` record with the same step, SHA-256 of all earlier selected
  actions and selected index equal to C's prior index. Compare actual
  selected indices; later choices may occur in different positions. No C
  change implies identical A1/C action hash, outcome and step count.
* C records covered IDs, first destination bids, static route and movement
  cost, spare capacity, gain and phase. Step latency is separate stderr
  telemetry. The general counter still measures change relative to L16.
* In independently approved trace analysis check those IDs at the end of
  Advance, actual leader-assisted attempts and the same IDs standing on
  board after the next recovery opportunity, plus territorial control and
  active groups by turn. Separate removed, replaced or no-window IDs. Report
  ties, lost as well as gained outcomes, interruptions and safety failures.
  Aggregate one observation per job/recipient/window, not every path step.
  A matched seed does not synchronize dice once decisions diverge.

Six selected A1 histories suggested co-location correlated with return to
play. These were deliberately stratified by outcome, with repeated pieces
and strong clustering. Initiative, earlier position and chance could explain
the association. A lack of genuine interventions, no additional recovery or
a cost to scoring would argue against this mechanism. A fresh screen remains
separate from any later independent qualifier.
