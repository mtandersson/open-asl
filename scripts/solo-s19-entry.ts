import type { Action, Decision, QueryEnv } from '@asl/engine';
import { hexOfLoc, inPlay, mmc, OFFBOARD_SETUP_DECISION, personnelAt, piecesToPlace, squadEquivalents,
  stackCap, statics, terrainOf } from '@asl/rules';
import { defer, protocol as windowRuleset } from './entry-window';

export const windowProtocol = 'solo-triple-s19-window-v1';
export type EntryMode = 'fixed-t1' | 'group-window-v1';
export function entryMode(value:string|undefined):EntryMode {
  if(value===undefined||value==='fixed-t1')return 'fixed-t1';
  if(value==='group-window-v1')return value;
  throw Error('TRIPLE_S19_RULE must be fixed-t1 or group-window-v1');
}
export type EntryPick = {
  action:Action;
  reason:'forced-placement'|'has-open-mmc-entry'|'no-open-mmc-entry';
  declaredPieces:number; entryHexes:number;
};

/** Common redacted menu chooser for candidate and all references. This is a
 * short-term room check for ONE MMC, not a projected path, exhaustive
 * capacity or a claim that the full force will successfully enter. */
export function chooseS19Entry(env:QueryEnv, d:Decision, menu:readonly Action[]):EntryPick|undefined {
  if(env.state.rulesetId!==windowRuleset || d.kind!==OFFBOARD_SETUP_DECISION)return;
  if(env.state.phase!=='RPh'||env.state.attacker!==d.owner||
      env.state.decisions.at(-1)?.id!==d.id||menu.length>64||
      menu.some(a=>a.decisionId!==d.id||a.side!==d.owner||a.type!==defer&&a.type!=='setup.offboard'))
    throw Error('Unexpected public entry menu');
  const placements=menu.filter(a=>a.type==='setup.offboard');
  const waits=menu.filter(a=>a.type===defer);
  const due=piecesToPlace(env,d);
  if(!due.length||due.length>24||!placements.length||waits.length>1)
    throw Error('Incomplete or ambiguous public entry menu');
  // Deterministic tie rule: choose the first engine placement offer with an
  // immediately open MMC entry. No extra random draw, model or private state.
  if(!waits.length)return {action:placements[0]!,reason:'forced-placement',declaredPieces:due.length,entryHexes:0};
  const {map}=statics(env);
  for(const a of placements){
    if(!a.placements||typeof a.placements!=='object')throw Error('Missing placement data');
    const chosen=a.placements as Record<string,string>;
    const open=new Set<string>();
    for(const p of due){
      if(!mmc(env,p))continue;
      const virtual=chosen[p.id];
      if(!virtual||!map.offboardHex(virtual))continue;
      const explicit=typeof p.tags.entryHexes==='string' ? p.tags.entryHexes.split(','):null;
      for(const to of map.offboardNeighbors(virtual).onboard){
        if(!inPlay(env,to)||explicit&&!explicit.includes(hexOfLoc(to))||
          !Number.isFinite(terrainOf(env,to).mf)||
          personnelAt(env,to).some(q=>q.side!==d.owner))continue;
        const cap=stackCap(env,to,d.owner);
        if(!cap||squadEquivalents(env,[...personnelAt(env,to,d.owner),p])<=cap.se)open.add(to);
      }
    }
    if(open.size)return {action:a,reason:'has-open-mmc-entry',declaredPieces:due.length,entryHexes:open.size};
  }
  return {action:waits[0]!,reason:'no-open-mmc-entry',declaredPieces:due.length,entryHexes:0};
}
