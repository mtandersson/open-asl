/** Exact arithmetic: each arm has denominator 16^blocks; mean divides by another four. */
export function capital() {
  const arms = [1n, 1n, 1n, 1n];
  let denominator = 4n;
  return (net: number, attempt: number) => {
    if (
      !Number.isInteger(net) ||
      Math.abs(net) > 4 ||
      !Number.isSafeInteger(attempt) ||
      attempt < 0
    )
      throw Error('Invalid paired score or attempt');
    for (let i = 0; i < 4; i++) arms[i] = arms[i]! * BigInt(16 + (i + 1) * net);
    denominator *= 16n;
    const sum = arms.reduce((a, b) => a + b);
    const k = BigInt(attempt);
    const crossed = k > 0n && sum >= denominator * 200n * k * (k + 1n);
    // Display only; bound to the finite range. Never use rounded values for decisions.
    const normalize = (n: bigint) => {
      const shift = Math.max(0, n.toString(2).length - 53);
      return { head: Number(n >> BigInt(shift)), shift };
    };
    const x = normalize(sum),
      y = normalize(denominator);
    const evidence = Math.min(Number.MAX_VALUE, (x.head / y.head) * 2 ** (x.shift - y.shift));
    return { evidence, crossed };
  };
}
