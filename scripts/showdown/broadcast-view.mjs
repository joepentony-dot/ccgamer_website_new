// Read only, same-origin. Polling belongs to this local scene, not a production job.
import {validateCue} from './broadcast-fixture.mjs';
const $=s=>document.querySelector(s);
const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
const status={pending:'Awaiting entrants',ready:'Ready to vote',voting:'Voting open',awaiting:'Result pending',rematch:'A tie!',decided:'Winner revealed'};
let revision=-1,signature=null,connected=false;
async function update(){
  try{
    const res=await fetch('/snapshot',{cache:'no-store',signal:AbortSignal.timeout(2500)});
    if(!res.ok)throw new Error('Snapshot unavailable');
    const data=await res.json();
    if(!Number.isSafeInteger(data.revision)||data.revision<0)throw new Error('Invalid revision');
    const nextSignature=JSON.stringify(data.cue);
    if(connected&&revision===data.revision&&signature===nextSignature)return;
    const c=data.cue===null?null:validateCue(data.cue);
    revision=data.revision;signature=nextSignature;connected=true;
    $('#scene').hidden=!c;
    if(!c)return;
    $('#headline').textContent=c.match+' · '+status[c.status];
    const players=$('#players');players.replaceChildren();
    for(const p of c.players){
      const cell=node('article','player'+(p.winner?' winner':''),'');
      cell.append(node('strong','',p.choice),node('span','title',p.title),node('span','votes',p.votes===null?'—':p.votes+(p.votes===1?' vote':' votes')));players.append(cell);
    }
    $('#caption').textContent=c.status==='rematch'?'24-hour rematch required':c.status==='voting'?Math.ceil(c.remainingMs/3600000)+' simulated hours remaining':c.status==='decided'?'Winner: '+c.players.find(p=>p.winner).title:status[c.status];
  }catch{connected=false;$('#scene').hidden=true;}
}
if(['localhost','127.0.0.1'].includes(location.hostname)){
  (async function poll(){await update();setTimeout(poll,1000);})();
}
