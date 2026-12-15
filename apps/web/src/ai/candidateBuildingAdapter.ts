/** Candidate-only compatibility for conjunctions of native building goals.
 * Never call from a frozen reference. The scorer sees a projected waypoint
 * component; Engine's scenario/achieved/submit and every native condition
 * remain untouched. No scenario, map or opponent identifiers are used. */
import type { Action,QueryEnv } from '@asl/engine';
import { controlState, mmc, smc, statics, terrainOf, type VictoryCondition } from '@asl/rules';
import {adaptBuildingObjective,type BuildingObjective} from './buildingAdapter';

type View=Parameters<typeof adaptBuildingObjective>[1];
type Goal=Extract<VictoryCondition,{kind:'controlBuildings'}>;
type Site=BuildingObjective['sites'][number];
export type BuildingClause=Readonly<{sites:Site[];quota:number;held:number;satisfied:boolean}>;
export type CandidateBuildingObjective=BuildingObjective&Readonly<{
  conjunction:Readonly<{components:readonly BuildingClause[]; focus:number;satisfied:boolean}>;
}>;

export function candidateBuildingObjective(env:QueryEnv,actor?:string):CandidateBuildingObjective|undefined {
  const {scenario,map}=statics(env),[root]=scenario.victory;
  if(scenario.victory.length!==1||root?.kind!=='all'||root.immediate||root.atEndOfPhase||
     root.of.length<2||!root.of.every(g=>g.kind==='controlBuildings'&&g.side===root.side))return undefined;
  const clauses=root.of as Goal[],ids=clauses.flatMap(g=>g.buildings);
  if(new Set(ids).size!==ids.length||clauses.some(g=>g.immediate||g.moreThanEnemy||(g.perEnemyExit??0)!==0||
     !Number.isSafeInteger(g.atLeast)||g.atLeast<1||g.atLeast>g.buildings.length))
    throw Error('Unsupported candidate building conjunction');

  const floors=new Map(ids.map(id=>[id,[] as string[]]));
  for(const h of map.hexes())if(h.buildingId)floors.get(h.buildingId)?.push(h.id);
  const controlled=controlState(env).buildings, occupied=new Set<string>();
  for(const p of Object.values(env.state.pieces))if(p.loc.kind==='hex'&&p.side!==(actor??root.side)&&(mmc(env,p)||smc(env,p)))
    occupied.add(p.loc.hex);
  const site=(id:string):Site=>{
    const hexes=floors.get(id)!;
    if(!hexes.length)throw Error('Missing native scoring footprint');
    hexes.sort();
    return {id,hexes,owner:controlled[id],blocked:hexes.some(h=>occupied.has(h)||!!env.state.hexMarkers[h]?.cc)};
  };
  const components:BuildingClause[]=clauses.map(g=>{
    const sites=g.buildings.map(site),held=sites.filter(s=>s.owner===root.side).length;
    return {sites,held,quota:g.atLeast,satisfied:held>=g.atLeast};
  });
  // Unmet clauses first. Among them prefer the least interchangeable
  // targets. If every threshold holds prefer the smallest owned surplus.
  // This is a deterministic ranking choice, never win adjudication.
  const sorted=components.map((c,index)=>({c,index})).sort((a,b)=>{
    const x=a.c,y=b.c;
    return Number(x.satisfied)-Number(y.satisfied)||
      (x.satisfied&&y.satisfied?(x.held-x.quota)-(y.held-y.quota):0)||
      (x.sites.length-x.quota)-(y.sites.length-y.quota)||a.index-b.index;
  });
  const {c,index:focus}=sorted[0]!;
  return {sites:c.sites,side:root.side,quota:c.quota,exitedMmc:0,perEnemyExit:0,
    original:structuredClone(scenario.victory),conjunction:{components,focus,satisfied:components.every(g=>g.satisfied)}};
}
export function adaptCandidateBuildingObjective(env:QueryEnv,context:View,options:readonly Action[]){
  const buildings=candidateBuildingObjective(env,context.side);
  if(!buildings)return adaptBuildingObjective(env,context,options);
  const {map}=statics(env);
  const offered=new Set(options.flatMap(a=>(a.type==='advance'||a.type==='move.step')&&typeof a.to==='string'?[a.to]:[]));
  const control={...context.control},blocked=new Set<string>(),terrain:Record<string,string>={},impassable=new Set<string>();
  for(const h of context.allHexes){
    const t=terrainOf(env,h);terrain[h]=t.id;
    if(!Number.isFinite(t.mf))impassable.add(h);
  }
  const goals=buildings.sites.map(s=>{
    const h=s.hexes.find(x=>offered.has(x))??s.hexes[0]!;
    if(s.blocked)blocked.add(h);
    if(s.owner)control[h]=s.owner;else delete control[h];
    return h;
  });
  // Preserve the inherited building lens's preference for already offered
  // native entries. No extra entry, exit, waypoint, draw or action is made.
  const incoming=(id:string)=>{
    const p=env.state.pieces[id];
    return p&&p.side===context.side&&p.loc.kind==='offboard'&&p.loc.edge!=='exited';
  };
  const entries=options.filter(a=>{
    if(a.type==='move.start')return Array.isArray(a.units)&&a.units.some(incoming);
    if(typeof a.to!=='string'||!map.hex(a.to))return false;
    return a.type==='move.step'?context.moving.some(incoming):
      a.type==='advance'&&Array.isArray(a.units)&&a.units.some(incoming);
  });
  const victory:View['victory']=[{kind:'controlHexes',side:buildings.side,hexes:goals,atLeast:buildings.quota}];
  return {context:{...context,buildings,goals,control,boardRules:{terrain,impassable,blocked,pressure:false},victory},
    options:entries.length?entries:options};
}
