# L15 pilot and freeze

Training only, p2-first15-{14,13,12}, three blocks each, 4–8, 6–6, 10–2,
then p2-extension15-14, twelve blocks at 29–19 (total vs L14 33–27).
Prior L14 vs L13 pilot exactly replicated. Web and runner typechecked,
41 focused tests passed. Accounts for own mixed-cell impact and mobility
opportunity cost, retaining prior setup. Balanced v1, attempt 1, E >= 400
against each of L14, L13, L12. Binary dual15a.mjs. Hashes:

~~~
c86dfe4d57c2d64a71639639f4c629fedea7a6437c1b926355069a34204858d4  ../asl-climb/dual15a.mjs
10c499ed2d3cd7ea95e732676c27afeb54a154e217d9e73bc909bc66d53d2d66  apps/web/src/ai/challenger.ts
9b06a66e93d0b442d15f39439fa480c4be1c9601874d38e73bea3dd32fe3e429  apps/web/src/ai/phase2.ts
3ce2506689fd084047c2aa44bb0893ef37e5cc36d86a22323f3923b9babd79b1  apps/web/src/ai/phase2v12.ts
84c57ec6145f8bb0fc5692939cf71fdeca50bb58a09849a466dd8a38aea41eef  apps/web/src/ai/phase2v13.ts
bcdb0e437eeeafcc9727fbacb56d31f60db8c49384f3b05ca0c5413f616f0ce0  apps/web/src/ai/phase2v14b.ts
d765068af6b7b1e361686c3c5ac58978ebffca42d6e038b8fc8b28739c8d29ac  apps/web/src/ai/phase2v15.ts
f962b7386ee4e221e72f533bb5859f550867fe2a0d3aa01f8dce769177882693  apps/web/src/ai/tempo.ts
3fa3fb7eee88c896166bd995ef3c3de8c59c5c0c5af213a04630393225f33653  apps/web/src/ai/expectation.ts
e251037cbaeb347b0c1b7b66dadb5f437d9b790e27756625efbcadb5278b95d3  packages/rules/src/sk1/shotOdds.ts
afbeecf771de263ff2201bcd1377d3a6c43cc60d9fa6d934ac34117a79f3c870  scripts/solo-balanced.ts
bd5965dc99d3b47726a1f7418d69b54151dd27eacbf377cbc98d2b7a3d0e1994  scripts/solo-balanced-capital.ts
~~~
