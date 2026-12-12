# Strict challenger protocol (supersedes exploratory picks)

S7 is an engineering proxy, **not S1**. Initial incumbent: uniform v0. Only
ordinary full games from the default position under pixel LOS are eligible.
An attempt requires the entire challenger and incumbent to be frozen beforehand;
the same selector, observation interface, fresh engine state and limits apply
to both. The board's permanent terrain lookup cache can be shared. Policies
must be trusted, stateless except for pure memoization, and must not consult
the process, wall clock, evaluation harness, real RNG or other hidden data.
Only the engine's declared winner counts. Record every attempt, including
interruptions and failures. A pass here is evidence only for S7 vs that
opponent, not general strength or a promotion on S1.

Run at workspace root (after installing workspace deps):

    node --import tsx scripts/solo-strict.ts train 1 0 8 trial-a > training.jsonl
    node --import tsx scripts/solo-strict.ts gate 1 0 1 > generation1-attempt1.jsonl

The last gate argument is the **attempt number for this generation**, 1-based,
not the generation. The independent evaluator must keep an append-only ledger:
do not reset k after a failure, even with a new policy. Only reset after a
promotion. Never pass a seed to gate. Archive code IDs and JSON lines before
acceptance, checking caller, both seat assignments, one fresh namespace,
ordered pairs, no failures or omitted trials, and the first stopping point.
A machine interruption may be replayed with exactly the original code and salt,
comparing all available action hashes and logging the interruption. Never
restart for a better outcome. Use new training labels after failed challenges.
The CLI is a runner, not an access-control mechanism or automatic ledger.

## Statistic

Each fresh paired seed yields two games, reversing roles. Define X as the
challenger's (wins minus losses)/2 in this pair. It ranges from -1 to 1.
For each fixed lambda in {0.25, 0.5, 0.75, 1}, multiply the running capital
(initially one) by 1 + lambda X. Evidence E is the average of all four
capitals. Under the null of nonpositive expected net score conditional on
past results, these nonnegative processes are supermartingales, as is their
mixture. Thus the probability of ever reaching E >= 1/alpha under the null
is at most alpha (Ville). Within-pair dependence is intentional. Fresh pairs
and an unchanged policy are essential; the usual pseudorandomness assumption
applies. With alpha = .005 / (k(k+1)), the sum over all attempts is .005 per
generation and at most .05 over ten generations, without assuming independent
attempts. Do not silently start a second family of attempts for the same claim.

Additional gates: strictly more wins than losses; observed challenger wins
in each seat at least the incumbent's wins in the same seat; no errors,
timeouts, illegal decisions or stalls. These extra conditions only narrow
acceptance; they do not prove separate seat noninferiority. Stop after the
first qualifying pair, or without promotion after 48 pairs with no positive
pair, 96 pairs without a lead, or 512 pairs. No score proxy or tie-breaker.

## Sensitivity

First attempt requires E >= 400. Ten positive sweeps without a negative
pair give only 340.09; eleven give 654.39. Neutral splits never change E.
If each pair independently has probability p of a challenger sweep and
otherwise splits (optimistic, no losses or draws), the exact power is the
probability of at least one sweep by 48 and at least eleven by 512:
1.1%, 32.3%, 91.5%, 99.4% for p=1%, 2%, 5%, 10%. Negative pairs can
drastically lower power. If one seat always wins, the match cannot promote
any candidate. More control hexes do not count as a win. Distinguish such
side saturation from engine failure by inspecting actual end conditions,
unmodified candidate vs uniform games and paired action hashes.

## Prospective amendment: paired-1536-v1

Effective for unsampled attempts beginning at generation 5 attempt 4,
never for attempts 1–3 of generation 5 or any earlier attempt. The maximum
is now 1,536 pairs. The per-attempt alpha, eligibility, fresh namespaces,
futility, budgets, and first-crossing rules are unchanged. Increasing the
cap does not increase the anytime-valid error allowance. Never extend a
completed trial by sampling more of its seeds. Use one worker per seat
within each pair, wait for both, then score in fixed am/ge order; no job
from a future pair is run before this check. Gate decisions use exact
integer comparisons: each capital numerator is multiplied by
8 + j*net for j=1..4 and the denominator by 8 on every pair. Compare the
sum to 4 * 8^pairs * 200 * k * (k+1). The finite numeric evidence field
is for display only; extreme values may saturate or underflow. Run
node --import tsx scripts/check-solo-capital.ts for the arithmetic check.

