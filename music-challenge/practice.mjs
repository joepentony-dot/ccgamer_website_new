// Website-facing unranked fixture only: no account, network, receipt or score write.
import {createFixtureChallenge,FIXTURES} from './engine.mjs';
import {practiceAvailable} from './release-config.mjs';
const id=name=>document.getElementById(name);
if(practiceAvailable(location)){
  const start=id('start'),replay=id('replay'),hint=id('hint'),next=id('next'),answers=id('answers'),samples=id('samples'),status=id('status');
  let game,state,timer,context,nodes=[],lastPhase='',lastRound=-1,generation=0,closed=false;
  const stop=()=>{for(const node of nodes){try{node.stop();}catch{}}nodes=[];};
  async function sound(signal,valid=()=>true){
    if(!signal||closed)return;
    const version=++generation;stop();
    try{
      context??=new AudioContext();await context.resume();
      if(closed||generation!==version||!valid())return;
      const at=context.currentTime+.02;
      for(let i=0;i<signal.pulses;i++){
        const o=context.createOscillator(),g=context.createGain(),t=at+i*.22;
        o.frequency.value=signal.frequency;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+.015);g.gain.linearRampToValueAtTime(0,t+.13);
        o.connect(g).connect(context.destination);o.onended=()=>{o.disconnect();g.disconnect();nodes=nodes.filter(n=>n!==o);};
        o.start(t);o.stop(t+.14);nodes.push(o);
      }
    }catch{if(!closed&&generation===version&&valid())status.textContent='Audio unavailable. Use the text cue instead.';}
  }
  function stopRoundSound(){generation++;stop();}
  function render(value){
    state=value;const playing=state.phase==='playing',revealed=state.phase==='revealed';
    id('round').textContent='Round '+state.round+' / '+state.total;id('score').textContent='Score '+state.score;
    id('time').textContent=Math.ceil(state.remainingMs/1000)+'s';id('timer').value=state.remainingMs;
    start.disabled=playing||revealed;start.textContent=state.phase==='finished'?'Play again':'Start challenge';
    replay.disabled=hint.disabled=!playing;next.disabled=!revealed;next.textContent=state.round===state.total?'See result':'Next round';
    for(const b of samples.children)b.disabled=playing;
    if(lastPhase!==state.phase||lastRound!==state.round){
      lastPhase=state.phase;lastRound=state.round;
      if(playing){
        status.textContent='Which fictional game uses this signal?';
        const round=state.round,attempt=game;
        answers.replaceChildren(...state.options.map(option=>{
          const b=document.createElement('button');b.textContent=option.title;b.dataset.id=option.id;
          b.onclick=()=>{if(game===attempt&&state.phase==='playing'&&state.round===round)render(game.answer(option.id));};return b;
        }));
      }else{
        stopRoundSound();
        for(const b of answers.children){
          b.disabled=true;if(b.dataset.id===state.result?.correctId)b.dataset.correct='true';
          if(b.dataset.id===state.result?.answer)b.dataset.chosen='true';
        }
        if(revealed)status.textContent=(state.result.answer===null?'Time up. ':state.result.correct?'Correct! ':'Not quite. ')+state.result.correctTitle+' • +'+state.result.points+' points';
        if(state.phase==='finished'){
          answers.replaceChildren();status.textContent='Finished! '+state.score+' practice points. No score submitted.';
          clearInterval(timer);timer=null;
        }
      }
    }
  }
  function playRound(){
    if(state?.phase!=='playing')return;
    const round=state.round,attempt=game,signal=game.cue();
    render(game.tick());
    if(signal)void sound(signal,()=>game===attempt&&state.phase==='playing'&&state.round===round);
  }
  for(const f of FIXTURES){
    const b=document.createElement('button');b.textContent=f.title+' — '+f.pulses+' pulse'+(f.pulses===1?'':'s');
    b.onclick=()=>{if(!state||state.phase!=='playing')void sound(f,()=>!state||state.phase!=='playing');};samples.append(b);
  }
  start.onclick=()=>{
    if(state&&['playing','revealed'].includes(state.phase))return;
    stopRoundSound();clearInterval(timer);game=createFixtureChallenge();lastPhase='';lastRound=-1;
    render(game.next());playRound();timer=setInterval(()=>render(game.tick()),100);
  };
  next.onclick=()=>{if(state?.phase==='revealed'){render(game.next());playRound();}};
  replay.onclick=playRound;
  hint.onclick=()=>{if(state?.phase==='playing'){const clue=game.cue();render(game.tick());if(clue&&state.phase==='playing')status.textContent='Text cue: '+clue.pulses+' pulse(s).';}};
  id('availability').hidden=true;id('practice').hidden=false;
  window.addEventListener('pagehide',()=>{closed=true;clearInterval(timer);stopRoundSound();void context?.close().catch(()=>{});},{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
}
