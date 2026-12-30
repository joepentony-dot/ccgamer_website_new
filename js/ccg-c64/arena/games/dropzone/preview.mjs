import {createArenaCabinetBoard} from "../../view/arena-cabinet-board.mjs?ccg_rev=20261220_rate_limit_v4";
import {createArenaBoardRefresh} from "../../view/arena-board-refresh.mjs?ccg_rev=20261220_rate_limit_v4";
import {createArenaCabinetScore} from "../../view/arena-cabinet-score.mjs?ccg_rev=20261211_arena_terminal_v9";
/**
 * Dropzone CRT-only high-score Arena VISUAL stage.
 * The original CRT HUD reader and GAME OVER detector are retained.
 * Community scores are not independently replay-verified.
 */
import {renderArenaBoard,normaliseArenaBoard} from "../../view/arena-board.mjs?ccg_rev=20261220_rate_limit_v4";
import {DropzoneLocalRunObserver} from "./run-observer.mjs?ccg_rev=20261216_zero_replay_v1";
import {createDropzoneTop5Host,COMMUNITY_BOARD_LABEL} from "../../client/arena-top5-dropzone-host.mjs?ccg_rev=20261230_arena_controls_v1";
import {createArenaAutomaticEntryPanel} from "../../view/arena-entry-panel.mjs?ccg_rev=20261230_arena_controls_v1";
import {createArenaNativeStartGate} from "../../client/arena-native-start-gate.mjs";
import {createArenaNativeFireGate} from "../../client/arena-native-fire-gate.mjs?ccg_rev=20261220_rate_limit_v4";
import {createArenaParticipation} from "../../client/arena-participation.mjs?ccg_rev=20261230_arena_controls_v1";
const GAME_KEY="c64-dropzone";
function hasRestartLegend(ram,screenBase){
  if(screenBase!==0xf000)return false;
  function matches(offset,text){
    for(let i=0;i<text.length;i++)if(ram[offset+i]!==text.charCodeAt(i))return false;
    return true;
  }
  return matches(0xf234,"man")&&matches(0xf2d2,"planter")&&matches(0xf372,"android");
}

export const DROPZONE_CRT=Object.freeze({
  id:"owner-crt-more-dropzone",title:"Dropzone",format:"crt",filename:"dropzone.crt",
  bytes:82144,sha256:"0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7",
  url:"/emulator/c64/media/cartridge-replacements/dropzone.crt"
});
const CSS_URL = "/resources/css/ccg-high-score-arena-dropzone.css?ccg_rev=20261230_arena_controls_v1";

export async function verifyDropzoneMedia(entry, bytes, subtle=globalThis.crypto?.subtle) {
  if (!entry || !bytes || !(bytes instanceof Uint8Array) ||
      !subtle || typeof subtle.digest !== "function" ||
      entry.approved !== true || bytes.length !== DROPZONE_CRT.bytes ||
      Object.entries(DROPZONE_CRT).some(([key,value])=>entry[key]!==value))
    return false;
  try {
    const result = await subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(result),
      byte=>byte.toString(16).padStart(2,"0")).join("");
    return hash===DROPZONE_CRT.sha256;
  } catch { return false; }
}

