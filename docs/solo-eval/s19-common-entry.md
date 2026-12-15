# Local S19 playable entry window

This is the opt-in rule for the local A1 / frozen L16, L15, L14 comparison.
It does not register a rule in the application, modify old saved games, or
submit anything upstream. No ladder qualification is enabled here.

The [MMP S19 card](https://mmpgamers.com/support/aslsk/ASLSK_S19.pdf)
opens both groups' entry window on turn 1. [Starter Kit rules §3.1a
and §3.3](https://mmpgamers.com/support/aslsk/ASLSK4_Rules_September_2021.pdf#page=12)
give the pre-rally-action setup and bind actual entry to the declared own
Movement or Advance Phase. Both roles may now choose normal placement or
defer at the start of their own Rally, before other choices/rolls. Defer
is only for the whole unplaced group, by one turn, with the original
edges and equipment. Placement commits that group for this turn. Only
the normal placement is offered on the last own turn. Which portions of
a group may be staggered, and whether a whole group may choose not to
enter at all, are unresolved: whole-group and mandatory last opportunity
are conservative **local** choices, not a publisher ruling. Arbitrary
split or indefinite nonentry is not represented; don't call this full
official rules or use it for formal qualification on that assumption.

The bot's common policy acts the same on both sides and all four versions:
if any offered placement admits at least one publicly unobstructed MMC
onto the map with present stacking room, choose the first such placement.
Otherwise take the legal whole-group defer if present, or the first legal
placement when deferral is unavailable. This is a conservative current
room check, not a prediction that all entrants will fit. Rules still offer
both choices; the policy does not alter player legal moves. No random draws
or ordinary decision ordinals are consumed by these setup choices in the
new S19 mode. Retain the same building adapter and all ordinary policies.

The isolated same-turn exit guard from `f4dc272` preserves an actual exit
after an arrival: retire the due tag only when the engine confirms a
scoring exit. Offboard shortcuts and premature exits remain illegal,
and an actual unentered, already declared unit is still subject to the
unchanged deadline. The prior scheduled contrasts and arrival accounting
at `0769065/a7f544a` remain historical diagnostics, not bot decisions.

With `TRIPLE_ARM=L20A1 TRIPLE_S19_RULE=group-window-v1`, the standard
`solo-triple.ts` bundle uses the distinct `solo-triple-s19-window-v1`
label and headers, and refuses pre-existing seeds on an S19 job in this
mode. S7/S8 continue to use their original engines. Default or explicit
`fixed-t1` uses the old rules, and the explicit `legacy-s19-parity`
command pins the two archived old S19 seat orientations. Both modes
require their own matching archived S7/S8 parity before a fresh diagnostic.
No benchmark was run by this builder. Three independent exact-freeze
approvals and isolated CPU coordination precede any replay/smoke run.
