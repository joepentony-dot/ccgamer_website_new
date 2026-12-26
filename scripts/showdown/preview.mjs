// A deliberately synthetic design rehearsal; no real catalogue or YouTube connection.
import {createRehearsal,fixtureCommand,operatorProjection,overlayProjection,archiveProjection,remainingHours} from './operator-fixture.mjs';
const $=s=>document.querySelector(s);
if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  $('#blocked').hidden=false;
}else{
  let session,chosen,selected;
  const element=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
  function reset(){
    const n=Number($('#size').value);
    session=createRehearsal(n,Number($('#hours').value));selected='R1M1';
    chosen=matchMedia('(max-width:640px)').matches?'R1':'all';
    $('#round').replaceChildren();for(const [id,name] of [['all','All rounds'],...project().groups.map(g=>[g.id,g.name])]){
      const o=element('option','',name);o.value=id;$('#round').append(o);
    }
    $('#round').value=chosen;$('#status').textContent='Synthetic rehearsal — no real games, votes or media.';render();
  }
  const project=()=>operatorProjection(session).projection;
  const nextMatch=()=>operatorProjection(session).next;
  const apply=(type,id,outcome)=>{session=fixtureCommand(session,{type,id,outcome});};
  function simulate(tie=false,auto=false){
    const id=nextMatch();if(!id)return null;
    let card=overlayProjection(session,id);
    if(['ready','rematch'].includes(card.status))apply('open',id);
    card=overlayProjection(session,id);
    if(card.status==='voting')apply('deadline',id);
    apply('settle',id,tie?'tie':session.serial%2?'A':'B');
    selected=id;
    const m=session.state.matches.find(m=>m.id===id),group=id==='THIRD'?'THIRD':'R'+m.round;
    if(!auto&&chosen!=='all'){chosen=group;$('#round').value=group;}
    return id;
  }
  const statuses={pending:'Awaiting entrants',ready:'Ready',voting:'Voting open',awaiting:'Awaiting count',rematch:'24h rematch',decided:'Result'};
  function renderOperator(){
    const {queue,projection}=operatorProjection(session),cards=projection.groups.flatMap(g=>g.cards);
    const select=$('#operator-match');select.replaceChildren();
    for(const c of cards){const o=element('option','',c.id+' — '+statuses[c.status]);o.value=c.id;select.append(o);}
    select.value=selected;
    const card=overlayProjection(session,selected),frame=$('#overlay');
    $('#queue-summary').textContent=Object.entries(queue).map(([k,v])=>statuses[k]+': '+v.length).join(' · ');
    $('#operator-open').disabled=!['ready','rematch'].includes(card.status);
    $('#operator-deadline').disabled=card.status!=='voting';
    for(const id of ['#operator-a','#operator-b','#operator-tie'])$(id).disabled=card.status!=='awaiting';
    frame.replaceChildren();frame.dataset.status=card.status;
    frame.append(element('p','overlay-eyebrow','CCG SHOWDOWN • SYNTHETIC REHEARSAL'),
      element('h2','',card.match+' · '+statuses[card.status]));
    const players=element('div','overlay-players');
    for(const p of card.players){const box=element('div','overlay-player'+(p.winner?' winner':''));
      box.append(element('strong','',p.choice),element('span','overlay-title',p.title),
        element('span','overlay-count',p.votes===null?'—':p.votes+' votes'));
      players.append(box);}
    frame.append(players,element('p','overlay-footer',card.status==='voting'?remainingHours(card.remainingMs)+' simulated hours remaining':card.status==='rematch'?'24-hour rematch required':card.status==='decided'?'Winner revealed':statuses[card.status]));
    const archive=archiveProjection(session),history=$('#history');
    history.hidden=!archive;history.replaceChildren();
    if(archive)history.append(element('h2','','Completed tournament record'),
      element('p','',archive.size+' entrants · '+archive.matches+' matches · '+archive.rematches+' rematches'),
      element('p','','Champion: '+archive.podium.champion+' · Runner-up: '+archive.podium.runnerUp+' · Third: '+archive.podium.third+' · Fourth: '+archive.podium.fourth));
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
    renderOperator();
  }
  $('#size').addEventListener('change',reset);
  $('#hours').addEventListener('change',reset);
  $('#operator-match').addEventListener('change',()=>{selected=$('#operator-match').value;renderOperator();});
  for(const [button,type,outcome] of [['#operator-open','open'],['#operator-deadline','deadline'],['#operator-a','settle','A'],['#operator-b','settle','B'],['#operator-tie','settle','tie']])$(button).addEventListener('click',()=>{apply(type,selected,outcome);$('#status').textContent=selected+' — '+statuses[overlayProjection(session,selected).status]+' (synthetic).';render(selected);});
  $('#round').addEventListener('change',()=>{chosen=$('#round').value;render();});
  $('#reset').addEventListener('click',reset);
  $('#reveal').addEventListener('click',()=>{const id=simulate();$('#status').textContent=id+' result revealed (synthetic votes).';render(id);});
  $('#tie').addEventListener('click',()=>{const id=simulate(true);$('#status').textContent=id+' tied — 24-hour rematch required (synthetic).';render(id);});
  $('#finish').addEventListener('click',()=>{while(nextMatch())simulate(false,true);chosen='R'+session.state.rounds;$('#round').value=chosen;$('#status').textContent='Demo complete — simulated champion and third place calculated.';render();});
  $('#app').hidden=false;reset();
}
