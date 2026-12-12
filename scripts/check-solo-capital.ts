import { strict as assert } from 'node:assert';
import { capital } from './solo-capital';

const c = capital();
for (let i = 1; i <= 1536; i++) {
  const result = c(2, 1);
  assert.equal(result.crossed, i >= 11);
  assert(Number.isFinite(result.evidence));
}
const d = capital();
for (let i = 1; i <= 1536; i++) assert.equal(d(-2, 1).crossed, false);
const gradual = capital();
const e = [1, 1, 1, 1];
for (let i = 0; i < 512; i++) {
  const net = [2, 2, 0, -2, -1, 1, 2][i % 7]!;
  for (let j = 0; j < 4; j++) e[j] = e[j]! * (1 + ((j + 1) * net) / 8);
  const old = e.reduce((a, b) => a + b) / 4;
  const r = gradual(net, 4);
  assert.equal(r.crossed, old >= 4000);
  assert(Math.abs(old - r.evidence) <= 1e-12 * old);
}
