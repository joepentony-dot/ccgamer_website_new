// A deliberately synthetic design rehearsal; no real catalogue or YouTube connection.
import {createRehearsal,fixtureCommand,operatorProjection,overlayProjection,archiveProjection,remainingHours} from './operator-fixture.mjs';
import {recordCompletedFixture,hallOfFame,createChampionRehearsal,qualifyDemoChampions} from './history-fixture.mjs';
import {placePrediction,reconcilePredictions,abandonPredictions,predictionView} from './prediction-fixture.mjs';
import {makeBroadcastCue} from './broadcast-fixture.mjs';
const $=s=>document.querySelector(s);
if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  $('#blocked').hidden=false;
}else{
  let session,chosen,selected,sequence=0,history=[],seeds=[],predictions=[],relayRevision=null,relayBusy=false,stagedSelection=null;
  const element=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
  function reset(){
    const n=Number($('#size').value);
    if(session)predictions=abandonPredictions(predictions,session);
    session=createRehearsal(n,Number($('#hours').value),{id:'fixture-cup-'+(++sequence)});
    resetView();
  }
  function resetView(){
    selected='R1M1';seeds=[];stagedSelection=null;
    chosen=matchMedia('(max-width:640px)').matches?'R1':'all';
    $('#round').replaceChildren();for(const [id,name] of [['all','All rounds'],...project().groups.map(g=>[g.id,g.name])]){
      const o=element('option','',name);o.value=id;$('#round').append(o);
    }
    $('#round').value=chosen;$('#status').textContent='Synthetic rehearsal — no real games, votes or media.';render();
  }
  const project=()=>operatorProjection(session).projection;
  const nextMatch=()=>operatorProjection(session).next;
  const apply=(type,id,outcome)=>{session=fixtureCommand(session,{type,id,outcome});predictions=reconcilePredictions(predictions,session);};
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
    const archive=archiveProjection(session),record=$('#history');
    record.hidden=!archive;record.replaceChildren();
    if(archive){history=recordCompletedFixture(history,session);record.append(element('h2','','Completed tournament record'),
      element('p','',archive.size+' entrants · '+archive.matches+' matches · '+archive.rematches+' rematches'),
      element('p','','Champion: '+archive.podium.champion+' · Runner-up: '+archive.podium.runnerUp+' · Third: '+archive.podium.third+' · Fourth: '+archive.podium.fourth));}
    renderHistory();renderPredictions();relayControls();
  }
  function renderHistory(){
    const rows=hallOfFame(history),eligible=rows.filter(r=>r.genreTitles>0);
    $('#history-summary').textContent=history.length+' completed fixture tournaments · '+eligible.length+' unique qualifying champions';
    const list=$('#hall-list');list.replaceChildren();
    for(const r of rows){const line=element('li','hall-row');
      line.append(element('strong','',r.title),element('span','',r.genreTitles+' genre titles · '+r.championshipTitles+' championship titles'));list.append(line);}
    const size=Number($('#champion-size').value);
    $('#preview-seeds').disabled=eligible.length<size;
    $('#seed-list').replaceChildren();
    for(const key of seeds)$('#seed-list').append(element('li','',eligible.find(e=>e.key===key).title));
    const active=session.state.matches.some(m=>m.attempts.length)&&!archiveProjection(session);
    $('#start-championship').disabled=seeds.length!==size||active;
    $('#seed-status').textContent=active?'Finish or reset the active demo before starting a championship.':seeds.length?'Review the displayed seed order before starting.':'Select a field size and preview qualifying seeds.';
  }
  function renderPredictions(){
    const profile=$('#prediction-profile').value,view=predictionView(predictions,session,profile,selected),card=overlayProjection(session,selected);
    $('#prediction-match').textContent=selected+' · '+card.players.map(p=>p.title).join(' versus ');
    for(const [i,id] of ['#predict-a','#predict-b'].entries()){
      $(id).textContent='Predict '+card.players[i].choice+' — '+card.players[i].title;
      $(id).disabled=!view.canPick;
    }
    $('#prediction-status').textContent=view.pick?'Your pick: '+view.pick.choice+' · '+view.pick.status: view.canPick?'Choose before the first voting window opens.':'Prediction window unavailable.';
    const stats=view.stats,root=$('#prediction-stats');root.replaceChildren();
    for(const [name,value] of [['Points',stats.points],['Accuracy',stats.accuracy===null?'—':stats.accuracy+'%'],['Correct',stats.correct],['Incorrect',stats.incorrect],['Pending',stats.pending],['Void',stats.void]]){
      const cell=element('div','place');cell.append(element('strong','',name),element('span','',String(value)));root.append(cell);
    }
    const milestones=$('#prediction-milestones');milestones.replaceChildren();
    for(const m of view.milestones)milestones.append(element('li','',m.label+' — preview only'));
    if(!view.milestones.length)milestones.append(element('li','','No milestones reached for this demo profile.'));
  }
  function relayControls(){
    const status=overlayProjection(session,selected).status;
    const target=JSON.stringify([session.state.id,selected,overlayProjection(session,selected).attempt]);
    $('#broadcast-hold').disabled=relayBusy||relayRevision===null;
    $('#broadcast-reveal').disabled=relayBusy||relayRevision===null||stagedSelection!==target||!['decided','rematch'].includes(status);
    $('#broadcast-clear').disabled=relayBusy||relayRevision===null;
    $('#broadcast-connect').disabled=relayBusy;
  }
  async function relayAction(action){
    if(relayBusy)return;
    relayBusy=true;relayControls();
    try{
      if(action==='connect'){
        const response=await fetch('/snapshot',{cache:'no-store',signal:AbortSignal.timeout(2500)});
        if(!response.ok)throw new Error('Local relay not running');
        const data=await response.json();if(!Number.isSafeInteger(data.revision))throw new Error('Invalid relay state');
        relayRevision=data.revision;stagedSelection=null;
        $('#broadcast-address').textContent=location.origin+'/overlay';
        $('#broadcast-status').textContent='Connected to local rehearsal. Revision '+relayRevision+'. Review selected match before sending.';
      }else{
        const card=overlayProjection(session,selected);
        const stage=action==='hold'&&['decided','rematch'].includes(card.status);
        const target=JSON.stringify([session.state.id,selected,card.attempt]);
        const route=stage?'/stage':action==='reveal'?'/action':'/cue';
        const command=stage?{result:makeBroadcastCue(session,selected,{reveal:true})}:action==='reveal'?{action:'reveal'}:{cue:action==='clear'?null:makeBroadcastCue(session,selected)};
        const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+$('#broadcast-token').value},body:JSON.stringify({expectedRevision:relayRevision,...command}),signal:AbortSignal.timeout(2500)});
        if(!response.ok)throw new Error(response.status===409?'Relay changed: reconnect and review.':'Cue rejected: verify local operator token.');
        const data=await response.json();relayRevision=data.revision;
        stagedSelection=stage||action==='reveal'?target:null;
        $('#broadcast-status').textContent=stage?'Result staged and hidden. Revision '+relayRevision+'. Ready for operator or Streamer.bot reveal.':'Local cue '+relayRevision+' accepted.';
      }
    }catch(e){relayRevision=null;stagedSelection=null;$('#broadcast-status').textContent=e.message;}
    finally{relayBusy=false;relayControls();}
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
  $('#champion-size').addEventListener('change',()=>{seeds=[];renderHistory();});
  $('#generate-qualifiers').addEventListener('click',()=>{
    history=qualifyDemoChampions(history,Number($('#champion-size').value));seeds=[];renderHistory();
    $('#status').textContent='Synthetic qualifying cups completed by the fixture engine.';
  });
  $('#preview-seeds').addEventListener('click',()=>{
    seeds=hallOfFame(history).filter(r=>r.genreTitles>0).slice(0,Number($('#champion-size').value)).map(r=>r.key);renderHistory();
  });
  $('#start-championship').addEventListener('click',()=>{
    predictions=abandonPredictions(predictions,session);
    session=createChampionRehearsal(history,{id:'fixture-cup-'+(++sequence),keys:seeds,hours:Number($('#hours').value)});
    $('#size').value=String(session.entries.length);resetView();$('#status').textContent='Synthetic Champion of Champions started.';
  });
  $('#prediction-profile').addEventListener('change',renderPredictions);
  for(const [id,choice] of [['#predict-a','A'],['#predict-b','B']])$(id).addEventListener('click',()=>{
    predictions=placePrediction(predictions,session,{profile:$('#prediction-profile').value,matchId:selected,choice});renderPredictions();
  });
  for(const [id,action] of [['#broadcast-connect','connect'],['#broadcast-hold','hold'],['#broadcast-reveal','reveal'],['#broadcast-clear','clear']])$(id).addEventListener('click',()=>relayAction(action));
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