### G6 A1: manual board placement

S7's player UI (GameScreen) allows a custom setup.place; legalActions returns a
default rather than enumerating every placement. From G6, the challenger can
also submit one ordinary manual arrangement. Only the acting side's public
view, enumerated piece IDs and public setup and scoring cells are used. The
proposal must pass the unmodified engine's validate on the redacted view before
it enters the menu; no probing after rejection. It is then subject to the same
menu integrity and engine submit checks as all other moves. Search and validation
are timed inside the unchanged 250 ms budget. SK_S7 only, no hidden scenarios.
Prior policies keep their exact previous menus. No changes to rules or victory
conditions. G6 A1 was selected on training labels alt-train-85 and
extended-opening-85 (77–51, 19 positive and 6 negative pairs); use new seeds.

### Paired-1536-5s-v2 (only after G6 A2)

For new unsampled attempts only, both seats now receive up to 5,000 ms per
choice, not a delay. Keep the 6,000-step limit, 4,096 random calls per pick and
all statistical rules, attempt accounting, seed namespaces, victory requirements
and failure criteria. The external per-game watchdog allows the full 6,000 ×
5 seconds plus 300 seconds for engine overhead. Synchronous choices checked on
return, not preempted at 5s. No previous attempt is extended or rescored.
Use deterministic fixed work per policy; timing must not influence decisions.
Based on b9dbc35's runner, no extra setup proposal. Redirect stderr separately
(e.g. 2> timings.jsonl); telemetry records per game and seat report count,
nearest-rank p50/p95/p99/max elapsed milliseconds and count above 250 ms.
Timing varies by machine and load and is excluded from stdout and move hashes.
The seed label, seat and policy IDs link each timing row to its game.

### Paired-1536-5s-serial-v3

Supersedes v2 before first use: a single worker awaits am then ge for each
pair. Run only one match across all experiments at a time; on Linux pin
the runner and descendants to one allowed CPU (e.g. taskset -c 0 node ...).
All other v2 rules unchanged. G6 A2 preserves its original 250 ms budget
and labels; any resumed games after its 163-pair prefix are serial too.

### G6 A3: manual setup density (conditional on A2 rejection)
This uses the G6 A1 manual menu protocol under serial 5000ms symmetric limits.
The layout maximizes public scoring-cell density within three board steps and
penalizes placing a second token next to a selected cell. No hidden information
or repeated validation queries. No change to prior policy menus. Screening
alt-train-97 and more-dense-97: 75–53, 12 positive and 1 negative in 64 pairs;
use a fresh namespace and threshold 2400 to compare against L5.

### Paired-1536-5s-serial-v4 (G7 onward only)

Both seats receive the same 5,000 ms ceiling, never a delay. Wall time starts
immediately before currentDecision and ends after the returned menu choice
is checked for integrity. This includes redaction, legal action enumeration,
random source creation, cloning, context and expectation setup, proposal,
policy and choice validation. Only engine submission/state advancement and
history hashing are outside that choice clock. Retain the match watchdog.
As before, an over-budget synchronous decision is rejected on return.
No policy computation is permitted outside the decision budget. Telemetry
retains the earlier nested am/ge policy measurements and adds a distinct
endToEnd.am/ge breakdown in ms; only endToEnd is enforced. L6 and earlier
results are not rescored. All other stopping and pairing rules remain.

### G7 attempt 1 (S7, trial 249)

Freeze the same choice policy for every comparison. Use the existing L6 policy
and proposal, then only for AM turns 1 and 6 try the ordinary manual Double
Time option once on a chosen normal move start, just as offered by GameScreen.
No change to the original menu, no hidden state, rule or seed input. The
unchanged validator on the actor's public view must approve the proposal;
otherwise return the original choice identically. Both real-time clocks
include this validation. Earlier policies keep their original moves.

The G7 code is only enabled in the strict runner until validation. Its three
exploratory cohorts scored 19–13, 50–46 and 49–47 (total 118–106 in 112 pairs,
+12/−6, 94 split). The last 48 seeds were also used to compare a helper-token
variant; that variant was not selected. These are training only, not a basis
for promotion. Replay of the original 32 training games matched all raw game
outputs byte for byte. Test first against L6 (k1, threshold 400); on success
compare the same frozen policy to L1–5 using the extra bracket rules. Only
an all-prior pass may replace the playable L6 default.
