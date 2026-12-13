/** A release contains only confirmed S7 proxy generations. Never map experiments to a promotion. */
export const accepted: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const selected = accepted.length ? -accepted.length : 0;
export const policyName = (id: number) =>
  id < 0 ? 'S7 generation ' + -id : id ? 'Experiment ' + id : 'Random (0)';
