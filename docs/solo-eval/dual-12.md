# Balanced 2 (L12)

L12 narrows the legal choices according to marginal objective value before
L11 ranks them. Same implementation for both maps. First attempt failed
the time limit; see dual-12-fast.md for the common exact optimization.
Only attempt two counts here; independent tests, E >= 1200 each.

| Reference | S7 | S8 | Total |
|---|---:|---:|---:|
| L11 |134–130|151–113|285–243|
| L10 A4 |21–21|42–0|63–21|
| L9 |22–12|34–0|56–12|

680 games, 266894 choices, peak 2867.350 ms. Not a pooled test.
Of the 42 extra wins vs L11, 38 were on S8. L12 won all 132 games on
the AM side of S8 against L11, but only 19 of 132 on the GE side.
Legacy L9/L10 had zero terminal exit counts across their 76 S8 games.
This measures completed exits, not intent.

Local solo defaults to L12; L11 remains available on both boards. Browser
smoke checked both seats on both maps through action two, pause/resume,
suggested move and exit. Typecheck and 21 focused tests passed.
