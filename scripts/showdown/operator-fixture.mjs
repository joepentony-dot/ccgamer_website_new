// Local rehearsal only. Never accepts live votes or authorises a publication.
import {createTournament,openMatch,settleMatch} from './engine.mjs';
import {projectFixture} from './presentation.mjs';
const H=3600000;
const fail=message=>{throw new Error(message);};
const adjectives=['Neon','Solar','Pixel','Cosmic','Turbo','Crystal','Meteor','Lunar'];
const nouns=['Courier','Racers','Rangers','Voyage','Raiders','Circuit','Quest','Pilot'];
export function createRehearsal(size,hours=48,{id='design-rehearsal',genre='arcade',entrants,kind='genre'}={}){
  if(![16,32,64].includes(size)||!['genre','championship'].includes(kind))fail('Invalid rehearsal configuration');
  const entries=entrants?structuredClone(entrants):Array.from({length:size},(_,i)=>({key:'demo:'+i,title:adjectives[Math.floor(i/8)]+' '+nouns[i%8],system:'DEMO GAME'}));
  if(entries.length!==size||entries.some(e=>!/^demo:[0-9]+$/.test(e.key)||typeof e.title!=='string'||!e.title.trim()||e.system!=='DEMO GAME'))fail('Synthetic entrants only');
  return {synthetic:true,kind,state:createTournament({id,genre,entrants:entries.map(e=>e.key),hours}),entries,clock:0,serial:0};
}
function match(session,id){return session.state.matches.find(m=>m.id===id)||fail('Unknown fixture match');}
export function fixtureCommand(session,{type,id,outcome}){
  const m=match(session,id),a=m.attempts.at(-1),now=session.clock;
  if(type==='open'){
    const serial=session.serial+1;
    return {...session,serial,state:openMatch(session.state,id,{openedAt:now,videoIds:['V'+String(serial).padStart(10,'0')]})};
  }
  if(!a||a.status!=='open')fail('No open fixture vote');
  if(type==='deadline'){
    if(now>=a.deadline)fail('Deadline already reached');
    return {...session,clock:a.deadline};
  }
  if(type!=='settle'||!['A','B','tie'].includes(outcome))fail('Invalid fixture command');
  if(now<a.deadline)fail('Fixture voting has not ended');
  // Synthetic comments go through the existing validator; no raw input field.
  const choices=outcome==='tie'?['A','B']:outcome==='A'?['A','A','B']:['B','B','A'];
  const comments=choices.map((text,i)=>({id:'fixture-'+i,channelId:'UC'+String(i).padStart(22,'0'),videoId:a.videoIds[0],text,publishedAt:a.openedAt,updatedAt:a.openedAt,topLevel:true}));
  return {...session,state:settleMatch(session.state,id,{now,comments,snapshotComplete:true})};
}
export function operatorProjection(session){
  const p=projectFixture(session.state,session.entries,{synthetic:true,now:session.clock});
  const cards=p.groups.flatMap(g=>g.cards.map(c=>({...c,round:g.name})));
  const queue=Object.fromEntries(['ready','voting','awaiting','rematch','pending','decided'].map(s=>[s,cards.filter(c=>c.status===s)]));
  const next=[...queue.awaiting,...queue.voting,...queue.rematch,...queue.ready][0]?.id??null;
  return {projection:p,queue,next};
}
// Overlay uses an explicit allowlist: no channel IDs, video IDs, grant paths or private receipts.
export function overlayProjection(session,id){
  const card=operatorProjection(session).projection.groups.flatMap(g=>g.cards).find(c=>c.id===id)||fail('Unknown overlay match');
  const m=match(session,id),a=m.attempts.at(-1);
  return {synthetic:true,match:card.id,status:card.status,attempt:card.attempt,
    remainingMs:card.status==='voting'?Math.max(0,a.deadline-session.clock):null,
    windowHours:card.status==='rematch'||(a&&a.number>1)?24:session.state.hours,
    players:card.slots.map(({choice,title,winner,votes})=>({choice,title,winner,votes}))};
}
// Completed rehearsal records only. A display snapshot, not production historical persistence.
export function archiveProjection(session){
  const {projection:p}=operatorProjection(session);
  if(!p.podium||p.completed!==p.total)return null;
  return {synthetic:true,id:session.state.id,genre:session.state.genre,size:p.size,
    podium:p.podium,startedAt:Math.min(...session.state.matches.map(m=>m.attempts[0].openedAt)),
    completedAt:Math.max(...session.state.matches.map(m=>m.attempts.at(-1).closedAt)),
    matches:p.total,rematches:session.state.matches.reduce((n,m)=>n+m.attempts.length-1,0)};
}
export const remainingHours=ms=>ms===null?null:Math.ceil(ms/H);
