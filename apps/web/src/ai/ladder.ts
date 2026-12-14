/** S7 menu: generations 1–9 qualified. 10 is a selected baseline, not a gate pass. */
export const accepted: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const balanced = [11, 12, 13, 14, 15, 16] as const;
export const selected: number = -balanced[balanced.length - 1]!;
export const policyName = (id: number) =>
  id < -10
    ? 'Balanced L' + -id
    : id < 0
      ? 'S7 generation ' + -id
      : id
        ? 'Experiment ' + id
        : 'Random (0)';
