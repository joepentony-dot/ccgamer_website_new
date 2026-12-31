import {createMusicChallenge,ROUND_MS,MUSIC_QUESTIONS} from './engine.mjs';
import {tracks,grants} from './tracks.mjs';
import {approved} from './stream-access.mjs';
import {createPlayer} from './player.mjs';
import {soundtrackAvailable} from './release-config.mjs';

const prompts={game:'Which game is this from?',composer:'Who wrote this music?',year:'When was this game released?',system:'C64 or Amiga?'};
const cleared=t=>approved(t,grants);
const id=name=>document.getElementById(name);
if(soundtrackAvailable(location))mount();

function mount(){
  const modes=id('modes'),answers=id('answers'),status=id('status'),history=id('history');
  const bars=document.querySelector('.signal-bars');
  const {buildTrackUrl}=window.ccgGameMusic??{};
  const pool=tracks.filter(cleared);
  if(!buildTrackUrl || ['C64','AMIGA'].some(s=>!pool.some(t=>t.system===s)) || pool.length<MUSIC_QUESTIONS)return;
  const player=createPlayer({buildTrackUrl,meter:on=>bars.classList.toggle('on',on)});
  let game,mode,state,interval,correct,recent=[],failed=new Set();
  for(let n=0;n<34;n++){
    const bar=document.createElement('i');
    bar.style.setProperty('--offset',-(n*37%61)/50+'s');
    bars.append(bar);
  }
  function show(...names){
    for(const key of ['start','next','replay','hint','retry','swap'])id(key).hidden=!names.includes(key);
    id('quit').hidden=!state || state.phase==='finished';
  }
  function cleanup(){
    clearInterval(interval);
    player.stop();
  }
  function reset(){
    cleanup();
    game=state=null;
    correct=0;
    modes.hidden=false;
    id('guide').hidden=false;
    history.replaceChildren();answers.replaceChildren();
    id('round').textContent='Question – / '+MUSIC_QUESTIONS;
    id('start').textContent='Start challenge';
    id('score').textContent='Score 0';
    id('time').textContent='15s';
    id('timer').value=ROUND_MS;
    status.textContent='Turn up your sound and press start.';
    show('start');
  }
  function render(value){
    const previous=state?.phase;
    state=value;
    const loading=state.phase==='loading';
    id('round').textContent='Question '+state.round+' / '+state.total;
    id('score').textContent='Score '+state.score;
    const ms=loading?ROUND_MS:state.remainingMs;
    id('timer').value=ms;
    id('time').textContent=Math.ceil(ms/1000)+'s';
    if(previous===state.phase)return;
    if(loading){
      answers.replaceChildren();
      show();
      status.textContent='Loading tune… Your clock hasn’t started.';
    }else if(state.phase==='playing'){
      const turn=game,round=state.round;
      recent=[...recent,turn.cue().id].slice(-MUSIC_QUESTIONS * 3);
      status.textContent=prompts[mode];
      show('replay','hint');
      answers.replaceChildren(...state.options.map(option=>{
        const b=document.createElement('button');
        b.textContent=option.title;
        b.dataset.id=option.id;
        b.onclick=()=>{
          if(game===turn && state.phase==='playing' && state.round===round)render(game.answer(option.id));
        };
        return b;
      }));
      interval=setInterval(()=>render(game.tick()),100);
    }else if(state.phase==='revealed'){
      cleanup();
      const result=state.result,track=game.cue();
      correct+=Number(result.correct);
      for(const b of answers.children){
        b.disabled=true;
        if(b.dataset.id===result.correctId)b.dataset.correct='true';
        if(b.dataset.id===result.answer)b.dataset.chosen='true';
      }
      status.textContent=(result.correct?'Correct! ':result.answer===null?'Time up. ':'That was ')+result.correctTitle+' · +'+result.points+' points';
      const row=document.createElement('li'),link=document.createElement('a'),detail=document.createElement('small');
      link.href='/games/'+track.slug+'/';
      link.textContent=track.title;
      detail.textContent=[track.system,track.year,track.composer].filter(Boolean).join(' · ');
      row.append(link,detail);
      history.append(row);
      id('guide').hidden=true;
      id('next').textContent=state.round===state.total?'See result':'Next question';
      show('next');
    }else if(state.phase==='finished'){
      cleanup();
      answers.replaceChildren();
      status.textContent=correct+' out of '+state.total+' · '+state.score+' points. '+(correct===state.total?'Perfect round!':'Fancy another go?');
      modes.hidden=false;
      id('start').textContent='Play again';
      show('start');
    }
  }
  function play(skips=0){
    if(!['playing','loading'].includes(state?.phase))return;
    render(game.tick());
    if(state.phase==='revealed')return;
    const turn=game,track=game.cue();
    if(!track){render(game.tick());return;}
    const valid=()=>game===turn && ['loading','playing'].includes(state?.phase) && cleared(track) && !document.hidden;
    function failedPlay(unavailable=false){
      if(game!==turn)return;
      render(game.tick());
      if(state.phase==='loading'){
        failed.add(track.id);
        // Only replace broken media, never a blocked play gesture or a timeout.
        if(unavailable && skips<3 && !document.hidden && game.replaceUnavailable()){
          status.textContent='Trying a different tune…';
          play(skips+1);
          return;
        }
        status.textContent='Couldn’t play this tune. Retry or choose a different tune.';
        show('retry','swap');
      }else if(state.phase==='playing'){
        status.textContent='Replay unavailable. You can still use a clue.';
      }
    }
    player.play(track,{
      allowed:valid,
      remaining:()=>{
        render(turn.tick());
        return state.phase==='loading'?ROUND_MS:state.remainingMs;
      },
      started:()=>{
        failed.delete(track.id);
        if(state.phase==='loading')render(turn.begin(track.id));
      },
      failed:failedPlay
    });
  }
  function advance(){
    render(game.next());
    if(state.phase==='loading')play();
    if(matchMedia('(max-width:760px),(max-height:500px)').matches)
      document.querySelector('.game').scrollIntoView({block:'start'});
  }
  id('start').onclick=()=>{
    if(state && state.phase!=='finished')return;
    reset();
    mode=modes.querySelector(':checked').value;
    const eligible=tracks.filter(cleared);
    try{
      game=createMusicChallenge({mode,recent,tracks:eligible.filter(t=>!failed.has(t.id))});
    }catch{
      failed.clear();
      try{game=createMusicChallenge({mode,recent,tracks:eligible});}
      catch{status.textContent='Too few cleared tracks for this mode. Choose another challenge.';return;}
    }
    modes.hidden=true;
    advance();
  };
  id('retry').onclick=()=>{show();play();};
  id('swap').onclick=()=>{
    if(state?.phase!=='loading')return;
    if(!game.replaceUnavailable()){
      status.textContent='No spare tune left for this machine. Retry or start a new set.';
      show('retry');return;
    }
    show();status.textContent='Loading a different tune…';play();
  };
  id('quit').onclick=()=>{reset();id('start').focus();};
  id('replay').onclick=()=>play();
  id('next').onclick=()=>{if(state?.phase==='revealed')advance();};
  id('hint').onclick=()=>{
    if(state?.phase!=='playing')return;
    const t=game.cue();
    if(!t){render(game.tick());return;}
    status.textContent=mode==='game'?'Clue · '+t.system+' · '+t.year:mode==='year'?'Clue · '+t.title+' · '+t.system:
      mode==='composer'?'Clue · '+t.title+' · '+t.year:'Clue · Released in '+t.year;
  };
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){if(state?.phase==='playing')render(game.tick());return;}
    player.stop();
    if(state?.phase==='loading'){status.textContent='Press Try again to hear the tune.';show('retry','swap');}
  });
  window.addEventListener('pagehide',reset);
  reset();
  id('availability').hidden=true;
  id('quiz').hidden=false;
}
