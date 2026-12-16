/** Presentation only. All ranked admission remains in the existing host.
 * Registration is paused on the current site; link to the real status page.
 * Do not adopt a previous local score or start a receipt on auth change.
 */
export function createArenaEntryPanel({doc,stage,game,win,sourceName,start,canStart,casualHint,rankedHint,checkStatus,cancelRanked,onReceiptStatus=()=>{}}){
 const panel=doc.createElement('section');panel.className='ccg-arena-entry';panel.setAttribute('data-ccg-arena-entry',game);panel.setAttribute('aria-label',game+' high score arena play options');
 const title=doc.createElement('h2'),message=doc.createElement('p'),status=doc.createElement('p'),controls=doc.createElement('div');
 title.className='ccg-arena-entry__title';message.className='ccg-arena-entry__message';status.className='ccg-arena-entry__status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');controls.className='ccg-arena-entry__controls';
 const name=doc.createElement('input');name.type='text';name.maxLength=128;name.placeholder='Your CCG display name';name.setAttribute('aria-label','CCG display name to publish');name.className='ccg-arena-entry__name';
 const compete=doc.createElement('button');compete.type='button';compete.className='ccg-arena-entry__primary';compete.textContent='PLAY & COMPETE';compete.disabled=true;
 const login=doc.createElement('a');login.href='/auth/login.html';login.target='_blank';login.rel='noopener';login.className='ccg-arena-entry__primary';login.textContent='SIGN IN TO COMPETE';
 const register=doc.createElement('a');register.href='/auth/register.html';register.target='_blank';register.rel='noopener';register.className='ccg-arena-entry__secondary';register.textContent='REGISTRATION UPDATE';
 const casual=doc.createElement('button');casual.type='button';casual.className='ccg-arena-entry__secondary';casual.textContent='JUST PLAY';
 const consent=doc.createElement('p');consent.className='ccg-arena-entry__consent';consent.textContent='Play & compete consents to publishing your CCG display name and qualifying score. Community scores are not independently verified.';
 const check=doc.createElement('button');check.type='button';check.className='ccg-arena-entry__primary';check.textContent='CHECK SCORE STATUS';check.hidden=true;
 const cancel=doc.createElement('button');cancel.type='button';cancel.className='ccg-arena-entry__secondary';cancel.textContent='CANCEL RANKED START';cancel.hidden=true;
 controls.append(name,compete,login,register,casual,check,cancel);panel.append(title,message,controls,consent,status);
 let disposed=false,authEpoch=0,member=null,ready=false,playing=false,dismissed=false,finalScore=null,phase='idle',statusText='',generation=0,receiptGeneration=null,receiptScore=null,diagnosticStatus=false;
 const busy=()=>['starting','booting','armed','running','submitting','submission-unknown'].includes(phase);
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 const receiptLabel=()=>receiptGeneration!==null&&receiptGeneration!==generation&&statusText?'PREVIOUS RANKED GAME · '+receiptScore.toLocaleString('en-GB')+' POINTS · '+statusText:statusText;
 function paint(){
  if(disposed)return;
  const final=finalScore!==null,available=ready&&!playing&&!busy();
  const sameReceipt=final&&receiptGeneration===generation&&receiptScore===finalScore;
  panel.hidden=dismissed&&!final&&!busy();
  panel.setAttribute('data-ccg-arena-playing',String(playing&&!final));
  set(title,final?'GAME OVER · '+game.toUpperCase()+' · '+finalScore.toLocaleString('en-GB')+' POINTS':game.toUpperCase()+' · HIGH SCORE ARENA');
  set(message,sameReceipt&&phase==='recorded'?'Your score is saved. See the Community Top 5 below.':sameReceipt&&phase==='submission-unknown'?'Check score status before starting another game.':sameReceipt&&phase==='not-ranked'?'Your score was received but did not improve the Community Top 5. Only your best qualifying score can appear on the board.':sameReceipt&&phase==='review-required'?'Your score was not recorded. Contact the site administrator.':sameReceipt&&phase==='submitting'?'Your qualifying score is being checked.':sameReceipt&&['busy-cancelled','expired','cancelled','status-window-ended'].includes(phase)?'This score was not confirmed as saved. Start a fresh game to compete again.':final?(member===true?'Compete on your next fresh game. Local games cannot be submitted afterwards.':'Sign in to compete on your next game. This local score cannot be submitted afterwards.'):member===true?'Choose Play & Compete for each leaderboard attempt. Just Play is local only.':member===false?'Sign in with your CCG membership to compete. New registrations are currently paused.':'Checking CCG membership…');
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
