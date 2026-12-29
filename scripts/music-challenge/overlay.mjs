// OBS-compatible local browser-source view: silent and read-only.
const FIXTURE_MODES={game:{label:'Guess the Game',prompt:'Which fictional game uses this signal?'},composer:{label:'Guess the Composer',prompt:'Which fictional composer made this signal?'},year:{label:'Name That Year',prompt:'Which fictional release year matches this signal?'}};
const byId=id=>document.getElementById(id),ticket=location.hash.slice(1);
let busy=false,closed=false,timer;
function waiting(message){
  byId('title').textContent='Waiting for host';byId('round').textContent='Round —';byId('score').textContent='Score —';
  byId('time').textContent='—';byId('timer').value=0;byId('message').textContent=message;byId('choices').replaceChildren();
}
function render(state){
  if(state.phase==='waiting'){waiting('Host timer is paused or disconnected.');return;}
  byId('title').textContent=FIXTURE_MODES[state.mode].label;
  byId('round').textContent='Round '+state.round+' / '+state.total;byId('score').textContent='Score '+state.score;
  byId('time').textContent=Math.ceil(state.remainingMs/1000)+'s';byId('timer').value=state.remainingMs;
  byId('message').textContent=state.phase==='playing'?FIXTURE_MODES[state.mode].prompt:
    state.phase==='revealed'?'Answer: '+state.revealedTitle:'Finished — '+state.score+' practice points';
  byId('choices').replaceChildren(...state.choices.map((title,index)=>{const item=document.createElement('div');item.textContent=String.fromCharCode(65+index)+'. '+title;return item;}));
}
async function poll(){
  if(busy||closed)return;busy=true;
  try{
    const response=await fetch('/fixture/overlay-state',{method:'POST',credentials:'omit',
      headers:{'content-type':'application/json'},body:JSON.stringify({ticket}),cache:'no-store',signal:AbortSignal.timeout(3000)});
    if(!response.ok){waiting('Overlay closed or expired. Ask the host for a new link.');clearInterval(timer);return;}
    if(!closed)render(await response.json());
  }catch{if(!closed)waiting('Host connection unavailable.');}
  finally{busy=false;}
}
if(location.hostname==='127.0.0.1'&&/^[0-9a-f]{48}$/.test(ticket)){timer=setInterval(poll,350);void poll();}
else waiting('Open a local host-generated overlay link.');
window.addEventListener('pagehide',()=>{closed=true;clearInterval(timer);},{once:true});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
