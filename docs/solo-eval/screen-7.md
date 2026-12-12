# S7 exploration before G7

**Training only** against L6. No validation labels spent. Each row has distinct
training seeds. Raw paired results: screen-7.jsonl.gz, one JSON record per trial.
Not all exploratory code is preserved; these scores are diagnostic, not claims
of replication or promotion. Earlier lost screens are excluded.

* 223: expand expected-value menu from 24 to 96. 224: alternative victory-route
  weighting. 225–226: combine, increasing route weight.
* 229–234: change phase completion value alongside wider scoring.
* 235–237: change trigger for reprioritizing claimed squares.
* 238–242: vary the distance field and penalties for clustering.
* 243–250: use one UI-available optional move modifier for AM on selected
  turns only. 249 (turns 1 and 6) is retained as a **disconnected prototype**.
  Only after selecting a legal action does it submit one proposed flag to
  the normal validator on the redacted player view. If rejected, the original
  action object is returned. The original menu and all other policies stay
  untouched. The test verifies both valid and ineligible choices. No change
  to the playable default or official gate.

| Trial | Pairs | Games W–L | Positive | Negative |
| --- | ---: | ---: | ---: | ---: |
| 223 | 16 | 17–15 | 2 | 1 |
| 224 | 16 | 16–16 | 0 | 0 |
| 225 | 16 | 17–15 | 1 | 0 |
| 226 | 16 | 14–18 | 1 | 3 |
| 229 | 16 | 14–18 | 0 | 2 |
| 230 | 16 | 12–20 | 0 | 4 |
| 231 | 16 | 16–16 | 1 | 1 |
| 232 | 16 | 16–16 | 1 | 1 |
| 233 | 16 | 16–16 | 0 | 0 |
| 234 | 16 | 14–18 | 1 | 3 |
| 235 | 24 | 23–25 | 0 | 1 |
| 236 | 24 | 21–27 | 0 | 3 |
| 237 | 24 | 24–24 | 0 | 0 |
| 238 | 24 | 25–23 | 1 | 0 |
| 239 | 24 | 24–24 | 0 | 0 |
| 240 | 24 | 24–24 | 1 | 1 |
| 241 | 24 | 24–24 | 1 | 1 |
| 242 | 24 | 21–27 | 2 | 5 |
| 243 | 16 | 13–19 | 1 | 4 |
| 244 | 16 | 15–17 | 0 | 1 |
| 245 | 16 | 17–15 | 2 | 1 |
| 246 | 16 | 17–15 | 3 | 2 |
| 247 | 16 | 17–15 | 1 | 0 |
| 248 | 16 | 16–16 | 1 | 1 |
| 249 | 16 | 19–13 | 3 | 0 |
| 250 | 16 | 15–17 | 0 | 1 |
