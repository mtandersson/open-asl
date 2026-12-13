# S7 exploration after G7-A1

These are only training sets. No gate run or promotion in this commit.
Ordering screens lost to a prior interruption are excluded. Remaining rows
have raw games in g7-training2.jsonl.gz, one training stream after another.

* match7trial: L7 tempo plus a public bipartite allocation of scoring
  opportunities, reserve heuristic and terminal objective check: 66–62.
* s7dense-{205,207,208,210}: same policy varying the AM manual setup
  candidate, respectively (preferred row, capacity) = (2,2), (0,3),
  (10,3), (5,1). Scores: 30–18, 24–24, 27–21, 23–25. The final choice 205
  retains the prior row and doubles the available slots. No opponent inputs.
  As before, only use the single proposal if legal in the redacted view.
* L6 stays the default. Passed web TypeScript and eight focused tests
  including submission of this setup. No strength inferred from legality.
