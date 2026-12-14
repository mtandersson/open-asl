# L20B: provisional building leads (candidate, not qualified)

This is one change to [A1](ind20/README.md), not a new game rule or a new
ladder version. It runs only in the isolated triple evaluator. No default
or UI changes. The references, common adapter, [protocol](triple-v1.md),
seed scheme, budgets and stopping rules are unchanged. Review this exact
build before authorizing any game; the evaluator owns the sole CPU slot.

## Hypothesis and implementation

A1 sometimes meets a dynamic building quota while the other side still has
a turn. An archived example went from 8/8 to 6/9. This selected case is not
an estimate of how often the problem occurs. A single extra point or a
protected holding might reduce such reversals. B cannot address failures
before a lead is reached, such as a separate 0/9 loss.

* In `scripts/solo-triple.ts`, only candidate decisions call
  `publicReserve` and `comparePhase3V20B` in
  `apps/web/src/ai/phase3v20b.ts`. All A1 dependencies and the adapted
  L16/15/14 path are as in [v1](triple-v1.md). A1 runs exactly once.
  The extra projection uses the same redacted actor view and offered
  options, not a second run, policy draw, hidden state or opponent identity.
* Only the collecting side's own MPh/APh with an offered voluntary stop
  and an **already met** standalone building objective with a positive
  integral exit surcharge qualifies. The real `achieved` test includes
  previously exited counters. It is not a prediction of the final result.
  The next player turn follows `gameTurns`, first side and half turns.
  `exitHexes` queries that turn number for each visible eligible counter.
* Margin = sites held minus current quota minus potential exit surcharges
  minus potential site losses. Each opposing Good Order MMC on board
  gets at most one liability. Allocate reusable gates first (one or more
  points apiece), then use maximum matching between remaining counters
  and distinct uncovered buildings. Any own personnel in any cell protect
  an existing holding in this proxy; only eligible groups can claim a new
  clear site. Recompute occupancy at both ends of a proposed shift.
* This is a one-neighbor stress estimate, **not** an exact search, lower
  bound, or guaranteed reply. A rival may be on or one passable neighbor
  from a gate or site. The proxy ignores longer paths, intervening phases,
  stack limits, movement costs, future rolls and contested outcomes.
  A selected `move.start` is a legal declaration only. Its potential is
  the best nearby open opportunity or staying still. The next actual
  menu is evaluated afresh. A step or advance must itself be offered;
  the base chooser retains occupied destinations and unmodeled actions.
* Change only if A1's stressed margin is negative and a strictly better
  offered estimate exists. Keep A1's exact object on equal best value.
  No entry, setup, response, retreat, scoring or adjudication change.

## Observations for the evaluator

Build and exercise **only after independent review and release** under the
same v1 protocol. Include `soloPhase3v20b.test.ts` in the focused tests.
Comparison headers and summaries identify `arm: "L20B"`; numeric version
20 is retained to allow a paired training contrast on the archived
`ind20` jobs. Pin a fresh bundle SHA and parity report.

* Trial rows retain the existing `changes` counts vs L16. Optional
  `reserve` lists each modeled provisional decision, **including ties**.
  Each entry has one-based action step, turn/phase/side, zero-based
  indices in the original menu, A1 and selected types, actual threshold
  status, calendar, rate, quota, and estimates before the action, for
  A1 and for B. `exposed` counts matched sites, not every empty building.
  A start estimate is counterfactual, not a recorded gain. `changed` is
  checked against semantic action equality; A1 and L16 coincide here.
  Menus with no voluntary stop, no later reply or an unmodeled A1 action
  have no record. `telemetry.reserveTimes` in stderr pairs steps with
  full decision milliseconds. Timings are never part of policy or stdout.
* Compare identical training jobs with A1 by job and seat. Check that
  unchanged choices give identical trajectories, especially on the
  other goals and the non-collecting seat. Count inspected games,
  actual changes, changed trajectories, gain/loss in terminal held-minus-
  quota margin and outcomes on **all** matched jobs, not just close ones.
  Report reserve-only changes separately from A1-vs-L16 bid changes.
  Training diagnostics do not qualify a policy. Check an untouched
  label before any fresh, preregistered three-reference qualification.
