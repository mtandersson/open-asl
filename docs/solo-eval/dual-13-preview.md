# L13 pilot and freeze

Training only, p2-first13-{12,11,10} in descending order, 3 four-game
blocks per incumbent. Results 7–5, 7–5, 8–4 respectively. The L12 vs L11
pilot replicated byte-for-byte (12 game rows, header and summary).
L13 prioritizes scarce recovery and contested options. Web and runner
typechecked, 26 focused tests passed. See balanced-v1.md for protocol.
Attempt 1, E >= 400 per comparison required vs L12, L11 and L10.
Binary name dual13a.mjs; hashes:

~~~
8d38140b6f0c6c2c4d203052d1f1b80b0c6614f986b52fda36442950bd5849ff  ../asl-climb/dual13a.mjs
10c499ed2d3cd7ea95e732676c27afeb54a154e217d9e73bc909bc66d53d2d66  apps/web/src/ai/challenger.ts
9b06a66e93d0b442d15f39439fa480c4be1c9601874d38e73bea3dd32fe3e429  apps/web/src/ai/phase2.ts
3ce2506689fd084047c2aa44bb0893ef37e5cc36d86a22323f3923b9babd79b1  apps/web/src/ai/phase2v12.ts
84c57ec6145f8bb0fc5692939cf71fdeca50bb58a09849a466dd8a38aea41eef  apps/web/src/ai/phase2v13.ts
f962b7386ee4e221e72f533bb5859f550867fe2a0d3aa01f8dce769177882693  apps/web/src/ai/tempo.ts
3fa3fb7eee88c896166bd995ef3c3de8c59c5c0c5af213a04630393225f33653  apps/web/src/ai/expectation.ts
e251037cbaeb347b0c1b7b66dadb5f437d9b790e27756625efbcadb5278b95d3  packages/rules/src/sk1/shotOdds.ts
aed86ce99a696fecbab72f77fa83e254d20b2ae986d1dc5989c487d15987e69f  scripts/solo-balanced.ts
bd5965dc99d3b47726a1f7418d69b54151dd27eacbf377cbc98d2b7a3d0e1994  scripts/solo-balanced-capital.ts
~~~