export async function mountDropzoneArenaPreview({
  entry,bytes,stage,doc=globalThis.document,subtle,
  getMachine=()=>null,isCurrent=()=>true,websiteOrigin="",scoreQuery="",scoreFetchImpl=globalThis.fetch,
  loadPilot=()=>import("../../client/arena-supabase-transport.mjs?ccg_rev=20261230_arena_controls_v1")
}={}) {
  if (!stage || !doc?.createElement || !doc.head ||
      !(await verifyDropzoneMedia(entry,bytes,subtle??globalThis.crypto?.subtle)) ||
      !isCurrent()) return null;
  const win=doc.defaultView;
  const publicScoring=win?.CCG_ARENA_TOP5_ENABLED===true &&
    win.CCG_ARENA_TOP5_DROPZONE_ENABLED===true &&
    websiteOrigin==="https://www.cheekycommodoregamer.co.uk" && win.location?.origin===websiteOrigin;
  let pilot=null,revokePilot=()=>{};
  const pilotRequested=!publicScoring&&win?.CCG_ARENA_TOP5_ENABLED===true&&websiteOrigin==="https://www.cheekycommodoregamer.co.uk"&&win.location?.origin===websiteOrigin&&new URLSearchParams(win.location.search||"").get("arena-pilot")==="1";
  if(pilotRequested){
    try{
      if(!win.CCG_SUPABASE_URL)await import("../../../../ccg-supabase-config.js");
      if(!win.ccgSupabase?.getClient)await import("../../../../ccg-supabase-client.js");
      const {openArenaHostedPilot}=await loadPilot();
      pilot=await openArenaHostedPilot({win,gameKey:GAME_KEY,fetchImpl:scoreFetchImpl,isCurrent,onRevoked:()=>revokePilot()});
    }catch{}
    if(!isCurrent()){pilot?.dispose();return null;}
  }
  const scoreRequested=publicScoring||pilot?.active===true;
  const stylesheet=doc.createElement("link");
  stylesheet.rel="stylesheet";
  stylesheet.href=CSS_URL;
  stylesheet.setAttribute("data-ccg-arena-style","dropzone");
  const phoneMedia=doc.defaultView?.matchMedia?.(
    "(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)");
  let styleReady=false;

  const section=doc.createElement("section");
  section.hidden=Boolean(phoneMedia?.matches);
  section.id="ccg-mobile-arena-panel";
  section.className="ccg-arena-preview";
  section.setAttribute("data-ccg-arena-preview","dropzone");
  section.setAttribute("data-ccg-arena-mobile-status","compact");
  section.setAttribute("aria-label","Dropzone High Score Arena preview");
  if(scoreRequested)section.setAttribute("data-ccg-arena-online","requested");

  const intro=doc.createElement("div");
  intro.className="ccg-arena-preview__intro";
  const title=doc.createElement("h2");
  title.textContent=scoreRequested?"DROPZONE · COMMUNITY SCORES":"DROPZONE · HIGH SCORE ARENA";
  const notice=doc.createElement("p");
  notice.textContent=scoreRequested
    ?COMMUNITY_BOARD_LABEL
    :pilotRequested?"PRIVATE TEST NOT ACTIVE · SIGN IN AND REOPEN TEST LINK":"DROPZONE CRT · SCORE SUBMISSIONS DISABLED";
  intro.append(title,notice);

  const startHint=doc.createElement("p");
  startHint.className="ccg-arena-preview__start";
  startHint.textContent="JOYSTICK PORT 2 · PLAY THE ORIGINAL GAME";

  const modes=doc.createElement("div");
  modes.className="ccg-arena-preview__modes";
  modes.setAttribute("role","group");
  modes.setAttribute("aria-label","Leaderboard view");
  const alltime=doc.createElement("button");
  alltime.type="button";alltime.textContent="TOP 10";alltime.setAttribute("aria-pressed","true");
  // The feature-on entry panel is the sole normal play/sign-in control surface.
  if(!scoreRequested)modes.append(alltime);else modes.hidden=true;
  let nameInput=null,rankedStart=null,statusCheck=null,cancel=null;
  if(scoreRequested){
    // Detached name/ready state is shared with the prominent entry panel.
    nameInput=doc.createElement("input");nameInput.type="text";nameInput.maxLength=128;nameInput.placeholder="CCG display name";nameInput.setAttribute("aria-label","Website display name to publish");
    rankedStart=doc.createElement("button");rankedStart.type="button";rankedStart.textContent="PLAY & COMPETE";rankedStart.disabled=true;
    cancel=doc.createElement("button");cancel.type="button";cancel.textContent="CANCEL RANKED START";cancel.hidden=true;
    statusCheck=doc.createElement("button");statusCheck.type="button";statusCheck.textContent="CHECK SCORE STATUS";statusCheck.hidden=true;
    // Only exceptional recovery remains available under the game (including mobile SCORE).
    modes.append(cancel,statusCheck);
  }

  const display=doc.createElement("div");
  display.className="ccg-arena-preview__display";
  const board=doc.createElement("div");
  board.className="ccg-arena-preview__board";
  const run=doc.createElement("div");
  run.className="ccg-arena-preview__run";
  const score=doc.createElement("strong");
  score.textContent="—";
  score.setAttribute("aria-label","Local Dropzone HUD score pending");
  const hint=doc.createElement("p");
  hint.textContent="LOCAL HUD SCORE · UNVERIFIED · NO RANKED SUBMISSIONS";
  run.append(score,hint);
  const cabinet=createArenaCabinetScore({doc,stage,source:score});
  const cabinetBoard=createArenaCabinetBoard({doc,stage,online:scoreRequested,privateBoard:Boolean(pilot)});
  const remoteHint=doc.createElement("p");
  remoteHint.className="ccg-arena-preview__submission";
  remoteHint.setAttribute("role","status");remoteHint.setAttribute("aria-live","polite");
  const diagnosticButton=doc.createElement("button");diagnosticButton.type="button";diagnosticButton.textContent="CHECK RUN DIAGNOSTIC";diagnosticButton.hidden=true;
  const diagnosticHint=doc.createElement("p");diagnosticHint.setAttribute("role","status");diagnosticHint.hidden=true;
  if(scoreRequested){remoteHint.textContent="SIGN IN AND ENABLE AUTOMATIC LEADERBOARDS ONCE";run.append(remoteHint,diagnosticButton,diagnosticHint);}
  display.append(board,run);
  section.append(intro,startHint,modes,display);

  stage.setAttribute("data-ccg-arena-frame","dropzone");
  stage.insertAdjacentElement("afterend",section);
  const mobileConsole=stage.closest?.(".ccg-c64-console");
  const mobileToggle=mobileConsole?.querySelector?.("[data-mobile-arena-toggle]");
  const setOpen=requested=>{
    const phone=Boolean(phoneMedia?.matches);
    const open=Boolean(requested && (!phone ||
      (styleReady && mobileConsole?.classList?.contains?.("is-mobile-playing"))));
    section.hidden=phone && !open;
    section.classList.toggle("is-mobile-open",open);
    section.setAttribute("data-ccg-arena-mobile-status",open?"expanded":"compact");
    mobileConsole?.classList?.toggle("ccg-arena-mobile-open",open);
    mobileToggle?.setAttribute("aria-expanded",String(open));
    if (mobileToggle) mobileToggle.textContent=open?"CLOSE SCORE":"SCORE";
  };
  const onToggle=()=>setOpen(!section.classList.contains("is-mobile-open"));
  const syncPhoneToggle=()=>{if(mobileToggle)mobileToggle.hidden=Boolean(phoneMedia?.matches&&!styleReady);};
  const onPhoneChange=()=>{setOpen(false);syncPhoneToggle();};
  const onStyleLoad=()=>{styleReady=true;cabinet.reveal();cabinetBoard.reveal();syncPhoneToggle();};
  stylesheet.addEventListener("load",onStyleLoad);
  phoneMedia?.addEventListener?.("change",onPhoneChange);
  setOpen(false);
  syncPhoneToggle();
  mobileToggle?.addEventListener("click",onToggle);
  doc.head.append(stylesheet);
  let awaitingTitle=false,titleReady=false,everPlayed=false,earlyHintShown=false;
  let disposed=false,lastScore=null,lastPhase="inactive",top5=null,entryPanel=null,statusRevision=0,participation=null,nativeGate=null,fireGate=null,latest=null,nativeStartRevision=0;
  const localRun=new DropzoneLocalRunObserver();
  const expected={community:true,gameKey:GAME_KEY,board:"alltime",challengeSlug:null,maxScore:9999999};
  // Device clock changes must neither lock out refresh nor bypass its cooldown.
  const boardRefresh=scoreRequested?createArenaBoardRefresh({doc,now:()=>performance.now(),read:()=>top5?.readBoard(),isCurrent:()=>!disposed&&Boolean(top5)&&isCurrent(),automatic:true}):null;
  const showRows=rows=>{
    if(disposed||!isCurrent()||(pilot&&!pilot.active&&rows!==null))return;
    const ended=Boolean(pilot&&!pilot.active),closedNote=ended?"PRIVATE ACCESS ENDED":!scoreRequested?"SCORING CLOSED":null;
    const model=normaliseArenaBoard({ok:true,gameKey:GAME_KEY,board:"alltime",challengeSlug:null,status:Array.isArray(rows)?"available":"unavailable",records:Array.isArray(rows)?rows.map(r=>({playerName:r.displayName,score:r.score})):[]},expected);
    renderArenaBoard(board,model,{mode:"alltime",digitWidth:7,community:true,privateBoard:Boolean(pilot)&&!ended,closedNote,refreshButton:!ended?boardRefresh?.button:null});
    cabinetBoard.update(model,{closedNote});
  };
  showRows(null);
  alltime.addEventListener("click",()=>{void top5?.readBoard();});
  const phaseWords={"settling-zero":"GAME OVER · 0 POINTS · GETTING NEXT GAME READY","zero-score":"GAME OVER · 0 POINTS · PRESS FIRE TO PLAY AGAIN","busy-cancelled":"SCORE NOT SAVED · SERVER BUSY",starting:"GET READY · PLEASE WAIT",booting:"GET READY · PLEASE WAIT",armed:"STARTING GAME",running:"GAME IN PROGRESS · COMMUNITY SCORE NOT INDEPENDENTLY VERIFIED",submitting:"RECORDING SCORE",recorded:"SCORE ACCEPTED · SEE TOP 10","not-ranked":"SCORE RECEIVED · DID NOT IMPROVE COMMUNITY TOP 10",rejected:"SCORE NOT ACCEPTED · AUTOMATIC CHECK", "review-required":"SCORE NOT ACCEPTED · AUTOMATIC CHECK","submission-unknown":"CHECKING SCORE RECEIPT AUTOMATICALLY","status-window-ended":"SCORE NOT CONFIRMED · PRESS FIRE AT THE NEXT TITLE","local-only":"LOCAL PLAY ONLY",expired:"RECEIPT EXPIRED",cancelled:"SCORE NOT SAVED · ATTEMPT CANCELLED",closed:"LOCAL PLAY ONLY"};
  const reportDiagnostic=d=>{
    // A single local summary survives managed teardown; no account or receipt data.
    stage.setAttribute("data-ccg-dropzone-last-diagnostic",JSON.stringify(d));
    console.warn("[ccg-dropzone] Local ranked run diagnostic",d);
    if(disposed)return;
    section.setAttribute("data-ccg-dropzone-last-failure",d.reason);
    section.setAttribute("data-ccg-dropzone-terminal-frames",String(d.maxTerminalFrames));
    diagnosticHint.hidden=false;
    diagnosticHint.textContent=d.reason.replaceAll("-"," ").toUpperCase()+" · "+d.lastScore+" POINTS · MAX TERMINAL MATCH "+d.maxTerminalFrames+"/25 FRAMES · HUD "+d.hudPhase.toUpperCase();
  };
  const updateStatus=v=>{if(disposed||!isCurrent()||(pilot&&!pilot.active))return;statusRevision++;
    const retryAfter=v.reason==='rate-limited'?v.retryAfterSeconds:undefined;
    if(v.phase==="starting"){diagnosticHint.hidden=true;diagnosticHint.textContent="";}
    if(["local-only","closed","expired","cancelled"].includes(v.phase))fireGate?.cancel();
    diagnosticButton.hidden=v.phase!=="running";
    remoteHint.textContent=v.phase==='local-only'&&v.localScore===0?'GAME OVER · 0 POINTS · PRESS FIRE TO PLAY AGAIN':v.diagnostic?"RANKED RUN ENDED · SCORE NOT SAVED · "+v.diagnostic.reason.replaceAll("-"," ").toUpperCase():v.busyRecovery?"SERVER BUSY · RECOVERING SCORE RECEIPT":phaseWords[v.phase]||"LOCAL PLAY ONLY";if(statusCheck)statusCheck.hidden=v.phase!=="submission-unknown";if(cancel)cancel.hidden=!["starting","booting","armed"].includes(v.phase);if(scoreRequested)modes.hidden=Boolean(cancel?.hidden&&statusCheck?.hidden);remoteHint.textContent=entryPanel?.status(v.phase,remoteHint.textContent,v.localScore,v.personalBest,retryAfter)??remoteHint.textContent;};
  async function initialiseTop5(){
    if(!scoreRequested)return;
    try{
      if(!win.CCG_SUPABASE_URL)await import("../../../../ccg-supabase-config.js");
      if(!win.ccgSupabase?.getClient)await import("../../../../ccg-supabase-client.js");
      if(disposed||!isCurrent()||(pilot&&!pilot.active))return;
      top5=createDropzoneTop5Host({enabled:true,win,fetchImpl:scoreFetchImpl,makeTransport:pilot?pilot.makeTransport:participation.makeTransport,isCurrent:()=>isCurrent()&&(!pilot||pilot.active),onStatus:updateStatus,onBoard:showRows,
       captureBest:()=>entryPanel?.captureBest(),onDiagnostic:reportDiagnostic,onResult:d=>stage.setAttribute('data-ccg-arena-result',JSON.stringify(d))});
      const profile=win.ccgCommunityAuth?.getProfile?.();if(typeof profile?.display_name==="string")nameInput.value=profile.display_name;
      void top5?.readBoard();void entryPanel?.refreshMember();
    }catch{if(!disposed)updateStatus({phase:"local-only"});}
  }
  const beginRanked=()=>{if(!top5||disposed||rankedStart.disabled||!top5.canArm)return;rankedStart.disabled=true;const revision=statusRevision;void top5.start(nameInput.value).then(ok=>{if(!ok&&!disposed&&statusRevision===revision)updateStatus({phase:"local-only"});});};
  rankedStart?.addEventListener("click",beginRanked);
  const atBoundary=()=>titleReady&&!awaitingTitle&&!disposed&&Boolean(latest&&(latest.phase==="inactive"&&latest.score===null||latest.phase==="completed"&&Number.isInteger(latest.score)));
  const pendingReceipt=()=>["submitting","settling-zero","submission-unknown"].includes(top5?.phase);
  if(scoreRequested){
    participation=createArenaParticipation({win,onChange:()=>entryPanel?.paint(),onInvalidate:()=>{nativeGate?.invalidate();fireGate?.cancel();if(pendingReceipt())top5?.discardPrevious();else top5?.invalidate("participation-changed");}});
    entryPanel=createArenaAutomaticEntryPanel({doc,stage,phoneContainer:section,game:"Dropzone",gameKey:GAME_KEY,win,fetchImpl:scoreFetchImpl,participation,isCurrent:()=>!disposed&&isCurrent()&&(!pilot||pilot.active),onRankedWait:words=>{remoteHint.textContent=words;},onPreviousReceipt:words=>{remoteHint.textContent=words;},...(pilot?{makeBestTransport:pilot.makeTransport}:{}),startHint:"Press FIRE to play.",checkStatus:()=>void top5?.checkStatus()});
    nativeGate=createArenaNativeStartGate({getParticipation:()=>participation.getState(),canStart:()=>atBoundary()&&!pendingReceipt(),isCurrent:()=>!disposed&&isCurrent()&&(!pilot||pilot.active),
      reserve:member=>top5?.reserve(member.displayName),
      startNative:()=>fireGate.begin(),
      onStatus:status=>{if(status==="preparing"){entryPanel?.clearRankedWait();nativeStartRevision=statusRevision;remoteHint.textContent="PREPARING AUTOMATIC SCORE";}if((status==="not-ready"||status==="start-failed")&&!entryPanel?.hasRankedWait&&(!remoteHint.textContent.startsWith('RANKED RUN ENDED')||statusRevision===nativeStartRevision)){const words="SCORE SERVICE NOT READY · RETRY FIRE OR TURN AUTOMATIC LEADERBOARDS OFF FOR LOCAL PLAY";remoteHint.textContent=entryPanel?.status("local-only",words)??words;}if(status==="membership-not-ready"){participation.retryMembership();const words="RELEASE FIRE AND PRESS AGAIN TO RETRY";remoteHint.textContent=entryPanel?.status("local-only",words)??words;}if(status==="local-started"){const words="LOCAL PLAY · SCORE NOT SUBMITTED";remoteHint.textContent=entryPanel?.status("local-only",words)??words;}}
    });
    // The original CRT ignores FIRE during its boot/logo sequence. Queue
    // a first-game press until the genuine title legend has been observed,
    // but never carry a held FIRE across GAME OVER into a second ranked run.
    fireGate=createArenaNativeFireGate({atBoundary,interceptBoundary:()=>!disposed&&(!everPlayed&&!titleReady||atBoundary()),queueHeldOnEntry:false,requestStart:()=>{void nativeGate.requestStart();}});
  }
  diagnosticButton.addEventListener("click",()=>{const d=top5?.diagnose();if(d)reportDiagnostic(d);});
  cancel?.addEventListener("click",()=>{nativeGate?.invalidate();fireGate?.cancel();top5?.invalidate();});
  statusCheck?.addEventListener("click",()=>{void top5?.checkStatus();});
  if(pilot){
    title.textContent="DROPZONE · PRIVATE QUALIFICATION";
    notice.textContent="TEMPORARY MEMBER TEST · PUBLIC COMPETITION CLOSED";
    revokePilot=()=>{
      if(disposed)return;
      top5?.dispose();entryPanel?.dispose();nativeGate?.dispose();fireGate?.dispose();participation?.dispose();boardRefresh?.dispose();
      top5=entryPanel=nativeGate=fireGate=participation=null;
      showRows(null);section.removeAttribute("data-ccg-arena-online");
      stage.removeAttribute("data-ccg-arena-result");
      title.textContent="DROPZONE · HIGH SCORE ARENA";
      notice.textContent="QUALIFICATION ACCESS ENDED · LOCAL PLAY ONLY";
      hint.textContent="LOCAL SCORE · NOT SUBMITTED";
      remoteHint.textContent="LOCAL PLAY ONLY";diagnosticHint.textContent="";diagnosticHint.hidden=true;diagnosticButton.hidden=true;
      modes.hidden=true;
    };
  }
  void initialiseTop5();
  return Object.freeze({
    filterNativeFire:scoreRequested?byte=>{
      // The wrapper remains attached until the cabinet is unmounted. Once
      // ranked access is revoked or the cabinet is disposed, never consume
      // native input, even while the original title readiness latch is false.
      if(disposed||!fireGate||(pilot&&!pilot.active))return byte;
      // Track both edges while the cartridge ignores FIRE. atBoundary blocks
      // admission here, and the mask keeps the physical press out of play.
      if(fireGate&&!everPlayed&&!titleReady&&(byte&16)===0&&!earlyHintShown){
        earlyHintShown=true;const words="FIRE QUEUED · WAITING FOR ORIGINAL TITLE";
        remoteHint.textContent=entryPanel?.status("waiting-title",words)??words;
      }
      const filtered=fireGate?.filter(byte)??byte;
      return awaitingTitle||!everPlayed&&!titleReady?(filtered|16):filtered;
    }:null,
    syncMobileVisibility(){if(!disposed&&phoneMedia?.matches&&!mobileConsole?.classList?.contains?.("is-mobile-playing"))setOpen(false);},
    observe(ram,frameMeta){
      if(disposed||!isCurrent())return;
      if(frameMeta?.ran===false){nativeGate?.invalidate();fireGate?.cancel();top5?.invalidate('frame-not-run');return;}
      const machine=getMachine();
      if(!machine||machine.mem?.ram!==ram||!machine.vic2?.regs||
         !Number.isInteger(machine.cia2?.vicBank))return;
      const screenBase=(machine.cia2.vicBank+
        (((machine.vic2.regs[0x18]>>>4)&15)*1024))&65535;
      const update=localRun.observe({
        ram,screenBase,frameBuffer:machine.vic2.frameBuffer
      });
      // GAME OVER persists after submission. Even the first $F000 frames
      // ignore FIRE. Latch readiness when the original CRT draws its legend
      // so later attract screens can still start a game.
      // Exact original title legend is a safe start-capable boundary.
      // Latch across its scrolling attract screens. A blank/unreadable
      // HUD alone is not readiness (including during initial CRT boot).
      if(update.phase==="active"||update.phase==="terminal"){everPlayed=true;titleReady=false;}
      if(update.justCompleted){awaitingTitle=true;titleReady=false;}
      if((update.phase==="inactive"||update.phase==="completed")&&hasRestartLegend(ram,screenBase)){titleReady=true;awaitingTitle=false;}
      if(screenBase!==0xf000)titleReady=false;
      latest=update;fireGate?.afterFrame(frameMeta?.ran);
      void top5?.observe(update,frameMeta,localRun.terminalCount);
      if(rankedStart){rankedStart.disabled=!top5?.canArm;entryPanel?.sync(!rankedStart.disabled,update.phase==="active"||update.phase==="terminal");}
      if(update.phase==="completed"){
        if(lastPhase!=="completed"||lastScore!==update.score){
          lastScore=update.score;
          entryPanel?.finish(update.score);
          cabinet.set(update.score.toLocaleString("en-GB"));
          score.setAttribute("aria-label","Local Dropzone GAME OVER score "+update.score);
          hint.textContent=(publicScoring||pilot?.active===true)
            ?"GAME OVER · LOCAL FINAL · SEE SCORE STATUS"
            :"GAME OVER · LOCAL FINAL SCORE · NOT SUBMITTED";
        }
        lastPhase="completed";
        return;
      }
      if(update.score===null)return;
      if(update.score===lastScore&&update.phase===lastPhase)return;
      lastScore=update.score;
      lastPhase=update.phase;
      cabinet.set(update.score.toLocaleString("en-GB"));
      score.setAttribute("aria-label","Local displayed Dropzone score "+update.score);
      hint.textContent=update.phase==="terminal"
        ?"GAME OVER DETECTED · CONFIRMING LOCAL SCORE"
        :"LOCAL HUD SCORE · NOT VERIFIED FOR SUBMISSION";
    },
    invalidate(){if(!disposed){
      nativeGate?.invalidate();fireGate?.cancel();latest=null;awaitingTitle=false;titleReady=false;everPlayed=false;earlyHintShown=false;
      top5?.invalidate();
      localRun.reset();
      entryPanel?.reset();
      lastScore=null;
      lastPhase="inactive";
      if(rankedStart)rankedStart.disabled=true;
      cabinet.set("—");
      hint.textContent="SESSION ENDED · NO SCORE RECORDED";
    }},
    dispose(){
      if(disposed)return;
      pilot?.dispose({cancelUnfinished:true});
      disposed=true;
      // Preserve the host's actual exit diagnostic before participation invalidates it.
      top5?.dispose();
      entryPanel?.dispose();nativeGate?.dispose();fireGate?.dispose();participation?.dispose();
      phoneMedia?.removeEventListener?.("change",onPhoneChange);
      stylesheet.removeEventListener?.("load",onStyleLoad);
      setOpen(false);
      mobileToggle?.removeEventListener("click",onToggle);
      if(mobileToggle){
        mobileToggle.hidden=true;
        mobileToggle.setAttribute("aria-expanded","false");
        mobileToggle.textContent="SCORE";
      }
      boardRefresh?.dispose();
      cabinetBoard.dispose();
      cabinet.dispose();
      stage.removeAttribute("data-ccg-arena-frame");
      section.remove();
      stylesheet.remove();
    }
  });
}
