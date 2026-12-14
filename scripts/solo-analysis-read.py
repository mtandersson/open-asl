"""Consume complete solo-analysis v1 game streams; do not infer causation."""
from collections import Counter, defaultdict
import argparse, json, sys

def summarize(rows,version):
    tally = defaultdict(Counter)
    pairs = defaultdict(dict)
    clues, seen = [], set()
    game = None
    source = None
    for r in rows:
        if r['v']!=1: raise ValueError('unsupported schema')
        if r['kind']=='start':
            if game or r['id'] in seen: raise ValueError('interleaved or duplicate replay')
            if not isinstance(r.get('source'),str) or not r['source'].strip():
                raise ValueError('missing replay source')
            if source is not None and r['source']!=source:
                raise ValueError('mixed runner or diagnostic bundle revisions')
            source=r['source']
            seen.add(r['id'])
            game,job,old,last = r,r['job'],r['objective'],0
            seats=[s for s in ('am','ge') if job[s]==version]
            if len(seats)!=1: raise ValueError('supply exactly one focal version per match')
            side=seats[0]
            ref=job['ge' if side=='am' else 'am']
            key=(job['map'],ref,side)
            locator=dict(id=r['id'],seed=job['seed'],map=job['map'],seat=side,vs=ref)
            best={}
            continue
        if not game or game['id']!=r['id']: raise ValueError('orphan record')
        if r['kind']=='phase':
            if r['from']!=last+1 or sum(r['actions'].values())!=r['to']-last:
                raise ValueError('missing or duplicated actions')
            last=r['to']
            now=r['objective']
            delta={k:now[k]-old[k] for k in ('held','quota','gap','clearGap','leaderGap','cvp','exitedMmc')
                   if k in now and old[k]!=now[k]}
            reason='objective-flip' if now['met']!=old['met'] else ('progress' if delta else 'status')
            weight=(int(reason=='objective-flip'),sum(abs(x) for x in delta.values()),sum(r['changes'].values()))
            if weight>(0,0,0) and (reason not in best or weight>=best[reason][0]):
                best[reason]=(weight,dict(**locator,reason=reason,turn=r['turn'],actor=r['actor'],
                    phase=r['phase'],steps=[r['from'],last],delta=delta,changes=r['changes'],
                    actions=r['actions'],before=old,after=now))
            tally[key].update(r['changes'])
            old=now
        elif r['kind']=='end':
            if last!=r['steps'] or old!=r['objective']: raise ValueError('incomplete replay')
            outcome='draw' if not r['winner'] else 'win' if r['winner']==side else 'loss'
            tally[key][outcome]+=1
            tally[key]['terminal:'+old['route']]+=1
            bucket=pairs[(job['map'],ref,job['seed'])]
            if side in bucket: raise ValueError('duplicate seat on same seed')
            bucket[side]=dict(outcome=outcome,id=r['id'],route=old['route'])
            clues.extend(dict(**item,outcome=outcome) for _,item in best.values())
            game=None
        else: raise ValueError('unknown row')
    if game or not seen: raise ValueError('empty or truncated stream')
    paired=defaultdict(Counter)
    comparisons=[]
    for (m,ref,seed),seats in pairs.items():
        result='unpaired' if len(seats)!=2 else seats['am']['outcome']+'/'+seats['ge']['outcome']
        paired[(m,ref)][result]+=1
        comparisons.append(dict(map=m,vs=ref,seed=seed,amThenGe=result,seats=seats))
    return dict(v=1,source=source,version=version,games=len(seen),note='Descriptive clues only; not causal or promotion evidence.',
        bySeat=[dict(map=m,vs=ref,seat=s,counts=dict(t)) for (m,ref,s),t in sorted(tally.items())],
        pairs=[dict(map=m,vs=ref,amThenGe=dict(t)) for (m,ref),t in sorted(paired.items())],
        comparisons=comparisons,clues=clues)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('version',type=int)
    p.add_argument('--text',action='store_true')
    args=p.parse_args()
    out=summarize((json.loads(s) for s in sys.stdin if s.strip()),args.version)
    if not args.text: print(json.dumps(out,separators=(',',':')))
    else:
        print(out['note'])
        print('Source:',out['source'])
        for r in out['bySeat']:
            c=r['counts']
            print(r['map'],'vs',r['vs'],r['seat'],*[c.get(k,0) for k in ('win','loss','draw')],'W/L/D')
        for r in out['pairs']: print(r['map'],'vs',r['vs'],'AM/GE pairs',r['amThenGe'])
        for r in sorted(out['clues'],key=lambda x:(x['reason']!='objective-flip',x['outcome']!='loss'))[:8]:
            print(r['seed'],r['seat'],r['outcome'],'T',r['turn'],r['actor'],r['phase'],r['steps'],r['reason'],r['delta'],r['changes'])
