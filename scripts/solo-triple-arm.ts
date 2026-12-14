import type { Action, Engine, QueryEnv } from '@asl/engine';
import { comparePhase3V20 } from '../apps/web/src/ai/phase3v20';
import { comparePhase3V20B, publicReserve, type ReserveRecord } from '../apps/web/src/ai/phase3v20b';
import { comparePhase3V20C, rendezvous, type RendezvousRecord } from '../apps/web/src/ai/phase3v20c';

export function parseArm(value: string | undefined) {
  if (value !== 'L20A1' && value !== 'L20B' && value !== 'L20C')
    throw Error('Choose TRIPLE_ARM=L20A1, L20B, or L20C explicitly');
  return value;
}
type Arm = ReturnType<typeof parseArm>;
export function chooseArm(arm: Arm, version: number, menu: readonly Action[], draw: () => number,
  context: Parameters<typeof comparePhase3V20B>[3], engine: Pick<Engine, 'env' | 'validate'>, env: QueryEnv):
  ReturnType<typeof comparePhase3V20> & { reserve?: ReserveRecord; rendezvous?: RendezvousRecord } {
  switch (arm) {
    case 'L20A1': return comparePhase3V20(version, menu, draw, context);
    case 'L20B': return comparePhase3V20B(version, menu, draw, context, publicReserve(env, context, menu));
    case 'L20C': return comparePhase3V20C(version, menu, draw, context,
      prior => rendezvous(engine, env, menu, context, prior));
  }
}
