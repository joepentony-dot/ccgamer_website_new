import {arenaRateLimitMessage} from '../client/arena-rate-limit.mjs';
import {createArenaSupabaseTransport} from '../client/arena-supabase-transport.mjs?ccg_rev=20261230_arena_controls_v1';
import {arenaScoreProfile} from '../client/arena-score-profiles.mjs';
const GUEST_MEMBERSHIP_MESSAGE='Guest scores stay local. Register or sign in to join the leaderboard.';
const REGISTRATION_LINK_TEXT='REGISTER FREE';
const GUEST_BEFORE_PLAY='Guest scores stay local. Register or sign in, then enable automatic leaderboards before you play.';
const GUEST_GAME_OVER='Guest scores cannot be added later. Register or sign in, then enable automatic leaderboards before your next game.';
/** Presentation only. All ranked admission remains in the existing host.
 * The registration page owns account availability.
 * Do not adopt a previous local score or start a receipt on auth change.
 */
export function createArenaEntryPanel({doc,stage,game,win,sourceName,start,canStart,casualHint,rankedHint,checkStatus,cancelRanked,onReceiptStatus=()=>{}}){
 const panel=doc.createElement('section');panel.className='ccg-arena-entry';panel.setAttribute('data-ccg-arena-entry',game);panel.setAttribute('aria-label',game+' high score arena play options');
 const title=doc.createElement('h2'),message=doc.createElement('p'),status=doc.createElement('p'),controls=doc.createElement('div');
 title.className='ccg-arena-entry__title';message.className='ccg-arena-entry__message';status.className='ccg-arena-entry__status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');controls.className='ccg-arena-entry__controls';
 const name=doc.createElement('input');name.type='text';name.maxLength=128;name.placeholder='Your CCG display name';name.setAttribute('aria-label','CCG display name to publish');name.className='ccg-arena-entry__name';
 const compete=doc.createElement('button');compete.type='button';compete.className='ccg-arena-entry__primary';compete.textContent='PLAY & COMPETE';compete.disabled=true;
 const login=doc.createElement('a');login.href='/auth/login.html';login.target='_blank';login.rel='noopener';login.className='ccg-arena-entry__primary';login.textContent='SIGN IN TO COMPETE';
 const register=doc.createElement('a');register.href='/auth/register.html';register.target='_blank';register.rel='noopener';register.className='ccg-arena-entry__secondary';register.textContent=REGISTRATION_LINK_TEXT;
 const casual=doc.createElement('button');casual.type='button';casual.className='ccg-arena-entry__secondary';casual.textContent='JUST PLAY';
 const consent=doc.createElement('p');consent.className='ccg-arena-entry__consent';consent.textContent='Play & compete consents to publishing your CCG display name and qualifying score. Community scores are not independently verified.';
 const check=doc.createElement('button');check.type='button';check.className='ccg-arena-entry__primary';check.textContent='CHECK SCORE STATUS';check.hidden=true;
 const cancel=doc.createElement('button');cancel.type='button';cancel.className='ccg-arena-entry__secondary';cancel.textContent='CANCEL RANKED START';cancel.hidden=true;
 controls.append(name,compete,login,register,casual,check,cancel);panel.append(title,message,controls,consent,status);
 let disposed=false,authEpoch=0,member=null,ready=false,playing=false,dismissed=false,finalScore=null,phase='idle',statusText='',generation=0,receiptGeneration=null,receiptScore=null,diagnosticStatus=false;
 const busy=()=>['starting','booting','armed','running','submitting','settling-zero','submission-unknown'].includes(phase);
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 const receiptLabel=()=>receiptGeneration!==null&&receiptGeneration!==generation&&statusText?'PREVIOUS RANKED GAME · '+receiptScore.toLocaleString('en-GB')+' POINTS · '+statusText:statusText;
 function paint(){
  if(disposed)return;
  const final=finalScore!==null,available=ready&&!playing&&!busy();
  const sameReceipt=final&&receiptGeneration===generation&&receiptScore===finalScore;
  panel.hidden=dismissed&&!final&&!busy();
  panel.setAttribute('data-ccg-arena-playing',String(playing&&!final));
  set(title,final?'GAME OVER · '+game.toUpperCase()+' · '+finalScore.toLocaleString('en-GB')+' POINTS':game.toUpperCase()+' · HIGH SCORE ARENA');
  set(message,sameReceipt&&phase==='recorded'?'Your score is saved. See the Community Top 10 below.':sameReceipt&&phase==='submission-unknown'?'Check score status before starting another game.':sameReceipt&&phase==='not-ranked'?'Your score was received but did not improve the Community Top 10. Only your best qualifying score can appear on the board.':sameReceipt&&['rejected','review-required'].includes(phase)?'Your score did not pass the automatic checks and was not recorded. Start a fresh game to try again.':sameReceipt&&phase==='submitting'?'Your qualifying score is being checked.':sameReceipt&&['busy-cancelled','expired','cancelled','status-window-ended'].includes(phase)?'This score was not confirmed as saved. Start a fresh game to compete again.':final?(member===true?'Compete on your next fresh game. Local games cannot be submitted afterwards.':GUEST_MEMBERSHIP_MESSAGE+' This local score cannot be submitted afterwards.'):member===true?'Choose Play & Compete for each leaderboard attempt. Just Play is local only.':member===false?GUEST_MEMBERSHIP_MESSAGE:'Checking CCG membership…');
  name.hidden=member!==true||busy();compete.hidden=member!==true;compete.disabled=member!==true||!available||!canStart();
  login.hidden=member!==false||busy();register.hidden=member!==false||busy();consent.hidden=member!==true;casual.hidden=busy();check.hidden=phase!=='submission-unknown'||typeof checkStatus!=='function';cancel.hidden=!['starting','booting','armed'].includes(phase)||typeof cancelRanked!=='function';
  set(casual,final?'PLAY AGAIN LOCALLY':'JUST PLAY');
  if(name.value!==sourceName.value)name.value=sourceName.value||'';
  set(status,receiptLabel()||(member===true?(ready?rankedHint:'Wait for the game to be ready.'):casualHint));
 }
 function syncName(){sourceName.value=name.value;paint();}
 function fromSource(){paint();}
 name.addEventListener('input',syncName);sourceName.addEventListener('input',fromSource);
 compete.addEventListener('click',()=>{if(disposed||member!==true||compete.disabled||!canStart())return;sourceName.value=name.value;compete.disabled=true;start();});
 casual.addEventListener('click',()=>{if(disposed||busy())return;dismissed=true;finalScore=null;if(!diagnosticStatus)statusText='';paint();});
 check.addEventListener('click',()=>{if(!disposed&&!check.hidden)checkStatus();});cancel.addEventListener('click',()=>{if(!disposed&&!cancel.hidden)cancelRanked();});
 async function refreshMember(){
  const epoch=++authEpoch;try{
   const client=await win?.ccgSupabase?.getClient?.();const result=await client?.auth?.getSession?.();
   if(disposed||epoch!==authEpoch)return;
   member=Boolean(!result?.error&&result?.data?.session?.user?.id);
   if(member&&!sourceName.value){const profile=win.ccgCommunityAuth?.getProfile?.();if(typeof profile?.display_name==='string')sourceName.value=profile.display_name;}
  }catch{if(disposed||epoch!==authEpoch)return;member=false;}
  paint();
 }
 function authChanged(e){if(e?.detail?.event==='SIGNED_OUT'){authEpoch++;member=false;sourceName.value='';paint();return;}if(e?.detail?.event!=='TOKEN_REFRESHED')void refreshMember();}
 win?.addEventListener?.('ccg:auth-changed',authChanged);win?.addEventListener?.('focus',refreshMember);
 stage.insertAdjacentElement('beforebegin',panel);paint();
 return Object.freeze({refreshMember,
  sync(nextReady,nextPlaying){nextReady=Boolean(nextReady);nextPlaying=Boolean(nextPlaying);if(nextReady===ready&&nextPlaying===playing)return;if(nextPlaying&&!playing){generation++;finalScore=null;if(!busy()){phase='idle';if(!diagnosticStatus)statusText='';receiptGeneration=null;receiptScore=null;}onReceiptStatus(receiptLabel()||'LOCAL PLAY ONLY');}ready=nextReady;playing=nextPlaying;paint();},
  finish(score){if(Number.isSafeInteger(score)&&score>=0){finalScore=score;playing=false;dismissed=false;paint();}},
  status(next,text,localScore,hasDiagnostic=false){
   if(next==='starting'){receiptGeneration=null;receiptScore=null;}
   if(next==='submitting'&&Number.isSafeInteger(localScore)&&localScore>=0){receiptGeneration=generation;receiptScore=localScore;}
   phase=next;diagnosticStatus=hasDiagnostic===true;statusText=text||'';onReceiptStatus(receiptLabel());paint();
  },
  reset(){generation++;ready=false;playing=false;finalScore=null;dismissed=false;phase='idle';if(!diagnosticStatus)statusText='';receiptGeneration=null;receiptScore=null;onReceiptStatus(receiptLabel()||'LOCAL PLAY ONLY');paint();},
  dispose(){if(disposed)return;disposed=true;authEpoch++;win?.removeEventListener?.('ccg:auth-changed',authChanged);win?.removeEventListener?.('focus',refreshMember);sourceName.removeEventListener('input',fromSource);name.removeEventListener('input',syncName);panel.remove();}
 });
}

