# L17 screen only

Training only p2-first17-{16,15,14}, three blocks each, 6–6, 6–6, 7–5.
p2-extension17-16 25–23 in twelve blocks; interrupted first ten blocks
replayed byte-identically and counted once. L16 vs L15 pilot byte-identical.
Web and runner typechecked, 51 tests passed. Modest 31–29 vs L16 across
both training labels: no independent validation started. L16 stays default.
Binary dual17a.mjs. Hashes:

~~~
7ad4c3fe9a74a0156c9cf4d5d9b7b4f8fc4b4a12a26cce48453f0cf9bea04ab5  ../asl-climb/dual17a.mjs
10c499ed2d3cd7ea95e732676c27afeb54a154e217d9e73bc909bc66d53d2d66  apps/web/src/ai/challenger.ts
9b06a66e93d0b442d15f39439fa480c4be1c9601874d38e73bea3dd32fe3e429  apps/web/src/ai/phase2.ts
3ce2506689fd084047c2aa44bb0893ef37e5cc36d86a22323f3923b9babd79b1  apps/web/src/ai/phase2v12.ts
84c57ec6145f8bb0fc5692939cf71fdeca50bb58a09849a466dd8a38aea41eef  apps/web/src/ai/phase2v13.ts
bcdb0e437eeeafcc9727fbacb56d31f60db8c49384f3b05ca0c5413f616f0ce0  apps/web/src/ai/phase2v14b.ts
d765068af6b7b1e361686c3c5ac58978ebffca42d6e038b8fc8b28739c8d29ac  apps/web/src/ai/phase2v15.ts
2185e33c53513d58128f449c49828fca9761bafbc751c852fa5e4da261e988cc  apps/web/src/ai/phase2v16.ts
5a493332fe1e5b31f7035ab6caed2d50e05381edbdb1f56e5aabc9814d7b110e  apps/web/src/ai/phase2v17.ts
f962b7386ee4e221e72f533bb5859f550867fe2a0d3aa01f8dce769177882693  apps/web/src/ai/tempo.ts
3fa3fb7eee88c896166bd995ef3c3de8c59c5c0c5af213a04630393225f33653  apps/web/src/ai/expectation.ts
e251037cbaeb347b0c1b7b66dadb5f437d9b790e27756625efbcadb5278b95d3  packages/rules/src/sk1/shotOdds.ts
5419c0296a9a5675b8aec9d7cb6cc4792273c1f32f1110c360aac9759122f3ab  scripts/solo-balanced.ts
bd5965dc99d3b47726a1f7418d69b54151dd27eacbf377cbc98d2b7a3d0e1994  scripts/solo-balanced-capital.ts
~~~
