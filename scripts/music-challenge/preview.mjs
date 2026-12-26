import {createFixtureChallenge, FIXTURES, PUBLIC_RELEASE_ENABLED} from './engine.mjs';
const byId = id => document.getElementById(id);
const start = byId('start'), replay = byId('replay'), hint = byId('hint'), next = byId('next');
const status = byId('status'), answers = byId('answers'), samples = byId('samples');
let challenge, context, playback = [], timer, busy = false, previousPhase;
const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
function stopSound() {
  for (const node of playback) { try { node.stop(); } catch {} }
  playback = [];
}
async function prepareAudio() {
  if (!context) context = new AudioContext();
  await context.resume();
}
function playSignal({pulses,frequency}) {
  stopSound();
  const begin = context.currentTime + .02;
  for (let i=0;i<pulses;i++) {
    const oscillator=context.createOscillator(), gain=context.createGain();
    const time=begin+i*.22;
    oscillator.frequency.value=frequency;
    gain.gain.setValueAtTime(0,time);
    gain.gain.linearRampToValueAtTime(.09,time+.015);
    gain.gain.linearRampToValueAtTime(0,time+.13);
    oscillator.connect(gain).connect(context.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();playback=playback.filter(node=>node!==oscillator);};
    oscillator.start(time);oscillator.stop(time+.14);playback.push(oscillator);
  }
}
function render(state) {
  byId('round').textContent = 'Round '+state.round+' / '+state.total;
  byId('score').textContent = 'Score '+state.score;
  byId('time').textContent = Math.ceil(state.remainingMs/1000)+'s';
  byId('timer').value = state.remainingMs;
  const playing=state.phase==='playing';
  replay.disabled=hint.disabled=!playing;
  next.disabled=state.phase!=='revealed';
  next.textContent=state.round===state.total?'See result':'Next round';
  start.disabled=state.phase!=='finished';
  start.textContent=state.phase==='finished'?'Play again':'Start challenge';
  for(const b of samples.querySelectorAll('button')) b.disabled=playing;
  if (state.phase!==previousPhase || (playing && answers.children.length===0)) {
    previousPhase=state.phase;
    if (playing) {
      status.textContent='Which fictional game uses this signal?';
      answers.replaceChildren(...state.options.map(option=>{
        const button=document.createElement('button');button.textContent=option.title;
        button.dataset.id=option.id;
        button.onclick=()=>{render(challenge.answer(option.id));};
        return button;
      }));
    } else {
      stopSound();
      for(const button of answers.children){
        button.disabled=true;
        if(button.dataset.id===state.result?.correctId) button.dataset.correct='true';
      }
      if(state.phase==='revealed') status.textContent=(state.result.answer===null?'Time up. ':state.result.correct?'Correct! ':'Not quite. ')+state.result.correctTitle+' • +'+state.result.points+' points';
      if(state.phase==='finished'){
        status.textContent='Finished! '+state.score+' practice points. No score submitted.';
        answers.replaceChildren();
        clearInterval(timer);timer=null;
      }
    }
  }
}
async function begin(restart) {
  if(busy)return;
  busy=true;
  try {
    await prepareAudio();
    if(restart){clearInterval(timer);challenge=createFixtureChallenge();previousPhase=null;answers.replaceChildren();}
    const state=challenge.next();
    render(state);
    const cue=challenge.cue();if(cue)playSignal(cue);
    if(!timer && state.phase==='playing')timer=setInterval(()=>render(challenge.tick()),100);
  } catch {status.textContent='Audio unavailable. Try again with sound enabled.';}
  finally {busy=false;}
}
if (!local || PUBLIC_RELEASE_ENABLED) {
  start.disabled=true;status.textContent='Development rehearsal is available on loopback only.';
} else {
  for(const f of FIXTURES){
    const button=document.createElement('button');button.textContent=f.title+' — '+f.pulses+' pulse'+(f.pulses===1?'':'s');
    button.onclick=async()=>{if(busy)return;busy=true;try{await prepareAudio();playSignal(f);}catch{status.textContent='Audio unavailable.';}finally{busy=false;}};
    samples.append(button);
  }
  start.onclick=()=>begin(true);next.onclick=()=>begin(false);
  replay.onclick=()=>{const cue=challenge.cue();if(cue)playSignal(cue);render(challenge.tick());};
  hint.onclick=()=>{const cue=challenge.cue();if(cue)status.textContent='Text cue: '+cue.pulses+' pulse(s).';render(challenge.tick());};
  window.addEventListener('pagehide',()=>{clearInterval(timer);stopSound();context?.close();},{once:true});
}
