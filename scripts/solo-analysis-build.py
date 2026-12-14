"""Generate a diagnostic-only entry point on stdout. Never edit a runner."""
from pathlib import Path
import hashlib,sys
if sys.argv[1:] not in (['balanced'], ['triple']):
    sys.exit('usage: python solo-analysis-build.py balanced|triple')
name = 'solo-' + sys.argv[1] + '.ts'
src = Path(__file__).with_name(name).read_text()
start = "if (process.argv[2] === 'worker')"
capture = r"history.update(JSON.stringify(chosen) + '\n');"
if src.count(start)!=1 or src.count(capture)!=1:
    sys.exit('Runner changed; review capture point before use')
print("import { analyzeReplay } from './solo-analysis';")
print("import { readFileSync as input } from 'node:fs';")
print("const captured: string[] = [];")
print("const sourceId = '"+name+":"+hashlib.sha256(src.encode()).hexdigest()+"';")
print(src.split(start)[0].replace(capture, r"const encoded = JSON.stringify(chosen) + '\n'; history.update(encoded); captured.push(encoded);"))
print("""
const rows = input(0,'utf8').trim().split(/\\r?\\n/).map(s=>JSON.parse(s));
if (!rows.length) throw Error('Expected finished game rows on stdin');
for(const row of rows) {
  const j=row.job;
  if (!j || !['s7','s8','s19'].includes(j.map) || (sourceId.startsWith('solo-balanced')&&j.map==='s19') ||
    typeof j.seed!=='string' || !Number.isSafeInteger(j.am)||!Number.isSafeInteger(j.ge)||
    j.routeSide || row.status!=='finished' || !Number.isSafeInteger(row.steps) || row.steps<=0 ||
    !/^[a-f0-9]{64}$/.test(row.hash)) throw Error('Expected ordinary finished game row');
  captured.length=0;
  const result=play(j);
  const proof=sourceId+';diagnostic-bundle:'+createHash('sha256').update(input(fileURLToPath(import.meta.url))).digest('hex');
  const output=analyzeReplay(row,result,captured,proof);
  for(const record of output) console.log(JSON.stringify(record));
}
""")
