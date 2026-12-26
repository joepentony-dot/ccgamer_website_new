// In-memory, explicitly synthetic history. No importing real/API-derived records,
// persistence, accounts, rewards, or publication permission.
import {podium} from './engine.mjs';
import {archiveProjection,createRehearsal,fixtureCommand,operatorProjection} from './operator-fixture.mjs';
const fail=message=>{throw new Error(message);};
const roles=['champion','runnerUp','third','fourth'];
export function recordCompletedFixture(history,session){
  if(session?.synthetic!==true||!['genre','championship'].includes(session.kind)||!Array.isArray(history))fail('Synthetic history only');
  const snapshot=archiveProjection(session);
  if(!snapshot)fail('Tournament not complete');
  const p=podium(session.state),byKey=new Map(session.entries.map(e=>[e.key,e]));
  const places=Object.fromEntries(roles.map(role=>{
    const e=byKey.get(p[role]);if(!e||!/^demo:[0-9]+$/.test(e.key)||e.system!=='DEMO GAME')fail('Non-fixture entrant');
    return [role,{key:e.key,title:e.title,system:e.system}];
  }));
  if(new Set(roles.map(role=>places[role].key)).size!==4)fail('Invalid podium');
  const record={synthetic:true,id:snapshot.id,genre:snapshot.genre,kind:session.kind,size:snapshot.size,places};
  const prior=history.find(r=>r.id===record.id);
  if(prior){
    if(JSON.stringify(prior)!==JSON.stringify(record))fail('Conflicting tournament identity');
    return history;
  }
  const names=new Map(history.flatMap(r=>roles.map(role=>[r.places[role].key,r.places[role].title])));
  for(const e of Object.values(places))if(names.has(e.key)&&names.get(e.key)!==e.title)fail('Conflicting entrant identity');
  return [...history,record];
}
export function hallOfFame(history){
  const winners=new Map(),ids=new Set();
  for(const r of history){
    if(r.synthetic!==true||ids.has(r.id)||!['genre','championship'].includes(r.kind))fail('Invalid fixture history');
    ids.add(r.id);
    const e=r.places.champion;
    if(!/^demo:[0-9]+$/.test(e.key)||e.system!=='DEMO GAME')fail('Invalid fixture champion');
    const row=winners.get(e.key)??{...e,genreTitles:0,championshipTitles:0,qualifyingIds:[]};
    if(row.title!==e.title)fail('Conflicting entrant identity');
    if(r.kind==='genre'){row.genreTitles++;row.qualifyingIds.push(r.id);}else row.championshipTitles++;
    winners.set(e.key,row);
  }
  return [...winners.values()].sort((a,b)=>b.genreTitles-a.genreTitles||b.championshipTitles-a.championshipTitles||a.key.localeCompare(b.key,'en',{numeric:true}));
}
// Caller explicitly orders seeds, never silently fills with runners-up or duplicate champions.
export function createChampionRehearsal(history,{id,keys,hours=48}){
  if(!id||history.some(r=>r.id===id)||!Array.isArray(keys)||![16,32,64].includes(keys.length)||new Set(keys).size!==keys.length)fail('Invalid championship seeds');
  const eligible=new Map(hallOfFame(history).filter(r=>r.genreTitles>0).map(r=>[r.key,r]));
  const entrants=keys.map(key=>{
    const e=eligible.get(key);if(!e)fail('Champion has not qualified');
    return {key:e.key,title:e.title,system:e.system};
  });
  return createRehearsal(keys.length,hours,{id,genre:'Champion of Champions',kind:'championship',entrants});
}
// Original fixture generator: each qualifying result is produced by the existing
// vote/settlement engine. NOT claimed as actual tournament history.
export function qualifyDemoChampions(history,size=16){
  if(![16,32,64].includes(size))fail('Invalid demo field');
  let result=history;
  for(let i=0;i<size;i++){
    const id='synthetic-qualifier-'+size+'-'+i;
    if(result.some(r=>r.id===id))continue;
    let session=createRehearsal(size,48,{id});
    const target='demo:'+i;
    for(let match;(match=operatorProjection(session).next);){
      const m=session.state.matches.find(m=>m.id===match);
      session=fixtureCommand(session,{id:match,type:'open'});
      session=fixtureCommand(session,{id:match,type:'deadline'});
      session=fixtureCommand(session,{id:match,type:'settle',outcome:m.slots[1]===target?'B':'A'});
    }
    result=recordCompletedFixture(result,session);
  }
  return result;
}
