# L12 second attempt: common optimization and terminal telemetry

A1 remains invalid. No policy change. Fresh draws, balanced v1 k=2:
require E >= 1200 and a strict lead against each of 11,10,9 in that
order; unchanged futility, 1536-block limit and 5000 ms clock, one CPU,
one game. No recycled jobs. The objective record is computed only after
termination: each seat's exited half-squad equivalents (hs) and single
counters (smc), and signed surpluses for the scoring side after applying
the opponent surcharge. Not used in scoring or policy decisions.

Diagnostic p2-first12-11 reproduced all 12 games, action hashes and
summary unchanged after removing only the extra terminal field. All six
S8 margin pairs agree with the engine's result. Archive beside this note.
Same bundle instructions as balanced-v1, output dual12b.mjs.

~~~
d1459605cd0bd8b035c3e7e0de8666ceff90133b33586888bd0238b687f8c593  ../asl-climb/dual12b.mjs
10c499ed2d3cd7ea95e732676c27afeb54a154e217d9e73bc909bc66d53d2d66  apps/web/src/ai/challenger.ts
9b06a66e93d0b442d15f39439fa480c4be1c9601874d38e73bea3dd32fe3e429  apps/web/src/ai/phase2.ts
3ce2506689fd084047c2aa44bb0893ef37e5cc36d86a22323f3923b9babd79b1  apps/web/src/ai/phase2v12.ts
f962b7386ee4e221e72f533bb5859f550867fe2a0d3aa01f8dce769177882693  apps/web/src/ai/tempo.ts
3fa3fb7eee88c896166bd995ef3c3de8c59c5c0c5af213a04630393225f33653  apps/web/src/ai/expectation.ts
e251037cbaeb347b0c1b7b66dadb5f437d9b790e27756625efbcadb5278b95d3  packages/rules/src/sk1/shotOdds.ts
2a9e3b32fb1ecc81f86a45e9a1b981872d0b4ac7bdc90fd679cbc2df92b14c28  scripts/solo-balanced.ts
bd5965dc99d3b47726a1f7418d69b54151dd27eacbf377cbc98d2b7a3d0e1994  scripts/solo-balanced-capital.ts
~~~
