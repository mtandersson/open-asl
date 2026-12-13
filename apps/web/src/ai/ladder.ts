/** S7 menu: generations 1–9 qualified. 10 is a selected baseline, not a gate pass. */
export const accepted: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const selected = accepted.length ? -accepted.length : 0;
export const policyName = (id: number) =>
  id < 0 ? 'S7 generation ' + -id : id ? 'Experiment ' + id : 'Random (0)';
