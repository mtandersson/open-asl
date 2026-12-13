# S7 G8 training: phase

The phase census (separate training run diag8, both labelled
policies used L7) had 16/16 identical action-hash pairs. Only 5 of
16 reached a turn-6 decision. Below: varying AM PFPh end-phase
score from 50 to 4/8/14/21/30 on turns 2–4; 906 uses 14 from
turn 2–5 at CVP >=3, 907 uses 8 from turns 3–5 at CVP >=3 and
908 uses 5 from turns 3–5 at CVP >=5. No win claim from this screen.
Separate census file: g8-diag.jsonl.gz, header, raw results, summary,
then first-seat PROBE records [label, AM version, turn, actor, phase,
choice type, menu categories, menu size, active count, AM control, CVP].
Records cover active-owner decisions or menus with more than one choice.

Training only, not an official gate. No promotion. Results concatenated
in listed order with headers and summaries in g8-phase.jsonl.gz.

|Screen|Wins|Losses|Positive|Negative|
|---|---:|---:|---:|---:|
|901|14|26|1|7|
|902|19|21|1|2|
|903|22|18|4|2|
|904|20|20|1|1|
|905|20|20|0|0|
|906|23|17|3|0|
|907|20|20|3|3|
|908|20|20|0|0|

Across variants: 158–162, not a single policy score. Maximum elapsed
per pick including context: 1330.789 ms. Single CPU; one game at a time.
