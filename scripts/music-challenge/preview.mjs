import {FIXTURES,FIXTURE_MODES,fixtureLabel} from './fixture-signals.mjs';
import {createSessionClient} from './session-client.mjs';
const byId=id=>document.getElementById(id);
const start=byId('start'),replay=byId('replay'),hint=byId('hint'),next=byId('next');
const status=byId('status'),answers=byId('answers'),samples=byId('samples');
const client=createSessionClient();
const overlayOpen=byId('overlay-open'),overlayClose=byId('overlay-close'),overlayUrl=byId('overlay-url'),overlayStatus=byId('overlay-status');
let state,context,playback=[],timer,busy=false,previousKey,requestId,closed=false,pending,requestMode;
const modeInputs=[...document.querySelectorAll('input[name="mode"]')];
const selectedMode=()=>modeInputs.find(input=>input.checked)?.value??'game';
function updateMode(mode){
  for(const input of modeInputs)input.checked=input.value===mode;
  byId('mode-title').textContent=FIXTURE_MODES[mode].label;
  for(const button of samples.children){const f=FIXTURES.find(x=>x.id===button.dataset.id);button.textContent=fixtureLabel(f,mode)+' — '+f.pulses+' pulse'+(f.pulses===1?'':'s');}
}
function stopSound(){
  for(const node of playback){try{node.stop();}catch{}}
  playback=[];
}
async function prepareAudio(){
  if(!context)context=new AudioContext();
  await context.resume();
}
function playSignal({pulses,frequency}){
  if(!context)return;
  stopSound();
  const begin=context.currentTime+.02;
  for(let i=0;i<pulses;i++){
    const oscillator=context.createOscillator(),gain=context.createGain(),time=begin+i*.22;
    oscillator.frequency.value=frequency;
    gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.09,time+.015);
    gain.gain.linearRampToValueAtTime(0,time+.13);oscillator.connect(gain).connect(context.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();playback=playback.filter(node=>node!==oscillator);};
    oscillator.start(time);oscillator.stop(time+.14);playback.push(oscillator);
  }
}
function controls(){
  const playing=state?.phase==='playing',revealed=state?.phase==='revealed';
  start.disabled=busy||Boolean(playing||revealed);
  overlayOpen.disabled=busy||!state;overlayClose.disabled=busy;
  for(const input of modeInputs)input.disabled=busy||Boolean(playing||revealed)||Boolean(requestId);
  start.textContent=state?.phase==='finished'?'Play again':'Start challenge';
  next.disabled=busy||!revealed;next.textContent=state?.round===state?.total?'See result':'Next round';
  replay.disabled=hint.disabled=busy||!playing;
  for(const b of samples.querySelectorAll('button'))b.disabled=busy||playing;
  for(const b of answers.querySelectorAll('button'))b.disabled=busy||!playing;
}
function render(value){
  if(closed)return;
  state=value;updateMode(state.mode);
  byId('round').textContent='Round '+state.round+' / '+state.total;
  byId('score').textContent='Score '+state.score;
  byId('time').textContent=Math.ceil(state.remainingMs/1000)+'s';byId('timer').value=state.remainingMs;
  const key=state.sessionId+':'+state.roundToken+':'+state.phase;
  if(key!==previousKey){
    previousKey=key;
    if(state.phase==='playing'){
      status.textContent=FIXTURE_MODES[state.mode].prompt;
      const selected=state;
      answers.replaceChildren(...state.options.map(option=>{
        const button=document.createElement('button');button.textContent=option.title;button.dataset.id=option.id;
        button.onclick=()=>run(async()=>render(await client.answer(selected,option.id)));return button;
      }));
    }else{
      stopSound();
      for(const b of answers.children){if(b.dataset.id===state.result?.correctId)b.dataset.correct='true';if(b.dataset.id===state.result?.answer)b.dataset.chosen='true';}
      if(state.phase==='revealed')status.textContent=(state.result.answer===null?'Time up. ':state.result.correct?'Correct! ':'Not quite. ')+state.result.correctTitle+' • +'+state.result.points+' points';
      if(state.phase==='finished'){
        status.textContent='Finished! '+state.receipt.score+' practice points. No score submitted.';
        requestId=null;requestMode=null;answers.replaceChildren();clearInterval(timer);timer=null;
      }
    }
  }
  controls();
  if(!timer&&state.phase!=='finished')timer=setInterval(()=>run(async()=>render(await client.read(state)),true),350);
}
function resetExpired(){
  state=null;previousKey=null;requestId=null;requestMode=null;clearInterval(timer);timer=null;stopSound();
  answers.replaceChildren();byId('round').textContent='Round — / 5';byId('score').textContent='Score 0';
  byId('time').textContent='15s';byId('timer').value=15000;
}
async function run(action,silent=false){
  if(closed)return;
  if(busy){if(!silent&&!pending){pending=action;controls();}return;}
  busy=true;if(!silent)controls();
  try{await action();}
  catch(error){
    if(error.code==='SESSION_NOT_FOUND'){resetExpired();status.textContent='Session expired. Start a new challenge.';}
    else if(error.code==='SESSION_ACTIVE'){
      try{render(await client.resume());}catch{status.textContent='Could not resume. Reload this local rehearsal.';}
    }else if(error.code==='ROUND_CLOSED'||error.code==='STALE_ROUND'){
      try{render(await client.read(state));}catch{status.textContent='Connection interrupted. Try again.';}
    }else if(!silent)status.textContent='Connection interrupted. Try again or reload the local rehearsal.';
  }finally{busy=false;const queued=pending;pending=null;if(queued&&!closed)void run(queued);else controls();}
}
async function playRound(){
  if(state?.phase!=='playing')return;
  const signal=await client.cue(state);if(context)playSignal(signal);
}
if(location.hostname!=='127.0.0.1'){
  start.disabled=true;status.textContent='Development rehearsal is available on loopback only.';
}else{
  for(const f of FIXTURES){
    const button=document.createElement('button');button.dataset.id=f.id;
    button.onclick=()=>run(async()=>{await prepareAudio();playSignal(f);});samples.append(button);
  }
  updateMode('game');
  for(const input of modeInputs)input.onchange=()=>{updateMode(selectedMode());};
  overlayOpen.onclick=()=>run(async()=>{
    const link=await client.openOverlay(state);overlayUrl.value=location.origin+link.path;overlayStatus.textContent='Copy this URL into an OBS browser source. Expires after five minutes.';
  });
  overlayClose.onclick=()=>run(async()=>{await client.closeOverlay();overlayUrl.value='';overlayStatus.textContent='Overlay closed.';});
  start.onclick=()=>run(async()=>{
    try{await prepareAudio();}catch{} // text cue remains available without WebAudio
    if(!requestId&&overlayUrl.value){await client.closeOverlay();overlayUrl.value='';overlayStatus.textContent='Create a new overlay for this session.';}
    if(!requestId){requestId=crypto.randomUUID();requestMode=selectedMode();}render(await client.start(requestId,requestMode));await playRound();
  });
  next.onclick=()=>run(async()=>{try{await prepareAudio();}catch{}render(await client.next(state));await playRound();});
  replay.onclick=()=>run(async()=>{await prepareAudio();await playRound();});
  hint.onclick=()=>run(async()=>{const cue=await client.cue(state);status.textContent='Text cue: '+cue.pulses+' pulse(s).';});
  run(async()=>{try{render(await client.resume());}catch(error){if(error.code!=='SESSION_NOT_FOUND')throw error;}});
  window.addEventListener('pagehide',()=>{closed=true;clearInterval(timer);stopSound();context?.close();},{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
}
