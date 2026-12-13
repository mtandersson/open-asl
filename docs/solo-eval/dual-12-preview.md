# L12 pilot and freeze

Training only, p2-first12-{11,10,9} in descending order, 3 four-game
blocks per incumbent. The L11 vs L10 pilot replicated byte-for-byte
(all 12 game rows, header and summary) under this runner. L12 calls
the same L11 chooser over a goal-aware subset; setup unchanged. Web
and runner typechecked, 21 focused tests passed. No map ID decision
and no opponent-specific policy. See balanced-v1.md for protocol.
Attempt 1, E >= 400 per comparison required vs L11, L10 and L9.
Binary name dual12a.mjs; hashes:

~~~
b32322306e47a8738c5ca5a5c24d41c445e479675a3d5c24951338ae9a3df14b  ../asl-climb/dual12a.mjs
10c499ed2d3cd7ea95e732676c27afeb54a154e217d9e73bc909bc66d53d2d66  apps/web/src/ai/challenger.ts
9b06a66e93d0b442d15f39439fa480c4be1c9601874d38e73bea3dd32fe3e429  apps/web/src/ai/phase2.ts
3ce2506689fd084047c2aa44bb0893ef37e5cc36d86a22323f3923b9babd79b1  apps/web/src/ai/phase2v12.ts
f962b7386ee4e221e72f533bb5859f550867fe2a0d3aa01f8dce769177882693  apps/web/src/ai/tempo.ts
3fa3fb7eee88c896166bd995ef3c3de8c59c5c0c5af213a04630393225f33653  apps/web/src/ai/expectation.ts
fea16bfc1bdb10cbfc40f9269d2001e508c9bf2e1da6177ddce460a0cd55e477  scripts/solo-balanced.ts
bd5965dc99d3b47726a1f7418d69b54151dd27eacbf377cbc98d2b7a3d0e1994  scripts/solo-balanced-capital.ts
~~~
