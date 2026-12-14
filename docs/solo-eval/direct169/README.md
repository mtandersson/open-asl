# S7 diagnostic only: L16 vs L9 A2

[Balanced L16](../dual-16.md) won 11–5 against the [S7-only L9, attempt 2](../g9-promotion.md).
L16 as AM: 3–5; as GE: 8–0. Three paired sweeps for L16 and five splits.
Eight independent 128-bit labels, each used twice with seats swapped. The 16 games
are not independent observations. This small, single-scenario diagnostic is
not a qualification, promotion, or claim about other scenarios.

One serial [frozen balanced worker](../dual-16-preview.md), pixel LOS, 6,000 steps,
5,000 ms per end-to-end choice, 4,096 random draws per choice. All games
finished, 6,896 choices, peak 1016.990266 ms. No formal capital test.
To replay, use the stored header jobs unchanged in order, sending each to
the worker only after the previous result. Compare game hashes and outcomes,
not wall times. Timing file includes policy and end-to-end arrays in ms.

SHA256 (logs after decompression):

~~~
2beb6b59c9d7d74a9982e8369e34b3df50d2434c77ce3894afcff624f48b34b7  dual16a.mjs
31286eee40a3e08738ca1799e997ac498e622f7732c2f22f4c61b1e1af970f94  original diagnostic driver
d1ee42afd386267c641538b2ce5fafb471d8aa998048c36e79696b7ef8cc20b6  direct169.jsonl
1627882eb33ecfe058233bd491dc853fdef8c34331c070df1c41781060f05d6b  direct169.time.jsonl
~~~
