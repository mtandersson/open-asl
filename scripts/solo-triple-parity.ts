import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { protocol, type Job, type Seat } from './solo-triple-plan';

export const digest = (label: string) => createHash('sha256').update(label).digest('hex');
const sources = [
  ['docs/solo-eval/routes606/routes606-parity.jsonl.gz',
    '50d1bbf7f93e5cbb79274db6d2a2ce22cfdbe0314f3608ce053b465a96aa09e0'],
  ['docs/solo-eval/dual-16-14-k1.0001.jsonl.gz',
    '62bcca2d96c423708ed209978bfb02f50757bd79cfb145551b688d05352c9dbf'],
] as const;
type Row = { job: Job; as: Seat; status: string; hash?: string; steps: number;
  winner?: string | null; objective?: unknown; amControl?: number };

export function fixtures() {
  return sources.flatMap(([file, sha]) => {
    const text = gunzipSync(readFileSync(file)).toString('utf8');
    if (digest(text) !== sha) throw Error('Parity source changed: ' + file);
    const rows = text.trim().split('\n').map(line => JSON.parse(line) as Row).filter(row => row.job);
    if (rows.length < 12) throw Error('Missing archived jobs');
    return rows.slice(0, 12);
  });
}
function snapshot(r: Row) {
  return { job: r.job, as: r.as, status: r.status, hash: r.hash, steps: r.steps,
    winner: r.winner, objective: r.objective, amControl: r.amControl };
}
export function checkRow(r: Row, expected: Row) {
  if (!r || r.status !== 'finished' || !isDeepStrictEqual(snapshot(r), snapshot(expected)))
    throw Error('Replay mismatch at ' + expected.job.seed + ':' + expected.as);
}
export function checkParity(log: string, bundle: string, archived: Row[], expectedProtocol = protocol) {
  const lines = log.trim().split('\n').map(line => JSON.parse(line));
  const header = lines.shift(), result = lines.pop()?.summary;
  if (header?.protocol !== expectedProtocol || header.mode !== 'parity' || header.bundle !== bundle ||
      archived.length !== 24 || lines.length !== archived.length ||
      result?.mode !== 'parity' || result.matched !== archived.length || !result.verified)
    throw Error('Missing verified parity report for this bundle');
  archived.forEach((row, i) => checkRow(lines[i], row));
  return digest(log);
}
