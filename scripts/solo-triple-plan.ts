/** New ladder only. Append to accepted only after independent review and
 * qualification. In particular 17--19 are NOT L20's reference players. */
export const maps = ['s7', 's8', 's19'] as const;
export type MapKey = typeof maps[number];
export const sides = ['am', 'ge'] as const;
export type Seat = typeof sides[number];
export type Job = { map: MapKey; seed: string; am: number; ge: number };
export const candidate = 20;
export const accepted = [14, 15, 16] as const;
export const references: readonly number[] = [...accepted].reverse().slice(0, 3);
export const baseline = accepted[accepted.length - 1]!;
export const cap = 1536;
export const protocol = 'solo-triple-v1';
export const budget = { steps: 6000, msPerPick: 5000, msPerMatch: 6000 * 5000 + 300000, rngPerPick: 4096 };

export function parse(argv: string[], replay?: string) {
  const [mode, version, ref, count, name] = argv;
  if (mode === 'parity' && argv.length === 1 && replay === undefined)
    return { mode } as const;
  const incumbent = Number(ref), n = Number(count);
  if ((mode !== 'gate' && mode !== 'train' && mode !== 'paired') ||
      version !== String(candidate) || !references.includes(incumbent) ||
      ref !== String(incumbent) || !Number.isSafeInteger(n) || n < 1 || count !== String(n) ||
      (mode === 'gate' ? argv.length !== 4 : n > cap || argv.length > 5) ||
      (name !== undefined && !/^[a-zA-Z0-9._-]{1,96}$/.test(name)) ||
      (replay !== undefined && (mode !== 'gate' || !/^[a-f0-9]{32}$/.test(replay)))) {
    throw Error('parity | train/paired 20 <16|15|14> <blocks> [label] | gate 20 <16|15|14> <attempt>');
  }
  const attempt = mode === 'gate' ? n : 0;
  return { mode, attempt, incumbent, limit: attempt ? cap : n, salt: replay ?? name,
    replayOnly: replay !== undefined } as const;
}
export function prefix(mode: 'gate' | 'train' | 'paired', incumbent: number, attempt: number, salt: string) {
  return [protocol, mode, candidate, incumbent, attempt, salt, ''].join('/');
}

/** Exactly one assignment of both seats on every board. A paired screen
 * repeats each job with only the candidate replaced by the frozen baseline. */
export function schedule(label: string, block: number, incumbent: number) {
  if (!references.includes(incumbent) || !Number.isInteger(block) || block < 1 || block > cap)
    throw Error('Invalid triple schedule');
  return maps.flatMap(map => sides.map(as => {
    const job: Job = { map, seed: label + block + '/' + map,
      am: as === 'am' ? candidate : incumbent,
      ge: as === 'ge' ? candidate : incumbent };
    return { as, job, control: { ...job, [as]: baseline } };
  }));
}

/** Exact mixture; arm j multiplies by (1 + j/4 * net/6) per full block.
 * No comparison, cap or stop relies on a floating-point estimate. */
export function contrast(attempt: number, replayOnly = false) {
  if (!Number.isSafeInteger(attempt) || attempt < 0) throw Error('Invalid attempt');
  const arms = [1n, 1n, 1n, 1n], k = BigInt(attempt);
  let denominator = 4n, blocks = 0, positive = 0, negative = 0, net = 0, stopped = false;
  return (results: readonly number[]) => {
    if (stopped || results.length !== 6 || [...results].some(x => ![-1, 0, 1].includes(x)))
      throw Error('Expected one complete block in an active contrast');
    blocks++;
    const score = results.reduce((sum, n) => sum + n, 0);
    net += score;
    if (score > 0) positive++;
    if (score < 0) negative++;
    for (let i = 0; i < 4; i++) arms[i] = arms[i]! * BigInt(24 + (i + 1) * score);
    denominator *= 24n;
    const sum = arms.reduce((a, b) => a + b);
    const crossed = k > 0n && net > 0 && sum >= denominator * 200n * k * (k + 1n);
    const futile = k > 0n && ((blocks === 48 && !positive) || (blocks === 96 && net <= 0));
    stopped = blocks === cap || crossed || futile;
    // Reporting only.
    const normalize = (n: bigint) => {
      const shift = Math.max(0, n.toString(2).length - 53);
      return { head: Number(n >> BigInt(shift)), shift };
    };
    const x = normalize(sum), y = normalize(denominator);
    const evidence = Math.min(Number.MAX_VALUE, (x.head / y.head) * 2 ** (x.shift - y.shift));
    return { blocks, net, positive, negative, evidence, crossed, futile, stopped,
      passes: crossed && !replayOnly };
  };
}
