# Additional S7 all-prior family

Retain predecessor ladder separately. For L6 through L10 compare against L1
through L(n-2) in ascending order. This adds 4+5+6+7+8=30 contrasts excluding L0.
Use separate 5% familywise error allowance for these extra tests only;
not a 5% bound jointly with the ladder. For each contrast, attempt j=1,2,...
uses k=2j in the existing gate: threshold 200k(k+1), initially 1200.
Total alpha over all 30 contrasts and unbounded attempts is at most
30 x .005 x sum[1/(2j)-1/(2j+1)] = .15(1-ln 2) < .047.
Count failed, conditional or retired attempts; never recycle labels. No
promotion by proxy score, draws or inconclusive results. Report each matchup
individually; all must pass for the all-prior designation.

Use paired-1536-5s-serial-v3 on CPU0, one game at a time, fresh random labels,
identical matched seeds in reversed seats, no observed seat regression,
no invalid games, existing futility and first-crossing rules. Freeze one policy
and configuration across all comparisons for each version, including the
predecessor match. No opponent ID, mode, seed or attempt input to policy.
No changes per seat except policy decisions based on one's own position and
public game state. Any policy change requires a new bracket for that version.

L6: a21ba3598798ed8b3dc833ae6d93a8bf5c9843f4 has unchanged simulation code
from 923a45a. Use the exact same original compiled bundle from L6 vs L5,
SHA256 001a32b9c4ce52d513aec7480adcff2e8bcd1c66b33983b9220057d1dbecd637.
Verified runner passes only own version, public menu and context plus policy
random source. Challenger has no opponent-version input.

Reconstructed before second run. The cloud restored a stale snapshot,
losing original preregistration 3ea7d76 and k2 logs. Surviving terminal
summaries: 28–4 vs L1, 24–0 vs L2, 29–5 vs L3. No recoverable labels
or full logs; L4 interrupted. All four k2 tests charged and excluded.
The complete bracket restarts on fresh labels with k4 (threshold 4000).

### L6 vs L1 (k4)
35–7 in 21 swapped pairs: +14, −0, 7 split.
First crossing E=4806.3111 (threshold 4000), 19,322 decisions.
Fresh namespace: `solo-strict-v2/gate/776685831020ad361191d6f8e293a8a0/`.
Raw scores and policy timing: `all-6-1-k4.jsonl.gz` and `all-6-1-k4.time.jsonl.gz`.
After gzip decompression, score log SHA256:
`7b544cdc195cfeea8b258f191056ed6ff91750fa5f6e8988ede539dba4c3fb62`.

### L6 vs L2 (k4)
34–6 in 20 swapped pairs: +14, −0, 6 split.
First crossing E=4806.3111 (threshold 4000), 19,670 decisions.
Fresh namespace: `solo-strict-v2/gate/922546ed21967a40e8dacff876b278c8/`.
Raw scores and policy timing: `all-6-2-k4.jsonl.gz` and `all-6-2-k4.time.jsonl.gz`.
After gzip decompression, score log SHA256:
`9101422968f6d8b0034788054489a02150172342707a3e06aec3cac21ef79d44`.

### L6 vs L3 (k4)
38–10 in 24 swapped pairs: +14, −0, 10 split.
First crossing E=4806.3111 (threshold 4000), 23,253 decisions.
Fresh namespace: `solo-strict-v2/gate/98aec4b91b7aa7294aa6341d2ad1e0e1/`.
Raw scores and policy timing: `all-6-3-k4.jsonl.gz` and `all-6-3-k4.time.jsonl.gz`.
After gzip decompression, score log SHA256:
`a3d0d51211480773f2e285715be6fdcfefaf4954fa6a9e4fa4608f9fb1438a34`.

### L6 vs L4 (k4)
104–60 in 82 swapped pairs: +25, −3, 54 split.
First crossing E=5469.7828 (threshold 4000), 81,350 decisions.
Fresh namespace: `solo-strict-v2/gate/d5a9abb143bc481541901683d12abdd4/`.
Raw scores and policy timing: `all-6-4-k4.jsonl.gz` and `all-6-4-k4.time.jsonl.gz`.
After gzip decompression, score log SHA256:
`6a6ae3ef20a255f448669ba6ce9cd2cb7bcc6de98923ab2e89abad0fed3edc4e`.
