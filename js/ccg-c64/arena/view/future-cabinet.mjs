// Exact-media local cabinets. Paradroid's ranked bridge remains explicitly default-off.
import {renderArenaCompactRows} from './arena-board.mjs?ccg_rev=20261220_rate_limit_v4';
import {createLocalScoreReader} from "./future-local-score.mjs?ccg_rev=20261221_aztec_stage7_candidate_v1";
import {createLocalDiskBootController,LOCAL_AZTEC_DISK_SHA256} from '../../core/media/local-disk-boot.mjs?ccg_rev=20261226_aztec_owner_d64_local_v2';
const localAztecDiskProfile=Object.freeze({key:'aztec-challenge',title:'Aztec Challenge',sha256:LOCAL_AZTEC_DISK_SHA256,localOnly:true});
const profiles = Object.freeze([
  Object.freeze({ key:'aztec-challenge', title:'Aztec Challenge', sha256:'5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795' }),
  Object.freeze({ key:'paradroid', title:'Paradroid', sha256:'996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8' })
]);
export function getFutureCabinetProfile(entry) {
  return profiles.find(p => entry && entry.id === `owner-crt-more-${p.key}` &&
    entry.title === p.title && entry.format === 'crt' && entry.filename === `${p.key}.crt` &&
    entry.url === `/emulator/c64/media/cartridge-replacements/${p.key}.crt` &&
    entry.bytes === 65728 && entry.sha256 === p.sha256 && entry.approved === true) ?? null;
}
export async function verifyFutureCabinetMedia(entry, bytes, subtle=globalThis.crypto?.subtle) {
  const profile=getFutureCabinetProfile(entry);
  if (!profile || !(bytes instanceof Uint8Array) || bytes.byteLength !== entry.bytes || !subtle) return null;
  try {
    const digest=await subtle.digest('SHA-256',bytes);
    const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    return hex===profile.sha256 ? profile : null;
  } catch { return null; }
}
const STYLE='/resources/css/ccg-high-score-arena-future-cabinets.css?ccg_rev=20261229_community_arena_v1';
function loadStyle(doc){
  const link=doc.createElement('link'); link.rel='stylesheet'; link.href=STYLE;
  return new Promise(resolve=>{
    link.onload=()=>{link.onload=null;link.onerror=null;resolve(link);};
    link.onerror=()=>{link.remove();resolve(null);};
    doc.head.append(link);
  });
}
export async function mountFutureCabinet({entry,bytes,localDisk=false,stage,isCurrent,subtle=globalThis.crypto?.subtle,doc=stage?.ownerDocument,load=loadStyle,getMachine=()=>null,rankedEnabled=false,aztecRankedEnabled=false,aztecFreshMachine=false,aztecPilotEnabled=false,
  loadPilot=()=>import('../client/arena-supabase-transport.mjs?ccg_rev=20261229_community_arena_v1'),
  loadRanked=()=>import('../games/paradroid/ranked-cabinet.mjs?ccg_rev=20261229_community_arena_v1'),
  loadAztecRanked=()=>import('../games/aztec-challenge/ranked-cabinet.mjs?ccg_rev=20261229_community_arena_v1')}) {
  if (!stage || !doc || typeof isCurrent!=='function' || !isCurrent()) return null;
  // A local upload has no catalogue/ranked identity. Re-verify the exact disk
  // even when the normal loader has already qualified its boot sequence.
  const profile=localDisk===true
    ? (entry==null&&await createLocalDiskBootController({subtle}).verify({type:'d64',freshBoot:true,bytes})?localAztecDiskProfile:null)
    : await verifyFutureCabinetMedia(entry,bytes,subtle);
  if (!profile || !isCurrent()) return null;
  const aztec=profile.key==='aztec-challenge'
    ?(await import('../games/aztec-challenge/local-attempt.mjs?ccg_rev=20261226_aztec_owner_d64_local_v2')).createAztecLocalAttempt(profile.localOnly?{localDiagnosticMediaSha256:profile.sha256}:undefined)
    :null;
  if(!isCurrent())return null;
  const link=await load(doc);
  if (!link) return null;
  if (!isCurrent() || stage.hasAttribute('data-ccg-arena-frame')) {link.remove();return null;}
  stage.setAttribute('data-ccg-arena-frame',profile.key);
  const reader=createLocalScoreReader(profile.key);
  const panel=doc.createElement('div');
  panel.className='ccg-future-local-score';
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label',profile.title+' local score');
  const label=doc.createElement('span'),value=doc.createElement('strong');
  const status=doc.createElement('small');
  label.textContent='CURRENT SCORE';value.textContent='—';status.textContent='WAITING FOR SCORE';
  panel.append(label,value,status);
  const board=doc.createElement('div');board.className='ccg-future-local-board';
  const closedNote=profile.localOnly?'LOCAL DISK · SCORING CLOSED':'SCORING CLOSED';
  renderArenaCompactRows(doc,board,null,{closedNote});
  stage.append(panel,board);
  // Both games expose a complete accessible Top 10 below desktop play,
  // or in the on-demand SCORE panel during immersive touch play.
  // The expanded Aztec display uses the same ten-row renderer; closed
  // competition stays explicitly labelled and never loads a ranked bridge.
  const lowerBoard=doc.createElement('section');
  lowerBoard.className='ccg-future-board-below ccg-arena-board ccg-arena-board--community';
  lowerBoard.setAttribute('aria-label',profile.title+' leaderboard');
  stage.insertAdjacentElement('afterend',lowerBoard);
  renderArenaCompactRows(doc,lowerBoard,null,{closedNote,full:true});
  const mobileConsole=stage.closest?.('.ccg-c64-console');
  const mobileToggle=mobileConsole?.querySelector('[data-mobile-arena-toggle]');
  const touchMedia=doc.defaultView?.matchMedia?.('(pointer: coarse)');
  const phoneMedia=doc.defaultView?.matchMedia?.('(pointer: coarse) and (max-width: 760px), (pointer: coarse) and (max-height: 599px)');
  let disposed=false,last=null,retained=null,lastText='',ranked=null,pilot=null;
  let phonePanel=null,phoneLabel=null,phoneValue=null,phoneStatus=null,phoneBoard=null,phoneOpen=false;
  if(mobileToggle&&touchMedia){
    phonePanel=doc.createElement('section');
    phonePanel.id='ccg-mobile-arena-panel';phonePanel.className='ccg-future-phone-score';phonePanel.hidden=true;
    phonePanel.setAttribute('aria-label',profile.title+' score and leaderboard status');
    const title=doc.createElement('h2');title.textContent=profile.title;
    phoneLabel=doc.createElement('span');phoneLabel.textContent=label.textContent;
    phoneValue=doc.createElement('strong');phoneValue.textContent=value.textContent;
    phoneStatus=doc.createElement('small');phoneStatus.textContent=status.textContent;
    phoneBoard=doc.createElement('div');phoneBoard.className='ccg-arena-board ccg-arena-board--community';renderArenaCompactRows(doc,phoneBoard,null,{closedNote,full:true});
    phonePanel.append(title,phoneLabel,phoneValue,phoneStatus,phoneBoard);
    stage.append(phonePanel);
  }
  function setPhoneOpen(requested){
    if(!phonePanel)return;
    const available=touchMedia.matches&&mobileConsole.classList.contains('is-mobile-playing');
    ranked?.syncMobileVisibility?.(available);
    phoneOpen=Boolean(requested&&available);
    phonePanel.hidden=!phoneOpen;
    mobileToggle.hidden=!available;
    mobileToggle.setAttribute('aria-expanded',String(phoneOpen));
    mobileToggle.textContent=phoneOpen?'CLOSE SCORE':'SCORE';
  }
  const onPhoneToggle=()=>setPhoneOpen(!phoneOpen);
  const onPhoneChange=()=>setPhoneOpen(false);
  if(phonePanel){
    mobileToggle.addEventListener('click',onPhoneToggle);
    touchMedia.addEventListener?.('change',onPhoneChange);
    phoneMedia?.addEventListener?.('change',onPhoneChange);
    setPhoneOpen(false);
  }
  const win=doc.defaultView;
  const pilotRequested=profile.key==='paradroid'&&rankedEnabled!==true&&win?.CCG_ARENA_TOP5_ENABLED===true&&new URLSearchParams(win.location?.search||'').get('arena-pilot')==='1';
  if(profile.key==='paradroid'&&(rankedEnabled===true||pilotRequested)&&win?.location?.origin==='https://www.cheekycommodoregamer.co.uk'){
    try{
      if(!win.CCG_SUPABASE_URL)await import('../../../ccg-supabase-config.js');
      if(!win.ccgSupabase?.getClient)await import('../../../ccg-supabase-client.js');
      if(pilotRequested){
        const {openArenaHostedPilot}=await loadPilot();
        pilot=await openArenaHostedPilot({win,gameKey:'c64-paradroid',isCurrent:()=>!disposed&&isCurrent(),onRevoked:()=>{
          if(disposed)return;ranked?.dispose();ranked=null;
          for(const target of [board,phoneBoard,lowerBoard])renderArenaCompactRows(doc,target,null,{closedNote:'PRIVATE ACCESS ENDED',full:target!==board});
          stage.removeAttribute('data-ccg-arena-result');status.textContent='LOCAL · NOT SUBMITTED';if(phoneStatus)phoneStatus.textContent=status.textContent;lastText='';
        }});
      }
      if(isCurrent()&&(rankedEnabled===true||pilot?.active===true)){
        const {mountParadroidRankedCabinet}=await loadRanked();
        if(isCurrent()&&(rankedEnabled===true||pilot?.active===true))ranked=mountParadroidRankedCabinet({
          doc,stage,board,phoneBoard,lowerBoard,phonePanel,mediaVerified:true,
          ...(pilot?{pilot:true,makeTransport:pilot.makeTransport}:{}),
          isCurrent:()=>!disposed&&isCurrent()&&(!pilot||pilot.active),
          // Reuse the most recent display and its receipt ownership checks.
          // Never advance the observer to refresh the desktop and phone labels.
          onScoreChange(){if(ranked&&retained)show(retained);}
        });
      }
      if(!ranked){pilot?.dispose();pilot=null;}
    }catch(error){pilot?.dispose();pilot=null;console.warn('[ccg-arena] Paradroid ranked bridge unavailable',error);}
  }
  // Aztec public and private admission are separate, explicit release flags.
  // A query alone, wrong media, restore, reset or another game's flag cannot admit it.
  const aztecPilotRequested=!profile.localOnly&&profile.key==='aztec-challenge'&&aztecRankedEnabled!==true&&
    aztecPilotEnabled===true&&aztecFreshMachine===true&&win?.CCG_ARENA_TOP5_ENABLED===true&&
    win.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED===true&&new URLSearchParams(win.location?.search||'').get('arena-pilot')==='1';
  if(!profile.localOnly&&profile.key==='aztec-challenge'&&(aztecRankedEnabled===true||aztecPilotRequested)&&aztecFreshMachine===true&&
      win?.location?.origin==='https://www.cheekycommodoregamer.co.uk'){
    const fresh=getMachine();
    try{
      if(fresh){
        if(!win.CCG_SUPABASE_URL)await import('../../../ccg-supabase-config.js');
        if(!win.ccgSupabase?.getClient)await import('../../../ccg-supabase-client.js');
        if(aztecPilotRequested){
          const {openArenaHostedPilot}=await loadPilot();
          pilot=await openArenaHostedPilot({win,gameKey:'c64-aztec-challenge',aztecPilotAdmission:true,
            isCurrent:()=>!disposed&&isCurrent()&&getMachine()===fresh,onRevoked:()=>{
              if(disposed)return;ranked?.dispose();ranked=null;
              for(const target of [board,phoneBoard,lowerBoard])renderArenaCompactRows(doc,target,null,{closedNote:'PRIVATE ACCESS ENDED',full:target!==board});
              stage.removeAttribute('data-ccg-arena-result');status.textContent='LOCAL · NOT SUBMITTED';if(phoneStatus)phoneStatus.textContent=status.textContent;lastText='';
            }});
        }
        if(isCurrent()&&getMachine()===fresh&&(aztecRankedEnabled===true||pilot?.active===true)){
          const {mountAztecRankedCabinetCandidate}=await loadAztecRanked();
          if(isCurrent()&&getMachine()===fresh&&(aztecRankedEnabled===true||pilot?.active===true))
            ranked=mountAztecRankedCabinetCandidate({doc,stage,board,phoneBoard,lowerBoard,phonePanel,
              aztecAdmission:true,mediaVerified:true,freshMachine:true,getMachine,
              ...(pilot?{pilot:true,makeTransport:pilot.makeTransport}:{}),
              isCurrent:()=>!disposed&&isCurrent()&&getMachine()===fresh&&(!pilot||pilot.active)});
        }
        if(!ranked){pilot?.dispose();pilot=null;}
      }
    }catch(error){ranked?.dispose();ranked=null;pilot?.dispose();pilot=null;console.warn('[ccg-arena] Aztec ranked bridge unavailable',error);}
  }
  setPhoneOpen(phoneOpen);
  if((pilotRequested||aztecPilotRequested)&&!ranked){
    const note='PRIVATE TEST NOT ACTIVE · SIGN IN AND REOPEN TEST LINK';
    for(const target of [board,phoneBoard,lowerBoard])renderArenaCompactRows(doc,target,null,{closedNote:target===board?'PRIVATE TEST INACTIVE':note,full:target!==board});
  }
  let firstFailure=null,formattedScore=null,formattedValue='—';
  function show(observation){
    let name='CURRENT SCORE',score='—',note='WAITING FOR SCORE';
    if(observation){
      if(observation.kind==='scorecard'||observation.kind==='live-ram'){
        name=observation.selectedPlayers===2?'PLAYER 1 / PLAYER 2':observation.kind==='live-ram'?'CURRENT SCORE':'LAST SCORECARD';
        score=observation.players.map(p=>p.score.toLocaleString('en-GB')).join(' / ');
        note='LOCAL · NOT SUBMITTED';
      }else{
        name=observation.terminalDisplayStable?'GAME OVER SCORE':'DISPLAYED SCORE';
        if(formattedScore!==observation.score){formattedScore=observation.score;formattedValue=observation.score.toLocaleString('en-GB');}
        score=formattedValue;
        note='LOCAL · NOT SUBMITTED';
      }
      if(!last || last.stableFrames<2)note='LAST READ · NOT SUBMITTED';
      // A retained local number is not proof of receipt. Only a matching
      // qualified ranked result may override the local-only label.
      if(last===observation)note=ranked?.scoreNote?.(observation)??note;
      if(last?.score===observation.score&&ranked?.isReceiptFinal?.(last)){
        name='GAME OVER SCORE';note=ranked.scoreNote(last)??note;
      }
    }
    // Keep closed play explicit before the first FIRE and after the HUD fades.
    if(profile.key==='paradroid'&&!ranked&&!pilotRequested){
      note=rankedEnabled?'SCORING UNAVAILABLE · LOCAL ONLY':'SCORING CLOSED · LOCAL ONLY';
    }
    if(firstFailure){
      // The cartridge permits continuation after five losses. Its later
      // scorecard is not the settled competition result. Freeze the main
      // result as well as the status, including the mirrored phone panel.
      name='FIRST FINAL SCORE';score=firstFailure.score.toLocaleString('en-GB');
      note=ranked?.scoreNoteForFirstFailure?.(firstFailure)??('FIRST FINAL · '+score+' · NOT SUBMITTED');
    }
    const text=[name,score,note].join('|');
    if(text!==lastText){label.textContent=name;value.textContent=score;status.textContent=note;if(phonePanel){phoneLabel.textContent=name;phoneValue.textContent=score;phoneStatus.textContent=note;}lastText=text;}
  }
  show(null);
  return Object.freeze({filterNativeFire:ranked?byte=>ranked?.filterNativeFire(byte)??byte:null,syncMobileVisibility(){if(!disposed)setPhoneOpen(phoneOpen);},observe(ram,frameMeta){
    if(disposed||!isCurrent())return;
    const machine=getMachine();
    if(!machine||machine.mem?.ram!==ram||!machine.vic2?.regs||!Number.isInteger(machine.cia2?.vicBank))return;
    const regs=machine.vic2.regs;
    const screenBase=(machine.cia2.vicBank+(((regs[0x18]>>>4)&15)*1024))&65535;
    const vic={d011:regs[0x11],d016:regs[0x16],d018:regs[0x18]};
    const sample={ram,screenBase,vic,ran:frameMeta?.ran};
    const observation=reader.observe(sample);
    if(aztec)firstFailure=aztec.observe(sample,observation);
    void ranked?.observe({observation,ram,screenBase,vic,meta:frameMeta,firstFailure});
    last=observation;
    if(observation?.stableFrames>=2)retained=observation;
    show(retained);
  },dispose(){
    if(disposed)return; pilot?.dispose({cancelUnfinished:true});disposed=true;ranked?.dispose();ranked=null;reader.reset();panel.remove();board.remove();lowerBoard?.remove();
    if(phonePanel){
      setPhoneOpen(false);mobileToggle.hidden=true;
      mobileToggle.removeEventListener('click',onPhoneToggle);
      touchMedia.removeEventListener?.('change',onPhoneChange);
      phoneMedia?.removeEventListener?.('change',onPhoneChange);
      phonePanel.remove();
    }
    if(stage.getAttribute('data-ccg-arena-frame')===profile.key)stage.removeAttribute('data-ccg-arena-frame');
    link.remove();
  }});
}
