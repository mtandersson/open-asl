# L17 F pilot and freeze

Training only p2-seventh17-{16,15,14}, three blocks each, 6–6, 7–5, 7–5.
L16 vs L15 pilot byte-identical. Web and runner typechecked, 81 tests passed.
p2-extension17g-16 27–21 after 12 blocks. Existing policies unchanged.
Accounts for own same-roll costs on repeat responses, ordinary setup.
Balanced v1, attempt 2, E >= 1200 against each L16, L15, L14.
Binary dual17g.mjs. Hashes:

~~~
8ae9e12e8d3a34f7b70c2f00b182a550af421793a3d1e49ad2775a4cb9499a13  ../asl-climb/dual17g.mjs
10c499ed2d3cd7ea95e732676c27afeb54a154e217d9e73bc909bc66d53d2d66  apps/web/src/ai/challenger.ts
9b06a66e93d0b442d15f39439fa480c4be1c9601874d38e73bea3dd32fe3e429  apps/web/src/ai/phase2.ts
3ce2506689fd084047c2aa44bb0893ef37e5cc36d86a22323f3923b9babd79b1  apps/web/src/ai/phase2v12.ts
84c57ec6145f8bb0fc5692939cf71fdeca50bb58a09849a466dd8a38aea41eef  apps/web/src/ai/phase2v13.ts
bcdb0e437eeeafcc9727fbacb56d31f60db8c49384f3b05ca0c5413f616f0ce0  apps/web/src/ai/phase2v14b.ts
d765068af6b7b1e361686c3c5ac58978ebffca42d6e038b8fc8b28739c8d29ac  apps/web/src/ai/phase2v15.ts
2185e33c53513d58128f449c49828fca9761bafbc751c852fa5e4da261e988cc  apps/web/src/ai/phase2v16.ts
958ab93899c2187aabf0c9015103322c80ff9fc4b3b5f18e7e4babe5940626b1  apps/web/src/ai/phase2v17g.ts
f962b7386ee4e221e72f533bb5859f550867fe2a0d3aa01f8dce769177882693  apps/web/src/ai/tempo.ts
3fa3fb7eee88c896166bd995ef3c3de8c59c5c0c5af213a04630393225f33653  apps/web/src/ai/expectation.ts
e251037cbaeb347b0c1b7b66dadb5f437d9b790e27756625efbcadb5278b95d3  packages/rules/src/sk1/shotOdds.ts
fa5ff21827a4f06fe36951dd9419405bceb7031398c139c1ebc8f9ca85fa9ee7  scripts/solo-balanced.ts
bd5965dc99d3b47726a1f7418d69b54151dd27eacbf377cbc98d2b7a3d0e1994  scripts/solo-balanced-capital.ts
~~~