/** Compact, persistent participation switch; no per-game name or compete input. */
export function createArenaAutomaticEntryPanel({doc,stage,phoneContainer=null,game,gameKey,win,participation,checkStatus,isCurrent=()=>true,onRankedWait=()=>{},onPreviousReceipt=()=>{},startHint='Press F1 to play.',fetchImpl,makeBestTransport=createArenaSupabaseTransport}){
 const panel=doc.createElement('section');panel.className='ccg-arena-entry';
 panel.setAttribute('data-ccg-arena-entry',game);
 const title=doc.createElement('h2'),message=doc.createElement('p'),status=doc.createElement('p'),toggle=doc.createElement('button'),login=doc.createElement('a'),register=doc.createElement('a'),guestControls=doc.createElement('div'),check=doc.createElement('button'),disclosure=doc.createElement('p');
 title.className='ccg-arena-entry__title';message.className='ccg-arena-entry__message';status.className='ccg-arena-entry__status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 toggle.type=check.type='button';toggle.className=check.className='ccg-arena-entry__secondary';
 login.href='/auth/login.html';login.target='_blank';login.rel='noopener';login.textContent='SIGN IN';login.className='ccg-arena-entry__secondary';
 register.href='/auth/register.html';register.target='_blank';register.rel='noopener';register.textContent=REGISTRATION_LINK_TEXT;register.className='ccg-arena-entry__primary';
 guestControls.className='ccg-arena-entry__controls';guestControls.append(register,login);
 disclosure.className='ccg-arena-entry__consent';disclosure.textContent='Enable automatic leaderboards once on this browser. Your CCG display name and qualifying score may be published. Community scores are not independently verified.';
 const bestLabel=doc.createElement('p');bestLabel.className='ccg-arena-entry__status';bestLabel.hidden=true;
 check.textContent='CHECK SCORE STATUS';panel.append(title,message,toggle,guestControls,disclosure,check,status,bestLabel);
 let phase='idle',playing=false,final=null,words='',disposed=false,runSequence=0,receiptSequence=null,receiptScore=null;
 let bestRevision=0,bestMember=null,best=null,bestEpoch=0,bestTransport=null,receiptMember=null,receiptBestBefore=null,newerBestRead=false;
 // A confirmed result can outlive its FIRE attempt. Use it only to
 // reject stale private reads, never as the displayed personal best.
 const retainsReplay=gameKey==='c64-dropzone'||gameKey==='c64-paradroid';
 let pendingBestFloor=0;
 // This is a display deadline only. A fresh FIRE still needs server admission.
 let rankedWait=null;
 function clearRankedWait(){
  if(!rankedWait)return;
  clearTimeout(rankedWait.timer);
  rankedWait=null;
  words='';
 }
 function updateRankedWait(wait){
  if(disposed||rankedWait!==wait||!isCurrent())return;
  // Account for sleep without extending a wait if the wall clock moves back.
  const elapsed=Math.max(0,Date.now()-wait.start,(win?.performance?.now?.()??0)-wait.tick);
  const left=Math.max(0,wait.duration-Math.floor(elapsed));
  wait.expired=!left;
  if(!left)words='PRESS FIRE TO RETRY RANKED PLAY';
  else{
   words=left<=30000?'RANKED LIMIT REACHED · TRY AGAIN SHORTLY':arenaRateLimitMessage(Math.ceil(left/1000));
   const next=left>60000?(left%60000||60000):left>30000?left-30000:left;
   wait.timer=setTimeout(()=>updateRankedWait(wait),next);
   wait.timer?.unref?.();
  }
  paint();onRankedWait(words);
 }
 const phoneMedia=win?.matchMedia?.("(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)");
 const mobileConsole=stage.closest?.('.ccg-c64-console');
 const mobileToggle=mobileConsole?.querySelector?.('[data-mobile-arena-toggle]');
 const close=doc.createElement('button');close.type='button';close.className='ccg-arena-entry__secondary';close.textContent='CLOSE';panel.append(close);
 // The cabinet owns SCORE state. Observe it rather than maintaining a second toggle.
 let inTouchPanel=false;
 const phoneExpanded=()=>mobileToggle?.getAttribute?.('aria-expanded')==='true';
 function paintVisibility(){
  // Keep one set of controls inside the scrolling SCORE sheet. As a
  // sibling the sheet covered the links, even when they were unhidden.
  const compact=Boolean(phoneMedia?.matches);
  if(phoneContainer&&compact!==inTouchPanel){
   inTouchPanel=compact;
   if(compact)phoneContainer.prepend(panel);
   else stage.insertAdjacentElement('beforebegin',panel);
  }
  const phone=inTouchPanel||compact;
  // A previous visit may have scrolled all the way down to rank ten.
  if(phone&&phoneExpanded()&&panel.hidden&&!login.hidden&&panel.parentElement){
   panel.parentElement.scrollTop=0;
  }
  panel.hidden=phone&&!phoneExpanded();
  close.hidden=!phone;
  if(panel.hidden)panel.style?.setProperty?.('display','none','important');
  else panel.style?.removeProperty?.('display');
  if(mobileToggle){
   if(login.hidden||phoneExpanded())mobileToggle.removeAttribute?.('aria-label');
   else mobileToggle.setAttribute('aria-label','Score · Register or sign in to join the leaderboard');
  }
 }
 function closePhone(){if((inTouchPanel||phoneMedia?.matches)&&phoneExpanded())mobileToggle?.click?.();paintVisibility();}
 const visibilityObserver=mobileToggle&&typeof win?.MutationObserver==='function'?new win.MutationObserver(paintVisibility):null;
 visibilityObserver?.observe(mobileToggle,{attributes:true,attributeFilter:['aria-expanded']});
 close.addEventListener('click',closePhone);phoneMedia?.addEventListener?.('change',paintVisibility);
 const profile=arenaScoreProfile(gameKey);
 function cancelBestRead(){bestEpoch++;bestTransport?.close();bestTransport=null;}
 function setBest(score,settledScore=null){best=profile&&Number.isSafeInteger(score)&&score>=profile.minScore&&score<=profile.maxScore?score:null;bestLabel.hidden=best===null;
  if(best!==null&&best>=pendingBestFloor)pendingBestFloor=0;
  if(stage.dispatchEvent && doc.defaultView?.Event){
   panel.ccgPersonalBest=best;
   stage.dispatchEvent(new doc.defaultView.Event('ccg-board-paint'));
  }
  const unchanged=best!==null&&Number.isSafeInteger(settledScore)&&(settledScore<best||(settledScore===best&&receiptBestBefore===best));bestLabel.textContent=best===null?'':'PERSONAL BEST · '+best.toLocaleString('en-GB')+' POINTS'+(unchanged?' · UNCHANGED BY THIS GAME':'');}
 const previousReceipt=text=>'PREVIOUS RANKED GAME · '+receiptScore.toLocaleString('en-GB')+' POINTS · '+text;
 function clearBest(){pendingBestFloor=0;bestRevision++;cancelBestRead();receiptMember=null;receiptBestBefore=null;setBest(null);}
 async function refreshBest(){
  if(disposed||!profile||!bestMember)return;
  const member=bestMember,epoch=++bestEpoch;
  bestTransport?.close();let transport;
  try{
   transport=makeBestTransport({enabled:true,win,profile,fetchImpl,paradroidAdmission:gameKey==='c64-paradroid'});
   if(!transport)return;bestTransport=transport;
   const result=await transport.personalBest({expectedMemberId:member});
   if(disposed||epoch!==bestEpoch||participation.getState().memberId!==member)return;
   // Starting a run cancels all earlier reads. A successful new focus
   // read can outlive the settlement read or return before it.
   if(Number.isSafeInteger(result?.score)&&result.score>=profile.minScore&&result.score<=profile.maxScore){
    // A stale snapshot cannot demote this member or veto the pending
    // private read. An accepted score is a lower bound, never a best source.
    if(result.score<pendingBestFloor||(best!==null&&result.score<best))return;
    if(receiptMember===member){
     if(['recorded','not-ranked'].includes(phase)&&Number.isSafeInteger(receiptScore)&&result.score<receiptScore)return;
     newerBestRead=true;
    }
    bestRevision++;
   }else if(retainsReplay&&best!==null){
    // Hide an unavailable best, but reject older snapshots for this member
    // until a private read confirms at least the last known best.
    pendingBestFloor=Math.max(pendingBestFloor,best);
   }
   // An unchanged focus refresh must preserve the last game's explanation.
   if(result?.score!==best)setBest(result?.score);
  }catch{}finally{transport?.close();if(bestTransport===transport)bestTransport=null;}
 }
 const busy=()=>['starting','booting','armed','running','submitting','settling-zero','submission-unknown'].includes(phase);
 function paint(){
  if(disposed)return;
  const p=participation.getState();const signed=Boolean(p.memberId);
  // The collapsed SCORE key shows the membership choice, never a receipt.
  panel.setAttribute('data-ccg-participation',p.mode==='ranked'&&signed?'enabled':p.mode==='checking'?'checking':p.mode==='guest'?'guest':'local');
  const member=p.memberId||null;if(member!==bestMember){clearBest();bestMember=member;void refreshBest();}
  title.textContent=final===null?game.toUpperCase()+' · HIGH SCORE ARENA':'GAME OVER · '+final.toLocaleString('en-GB')+' POINTS';
  message.textContent=p.mode==='checking'?'Checking CCG membership…':p.mode==='guest'?(final===null?GUEST_BEFORE_PLAY:GUEST_GAME_OVER):p.mode==='ranked'?'Signed in as '+p.displayName+' · '+startHint+' Scores submit automatically.':'Signed in as '+p.displayName+' · Local play only. Enable automatic leaderboards before starting your next game.';
  // FIRE cannot reserve another game while this result is unsettled.
  // Never give restart instructions for an older receipt during local play.
  if(retainsReplay&&p.mode==='ranked'&&receiptSequence===runSequence){
   if(['submitting','settling-zero','submission-unknown'].includes(phase)){
    message.textContent='Wait for the result before pressing FIRE again.';
   }else if(phase==='busy-cancelled'||phase==='cancelled'){
    message.textContent=gameKey==='c64-dropzone'
     ?'Release FIRE, then press it again at the title screen.'
     :'Release FIRE, then press it again at the briefing.';
   }
  }
  if(rankedWait&&!rankedWait.expired&&p.mode==='ranked')message.textContent='Ranked starts are temporarily limited. Turn off automatic leaderboards to play locally.';
  toggle.hidden=!signed;toggle.disabled=playing||busy();toggle.textContent=p.mode==='ranked'?'AUTOMATIC LEADERBOARDS: ON':'ENABLE AUTOMATIC LEADERBOARDS';toggle.setAttribute('aria-pressed',String(p.mode==='ranked'));
  login.hidden=p.mode!=='guest';guestControls.hidden=register.hidden=login.hidden;disclosure.hidden=!signed||p.mode==='ranked';check.hidden=phase!=='submission-unknown';status.textContent=words;paintVisibility();
 }
 const toggleClick=()=>{if(!toggle.disabled&&!toggle.hidden){participation.setEnabled(participation.getState().mode!=='ranked');paint();}};
 const focus=()=>{const member=bestMember;void participation.refresh().then(()=>{if(!disposed&&member===bestMember&&!busy()&&!bestTransport)void refreshBest();});};toggle.addEventListener('click',toggleClick);check.addEventListener('click',()=>{if(!check.hidden)checkStatus();});win?.addEventListener?.('focus',focus);
 stage.insertAdjacentElement('beforebegin',panel);paint();
 return Object.freeze({paint,clearRankedWait,get hasRankedWait(){return rankedWait!==null;},placeInTouchPanel(container){if(disposed)return;const next=Boolean(container);if(next===inTouchPanel)return;inTouchPanel=next;if(next)container.append(panel);else stage.insertAdjacentElement('beforebegin',panel);paintVisibility();},refreshMember:()=>participation.refresh(),
  // A completed game's read can outlive the next FIRE. Newer reads
  // and membership changes take priority. Never change the current notice.
  captureBest(){
   const member=receiptMember,revision=bestRevision;
   return score=>{
    if(disposed||!member||member!==bestMember||member!==participation.getState().memberId||
       revision!==bestRevision||!profile||!Number.isSafeInteger(score)||
       score<profile.minScore||score>profile.maxScore||score<pendingBestFloor||(best!==null&&score<=best))return;
    bestRevision++;setBest(score);
    if(receiptMember===member)receiptBestBefore=score;
   };
  },
  sync(_ready,nextPlaying){
   nextPlaying=Boolean(nextPlaying);
   if(nextPlaying===playing)return;
   if(nextPlaying){
    closePhone();final=null;
    // A local replay can start between the receipt and its private best read.
    // Move the notice immediately, even if the read never returns.
    if(receiptSequence===runSequence&&Number.isSafeInteger(receiptScore)&&words){
     words=previousReceipt(words);
     onPreviousReceipt(words);
    }
    runSequence++;setBest(best);
   }
   playing=nextPlaying;paint();
  },
  finish(score){if(Number.isSafeInteger(score)&&score>=0){final=score;playing=false;paint();}},
  status(next,text,localScore,personalBest,retryAfterSeconds){
   clearRankedWait();
   if(next==='starting'){
    receiptSequence=null;receiptScore=null;newerBestRead=false;
    receiptMember=bestMember;receiptBestBefore=best;cancelBestRead();setBest(best);
   }
   if(['local-only','closed'].includes(next)){
    receiptSequence=null;receiptScore=null;receiptMember=null;receiptBestBefore=null;setBest(best);
   }
   if(['submitting','settling-zero'].includes(next)){
    receiptSequence=runSequence;receiptScore=localScore;
   }
   const previous=receiptSequence!==null&&receiptSequence!==runSequence;
   const accepted=['recorded','not-ranked'].includes(next)&&receiptMember&&receiptMember===bestMember&&
      receiptMember===participation.getState().memberId&&profile&&Number.isSafeInteger(localScore)&&
      localScore>=profile.minScore&&localScore<=profile.maxScore;
   if(retainsReplay&&accepted&&receiptScore===localScore&&(best===null||localScore>best)){
    pendingBestFloor=Math.max(pendingBestFloor,localScore);
   }
   if(accepted&&Number.isSafeInteger(personalBest)&&personalBest>=pendingBestFloor&&
      personalBest<=profile.maxScore&&localScore<=personalBest&&
      (best===null||personalBest>=best)&&(!newerBestRead||best===personalBest)){
    // The member still owns this best. Only its originating game owns the explanation.
    bestRevision++;setBest(personalBest,previous?null:localScore);
   }
   phase=next;words=next==='not-ranked'?'SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED':text||'';
   if(previous&&Number.isSafeInteger(localScore)&&Number.isSafeInteger(receiptScore))words=previousReceipt(words);
   if(next==='local-only'&&retainsReplay&&arenaRateLimitMessage(retryAfterSeconds)){
    rankedWait={start:Date.now(),tick:win?.performance?.now?.()??0,duration:retryAfterSeconds*1000,timer:null,expired:false};
    updateRankedWait(rankedWait);
   }else paint();
   return words;
  },
  reset(){clearRankedWait();phase='idle';playing=false;final=null;words='';runSequence=0;receiptSequence=null;receiptScore=null;receiptMember=null;receiptBestBefore=null;setBest(best);paint();},dispose(){if(disposed)return;disposed=true;clearRankedWait();close.removeEventListener('click',closePhone);visibilityObserver?.disconnect();mobileToggle?.removeAttribute?.('aria-label');phoneMedia?.removeEventListener?.('change',paintVisibility);clearBest();bestMember=null;win?.removeEventListener?.('focus',focus);toggle.removeEventListener('click',toggleClick);panel.remove();}});
}
