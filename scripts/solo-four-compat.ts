/** Seedless scope and native-menu compatibility for the prospective four-map
 * series. No game creation, submits, clocks, schedule seeds or data files. */
import {Engine,type GameState} from '@asl/engine';
import {SK_S7,SK_S8,SK_S19,SK_S29,hiddenPossible,rulesetFor,staticsFor,hexesOf,hexrowIndex} from '@asl/content';
import {achieved,type VictoryCondition} from '@asl/rules';
import {windowEngine} from './entry-window';

export const l20Source='c8a29a2cbfdbab81e8614a532e09be9b7d470188';
export const fourScenarios=Object.freeze({s7:SK_S7,s8:SK_S8,s19:SK_S19,s29:SK_S29});
export type FourMap=keyof typeof fourScenarios;
export const fourMaps=['s7','s8','s19','s29'] as const;
export const seats=['am','ge'] as const;
export type FrozenSeat=(typeof seats)[number];
export const fourMapSeats=()=>fourMaps.flatMap(map=>seats.map(seat=>({map,seat})));
export function fourMapEngine(map:FourMap){
  const scenario=fourScenarios[map];
  if(!scenario||hiddenPossible(scenario)||scenario.boards.length!==1||
    scenario.sides.length!==2||!seats.every(s=>scenario.sides.some(n=>n.side===s)))
    throw Error('unsupported open four-map scenario');
  const engine=map==='s19'?windowEngine():new Engine(rulesetFor(scenario),staticsFor(scenario,{los:'pixel'}));
  const {board,columns}=scenario.boards[0]!;
  const allHexes=hexesOf(board).filter(({col})=>!columns||
    col>=hexrowIndex(columns[0])&&col<=hexrowIndex(columns[1])).map(({id})=>id);
  return {engine,scenario,board,allHexes,localEntry:map==='s19'};
}
export type FourContext=ReturnType<typeof fourMapEngine>;

/** Report native goals, not a planner's projected focus. */
type NativeCondition={kind:VictoryCondition['kind'];side:string;satisfied:boolean;components?:NativeCondition[]};
export function fourMapNativeFacts(context:FourContext,state:GameState){
  const {engine,scenario}=context;
  if(state.rulesetId!==engine.ruleset.id||state.scenarioId!==scenario.id)throw Error('wrong native witness');
  const env=engine.env(state);
  const read=(g:VictoryCondition):NativeCondition=>({
    kind:g.kind,side:g.side,satisfied:achieved(env,g),
    ...(g.kind==='all'||g.kind==='any'?{components:g.of.map(read)}:{})
  });
  return {result:state.result,conditions:scenario.victory.map(read)};
}
