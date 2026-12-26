// The sole local broadcast projection contract. Never a vote or award authority.
import {overlayProjection} from './operator-fixture.mjs';
const fail=message=>{throw new Error(message);};
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
const statuses=['pending','ready','voting','awaiting','rematch','decided'];
export function validateCue(cue){
  if(!keys(cue,['synthetic','match','status','attempt','remainingMs','windowHours','reveal','players'])||cue.synthetic!==true||
    typeof cue.match!=='string'||!/^(?:R[1-6]M[1-9][0-9]?|THIRD)$/.test(cue.match)||!statuses.includes(cue.status)||
    !Number.isSafeInteger(cue.attempt)||cue.attempt<0||typeof cue.reveal!=='boolean'||
    !Number.isSafeInteger(cue.windowHours)||cue.windowHours<1||cue.windowHours>168||
    !Array.isArray(cue.players)||cue.players.length!==2)fail('Invalid synthetic cue');
  if((['pending','ready'].includes(cue.status)?cue.attempt!==0:cue.attempt<1)||((cue.status==='rematch'||cue.attempt>1)&&cue.windowHours!==24))fail('Invalid cue attempt');
  if(cue.status==='voting'?(!Number.isSafeInteger(cue.remainingMs)||cue.remainingMs<=0||cue.remainingMs>cue.windowHours*3600000):cue.remainingMs!==null)fail('Invalid cue clock');
  if(cue.reveal!==['rematch','decided'].includes(cue.status))fail('Reveal state mismatch');
  for(const [i,p] of cue.players.entries()){
    if(!keys(p,['choice','title','winner','votes'])||p.choice!==(i?'B':'A')||typeof p.title!=='string'||!p.title.trim()||p.title.length>100||typeof p.winner!=='boolean')fail('Invalid player');
    if(cue.reveal?(!Number.isSafeInteger(p.votes)||p.votes<0):(p.votes!==null||p.winner))fail('Invalid reveal');
  }
  if(cue.reveal){
    const [a,b]=cue.players;
    if(cue.status==='rematch'?(a.votes!==b.votes||a.winner||b.winner):(a.votes===b.votes||a.winner!==(a.votes>b.votes)||b.winner!==(b.votes>a.votes)))fail('Result mismatch');
  }
  return structuredClone(cue);
}
// Derive the hidden cue from the exact validated settled result. The automation
// transport can never supply or replace vote totals or winner information.
export function stageResultCue(revealed){
  const result=validateCue(revealed);
  if(!result.reveal||!['decided','rematch'].includes(result.status))fail('Settled synthetic result required');
  const held=validateCue({...result,status:'awaiting',reveal:false,players:result.players.map(p=>({...p,winner:false,votes:null}))});
  return {held,revealed:result};
}
export function makeBroadcastCue(session,id,{reveal=false}={}){
  if(session?.synthetic!==true)fail('Synthetic rehearsal only');
  const card=overlayProjection(session,id);
  const result=['rematch','decided'].includes(card.status);
  if(reveal&&!result)fail('No result to reveal');
  return validateCue({...card,status:result&&!reveal?'awaiting':card.status,reveal,
    players:card.players.map(p=>({...p,winner:reveal&&p.winner,votes:reveal?p.votes:null}))});
}
