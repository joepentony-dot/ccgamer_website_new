// A deliberately synthetic design rehearsal; no real catalogue or YouTube connection.
import {createTournament,openMatch,settleMatch} from './engine.mjs';
import {projectFixture} from './presentation.mjs';
const $=s=>document.querySelector(s);
const HOUR=3600000;
if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  $('#blocked').hidden=false;
}else{
  const adjectives=['Neon','Solar','Pixel','Cosmic','Turbo','Crystal','Meteor','Lunar'];
  const nouns=['Courier','Racers','Rangers','Voyage','Raiders','Circuit','Quest','Pilot'];
  let state,entries,clock,serial,chosen;
  const element=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
  function reset(){
    const n=Number($('#size').value);
    entries=Array.from({length:n},(_,i)=>({key:'demo:'+i,title:adjectives[Math.floor(i/8)]+' '+nouns[i%8],system:'DEMO GAME'}));
    state=createTournament({id:'design-rehearsal',genre:'arcade',entrants:entries.map(e=>e.key)});
    clock=0;serial=0;chosen=matchMedia('(max-width:640px)').matches?'R1':'all';
    $('#round').replaceChildren();for(const [id,name] of [['all','All rounds'],...project().groups.map(g=>[g.id,g.name])]){
      const o=element('option','',name);o.value=id;$('#round').append(o);
    }
    $('#round').value=chosen;$('#status').textContent='Synthetic rehearsal — no real games, votes or media.';render();
  }
  const project=()=>projectFixture(state,entries,{synthetic:true,now:clock});
  const nextMatch=()=>state.matches.find(m=>!m.result&&m.slots.every(Boolean));
  function simulate(tie=false,auto=false){
    const m=nextMatch();if(!m)return null;
    const id='V'+String(++serial).padStart(10,'0');
    state=openMatch(state,m.id,{openedAt:clock,videoIds:[id]});
    const a=state.matches.find(x=>x.id===m.id).attempts.at(-1);
    const comments=tie?[]:Array.from({length:5},(_,i)=>({id:'fixture-'+i,channelId:'UC'+String(i).padStart(22,'0'),videoId:id,text:i<(serial%2?3:2)?'A':'B',publishedAt:clock,updatedAt:clock,topLevel:true}));
    clock=a.deadline;state=settleMatch(state,m.id,{now:clock,comments,snapshotComplete:true});
    const group=m.id==='THIRD'?'THIRD':'R'+m.round;
    if(!auto&&chosen!=='all'){chosen=group;$('#round').value=group;}
    return m.id;
  }
  function render(revealed){
    const model=project(), root=$('#bracket');root.replaceChildren();root.dataset.single=String(chosen!=='all');
    $('#progress').textContent=model.completed+' / '+model.total;
    $('#progressbar').max=model.total;$('#progressbar').value=model.completed;
    for(const group of model.groups.filter(g=>chosen==='all'||g.id===chosen)){
      const section=element('section','round');section.dataset.id=group.id;section.dataset.final=String(group.name==='Grand final');
      section.append(element('h2','',group.name));const cards=element('div','cards');
      for(const m of group.cards){
        const article=element('article','match'+(m.id===revealed?' revealed':''));article.dataset.status=m.status;
        const head=element('div','matchhead');head.append(element('span','',m.id),element('span','',({pending:'Awaiting entrants',ready:'Ready',voting:'Voting open',awaiting:'Awaiting count',rematch:'24h rematch',decided:'Result'})[m.status]));article.append(head);
        for(const slot of m.slots){
          const line=element('div','slot'+(slot.winner?' winner':'')),name=element('div','name',slot.title);
          if(slot.system)name.append(element('small','',slot.system+(slot.winner?' · WINNER':'')));
          line.append(element('span','letter',slot.choice),name,element('span','votes',slot.votes===null?'—':String(slot.votes)));article.append(line);
        }
        cards.append(article);
      }section.append(cards);root.append(section);
    }
    const podium=$('#podium');podium.replaceChildren();podium.hidden=!model.podium;
    if(model.podium)for(const [role,label] of [['champion','Champion'],['runnerUp','Runner-up'],['third','Third place'],['fourth','Fourth place']]){
      const cell=element('div','place');cell.append(element('strong','',label),element('span','',model.podium[role]));podium.append(cell);
    }
    for(const id of ['#reveal','#tie','#finish'])$(id).disabled=!nextMatch();
  }
  $('#size').addEventListener('change',reset);
  $('#round').addEventListener('change',()=>{chosen=$('#round').value;render();});
  $('#reset').addEventListener('click',reset);
  $('#reveal').addEventListener('click',()=>{const id=simulate();$('#status').textContent=id+' result revealed (synthetic votes).';render(id);});
  $('#tie').addEventListener('click',()=>{const id=simulate(true);$('#status').textContent=id+' tied — 24-hour rematch required (synthetic).';render(id);});
  $('#finish').addEventListener('click',()=>{while(nextMatch())simulate(false,true);chosen='R'+state.rounds;$('#round').value=chosen;$('#status').textContent='Demo complete — simulated champion and third place calculated.';render();});
  $('#app').hidden=false;reset();
}
