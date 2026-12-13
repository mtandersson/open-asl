# S7 terminal-condition diagnostics, after G7-A2

Training only. Six additional streams in g7-endpoints.jsonl.gz (640 games).
No new formal test. All are A2 variations.

| Label | Change | W–L |
|---|---|---:|
|s7blend-327|coverage 325 plus opening group preference|93–99|
|s7recovery-331|opening groups plus AM endpoint check|33–31|
|s7recovery-332|opening groups plus both endpoint checks|32–32|
|s7recovery-333|AM endpoint check alone|31–33|
|s7recovery-334|332 with higher preference to end a valid path|37–27|
|confirm334|334 unchanged on fresh training labels|91–101|

The strongest small-screen result reversed on extension, so it was not promoted
to an official trial. Across these streams and g7-coverage.jsonl.gz, 928 games,
only 88 ended with at least 15 AM scoring cells. AM won 85 of those and 17
further games with fewer. This is diagnostic only: different variants and
selected training sets are mixed. It motivates testing differentiated cell
assignment rather than further tuning the endpoint check.
