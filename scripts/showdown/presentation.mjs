// A private, synthetic-only projection for the local design rehearsal.
// Production projection must separately qualify publication and data-use policy.
import {podium} from './engine.mjs';
const fail = message => {throw new Error(message);};
export const roundName=(round,total)=>round===total?'Grand final':round===total-1?'Semi-finals':round===total-2?'Quarter-finals':'Round of '+2**(total-round+1);
export function projectFixture(state, entrants, {synthetic=false, now}={}){
  if(synthetic!==true||!Number.isSafeInteger(now)||now<0)fail('Synthetic rehearsal only');
  if(![16,32,64].includes(state?.entrants?.length)||!Array.isArray(entrants))fail('Invalid bracket');
  const map=new Map();
  for(const e of entrants){
    if(typeof e?.key!=='string'||typeof e.title!=='string'||!e.title.trim()||map.has(e.key))fail('Ambiguous entrant');
    map.set(e.key,{key:e.key,title:e.title,system:String(e.system??'')});
  }
  if(state.entrants.some(k=>!map.has(k)))fail('Missing entrant metadata');
  const groups=Array.from({length:state.rounds},(_,i)=>({id:'R'+(i+1),name:roundName(i+1,state.rounds),cards:[]}));
  const third={id:'THIRD',name:'Third-place playoff',cards:[]};
  for(const m of state.matches){
    const a=m.attempts.at(-1), decided=!!m.result;
    const status=decided?'decided':a?.status==='tie'?'rematch':a?.status==='open'?(now>=a.deadline?'awaiting':'voting'):m.slots.every(Boolean)?'ready':'pending';
    const card={id:m.id,status,attempt:a?.number??0,deadline:status==='voting'||status==='awaiting'?a.deadline:null,
      slots:m.slots.map((key,i)=>({choice:i?'B':'A',title:key?map.get(key)?.title??fail('Unknown entrant'):'To be decided',
        system:key?map.get(key).system:'',winner:decided&&m.result.winner===key,
        source:m.sources[i]??null,votes:decided||status==='rematch'?a.counts?.[i?'B':'A']??null:null}))};
    (m.id==='THIRD'?third:groups[m.round-1]).cards.push(card);
  }
  const p=podium(state);
  return {size:state.entrants.length, completed:state.matches.filter(m=>m.result).length,total:state.matches.length,
    groups:[...groups,third],podium:p?Object.fromEntries(Object.entries(p).map(([role,key])=>[role,map.get(key).title])):null};
}
