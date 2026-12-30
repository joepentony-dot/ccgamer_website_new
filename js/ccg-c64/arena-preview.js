import {arenaRateLimitMessage} from './arena/client/arena-rate-limit.mjs';
import {createArenaCabinetBoard} from "./arena/view/arena-cabinet-board.mjs?ccg_rev=20261220_rate_limit_v4";
import {createArenaBoardRefresh} from "./arena/view/arena-board-refresh.mjs?ccg_rev=20261220_rate_limit_v4";
import {createArenaCabinetScore} from "./arena/view/arena-cabinet-score.mjs?ccg_rev=20261211_arena_terminal_v9";
/**
 * Crossfire Arena for the checksum-verified Sierra Online CRT.
 * The public board is independent of the opt-in member score flow.
 * Community Top 10 scores are not independently replay-verified.
 */
import { identifyArenaMedia } from "./arena/arena-game-profiles.mjs";
import { isVerifiedSierraCrossfireCrt } from "./game-catalog.js";
import { renderArenaBoard, normaliseArenaBoard } from "./arena/view/arena-board.mjs?ccg_rev=20261220_rate_limit_v4";
import { readSierraCrossfireScreenScores } from "./arena/read-sierra-crossfire-screen-score.mjs";
import { SierraCrossfireLocalRunObserver } from "./arena/observe-sierra-crossfire-run.mjs?ccg_rev=20261216_terminal_v1";
import { isSierraOneClickLaunchQuery, SierraOneClickStarter } from "./arena/sierra-one-click-launch.mjs";

import { createArenaTop5Host, COMMUNITY_BOARD_LABEL } from "./arena/client/arena-top5-host.mjs?ccg_rev=20261230_arena_controls_v1";

import {createArenaAutomaticEntryPanel} from "./arena/view/arena-entry-panel.mjs?ccg_rev=20261230_arena_controls_v1";
import {createArenaNativeStartGate} from "./arena/client/arena-native-start-gate.mjs";
import {createArenaParticipation} from "./arena/client/arena-participation.mjs?ccg_rev=20261230_arena_controls_v1";
const STYLE_URL="/resources/css/ccg-high-score-arena-preview.css?ccg_rev=20261230_arena_controls_v1";
const GAME_KEY="c64-crossfire-sierra-online";
const EXPECTED_CATALOG_ID="owner-crt-more-crossfiresierraonline-0c60e852f438";

export async function verifyCrossfirePreviewMedia(entry, bytes, subtle=globalThis.crypto?.subtle) {
  if(!isVerifiedSierraCrossfireCrt(entry) || !(bytes instanceof Uint8Array) || !subtle ||
     typeof subtle.digest!=="function") return false;
  const profile=identifyArenaMedia({
    platform:"c64",
    catalogId:entry.id,
    format:String(entry.format||"").toLowerCase(),
    sha256:entry.sha256,
    byteLength:bytes.byteLength
  });
  if(!profile || profile.key!==GAME_KEY ||
     entry.id!==EXPECTED_CATALOG_ID) return false;
  try {
    const digest=await subtle.digest("SHA-256",bytes);
    const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    return hex===profile.media.sha256;
  } catch {
    return false;
  }
}

export async function mountCrossfirePreview({
  entry, bytes, stage, doc=globalThis.document, subtle, isCurrent=()=>true,
  launchQuery="", startF1=null, releaseF1=null,
  scoreQuery="", websiteOrigin="", scoreFetchImpl=globalThis.fetch
}={}) {
  if(!stage || !doc?.createElement || !doc.head ||
     !(await verifyCrossfirePreviewMedia(entry,bytes,subtle??globalThis.crypto?.subtle)))return null;
  if(typeof isCurrent === "function" && !isCurrent()) return null;
  const win=doc.defaultView;
  const scoreRequested=win?.CCG_ARENA_TOP5_ENABLED===true && websiteOrigin==="https://www.cheekycommodoregamer.co.uk" && win.location?.origin===websiteOrigin;
  // Do not create a PRG observer, authenticate a member or query the Atlantis
  // leaderboard. Only the exact Sierra CRT may get the visual frame.

  const link=doc.createElement("link");
  link.rel="stylesheet";
  link.href=STYLE_URL;
  link.setAttribute("data-ccg-arena-style","crossfire");
  // Keep a phone's Arena hidden from its very first DOM insertion, even
  // before the lazy stylesheet or immersive gameplay has initialized.
  const phoneMedia=doc.defaultView?.matchMedia?.(
    "(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)");
  let styleReady=false;

  const section=doc.createElement("section");
  section.className="ccg-arena-preview";
  section.hidden=Boolean(phoneMedia?.matches);
  section.id="ccg-mobile-arena-panel";
  section.setAttribute("data-ccg-arena-preview","crossfire");
  if(scoreRequested)section.setAttribute("data-ccg-arena-online","requested");
  section.setAttribute("aria-label","Crossfire High Score Arena preview");
  section.setAttribute("data-ccg-arena-mobile-status","compact");
  const intro=doc.createElement("div");
  intro.className="ccg-arena-preview__intro";
  const title=doc.createElement("h2");
  title.textContent=scoreRequested?"CROSSFIRE · COMMUNITY SCORES":"CROSSFIRE · HIGH SCORE ARENA";
  const notice=doc.createElement("p");
  notice.textContent=scoreRequested
    ? COMMUNITY_BOARD_LABEL
    : "SIERRA ONLINE CRT · SCORE SUBMISSIONS DISABLED";
  intro.append(title,notice);
  const startHint=doc.createElement("p");
  startHint.className="ccg-arena-preview__start";
  startHint.textContent=scoreRequested?"PRESS F1 TO PLAY":"PRESS F1 TO START";

  const modes=doc.createElement("div");
  modes.className="ccg-arena-preview__modes";
  modes.setAttribute("role","group");
  modes.setAttribute("aria-label","Leaderboard view");
  const alltime=doc.createElement("button");
  alltime.type="button";alltime.textContent="TOP 10";
  const challenge=doc.createElement("button");
  challenge.type="button";challenge.textContent="CHALLENGE";
  // The feature-on entry panel is the sole normal play/sign-in control surface.
  if(!scoreRequested)modes.append(alltime);else modes.hidden=true;
  let nameInput=null, rankedStart=null, statusCheck=null;
  if(scoreRequested){
    // Detached name/ready state is shared with the prominent entry panel.
    nameInput=doc.createElement("input");nameInput.type="text";nameInput.maxLength=128;nameInput.placeholder="CCG display name";nameInput.setAttribute("aria-label","Website display name to publish");
    rankedStart=doc.createElement("button");rankedStart.type="button";rankedStart.textContent="START RANKED GAME";rankedStart.disabled=true;
    statusCheck=doc.createElement("button");statusCheck.type="button";statusCheck.textContent="CHECK SCORE STATUS";statusCheck.hidden=true;
    // Keep exceptional receipt recovery available from the mobile SCORE panel.
    modes.append(statusCheck);
  }

  const display=doc.createElement("div");
  display.className="ccg-arena-preview__display";
  const board=doc.createElement("div");
  board.className="ccg-arena-preview__board";
  const run=doc.createElement("div");
  run.className="ccg-arena-preview__run";
  const local=doc.createElement("strong");
  local.textContent="—";
  local.setAttribute("aria-label","Unverified current local score; not ranked");
  const hint=doc.createElement("p");
  hint.textContent="CRT SCORE DETECTION NOT YET VERIFIED";
  run.append(local,hint);
  const cabinet=createArenaCabinetScore({doc,stage,source:local});
  const cabinetBoard=createArenaCabinetBoard({doc,stage,online:scoreRequested});
  const remoteHint=doc.createElement("p");
  remoteHint.className="ccg-arena-preview__submission";
  remoteHint.setAttribute("role","status");
  remoteHint.setAttribute("aria-live","polite");
  // Only display a submission status if explicitly requested on the official
  // website for this checksum-verified Sierra cartridge.
  if(scoreRequested){
    remoteHint.textContent="SIGN IN AND ENABLE AUTOMATIC LEADERBOARDS ONCE";
  }
  display.append(board,run);
  section.append(intro,startHint,modes);
  // Keep authoritative transport status visible above the board, even on phones.
  if(scoreRequested)section.append(remoteHint);
  section.append(display);
  const mobileConsole=stage.closest?.(".ccg-c64-console");
  const mobileToggle=mobileConsole?.querySelector?.("[data-mobile-arena-toggle]");
  const setMobileOpen=requested=>{
    const phone=Boolean(phoneMedia?.matches);
    const open=Boolean(requested && (!phone ||
      (styleReady && mobileConsole?.classList?.contains?.("is-mobile-playing"))));
    // Keep the verified observer and board state alive, but never paint the
    // phone panel until an explicit, styled SCORE action.
    section.hidden=phone && !open;
    section.classList?.toggle?.("is-mobile-open",open);
    section.setAttribute("data-ccg-arena-mobile-status",open?"expanded":"compact");
    mobileConsole?.classList?.toggle?.("ccg-arena-mobile-open",open);
    mobileToggle?.setAttribute("aria-expanded",String(open));
    if(mobileToggle) mobileToggle.textContent=open?"CLOSE SCORE":"SCORE";
  };
  const onMobileToggle=()=>setMobileOpen(!section.classList.contains("is-mobile-open"));
  const syncPhoneToggle=()=>{
    if(mobileToggle)mobileToggle.hidden=Boolean(phoneMedia?.matches && !styleReady);
  };
  const onPhoneChange=()=>{setMobileOpen(false);syncPhoneToggle();};
  const onStyleLoad=()=>{styleReady=true;cabinet.reveal();cabinetBoard.reveal();syncPhoneToggle();};
  // Install the handler before inserting the link, including cached loads.
  link.addEventListener("load",onStyleLoad);
  phoneMedia?.addEventListener?.("change",onPhoneChange);
  setMobileOpen(false);
  syncPhoneToggle();
  mobileToggle?.addEventListener("click",onMobileToggle);
  doc.head.append(link);
  stage.setAttribute("data-ccg-arena-frame","crossfire");
  stage.insertAdjacentElement("afterend",section);

  let disposed=false,top5=null,rankedStarter=null,bootingHost=false,entryPanel=null,participation=null,nativeGate=null;
  const expected={community:true,gameKey:GAME_KEY,board:"alltime",challengeSlug:null,maxScore:999999};
  const boardRefresh=scoreRequested?createArenaBoardRefresh({doc,read:()=>top5?.readBoard(),isCurrent:()=>!disposed&&Boolean(top5)&&isCurrent(),automatic:true}):null;
  const showRows=rows=>{if(disposed)return;const closedNote=scoreRequested?null:"SCORING CLOSED";const model=normaliseArenaBoard({ok:true,gameKey:GAME_KEY,board:"alltime",challengeSlug:null,status:Array.isArray(rows)?"available":"unavailable",records:Array.isArray(rows)?rows.map(r=>({playerName:r.displayName,score:r.score})):[]},expected);renderArenaBoard(board,model,{mode:"alltime",community:true,closedNote,refreshButton:boardRefresh?.button});cabinetBoard.update(model,{closedNote});};
  alltime.setAttribute("aria-pressed","true");showRows(null);
  alltime.addEventListener("click",()=>{void top5?.readBoard();});
  const phaseWords={"settling-zero":"GAME OVER · 0 POINTS · GETTING NEXT GAME READY","zero-score":"GAME OVER · 0 POINTS · PRESS F1 TO PLAY AGAIN","busy-cancelled":"SCORE NOT SAVED · SERVER BUSY · START AGAIN",starting:"REQUESTING SCORE RECEIPT",booting:"STARTING RANKED GAME",running:"COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED",submitting:"RECORDING SCORE",recorded:"SCORE ACCEPTED · SEE TOP 10", "not-ranked":"SCORE RECEIVED · DID NOT IMPROVE COMMUNITY TOP 10", rejected:"SCORE NOT ACCEPTED · AUTOMATIC CHECK", "review-required":"SCORE NOT ACCEPTED · AUTOMATIC CHECK", "submission-unknown":"CHECKING SCORE RECEIPT AUTOMATICALLY", "status-window-ended":"STATUS WINDOW ENDED", "local-only":"LOCAL PLAY ONLY",closed:"LOCAL PLAY ONLY"};
  const failureWords=Object.freeze({"admission-failed":"RANKED GAME UNAVAILABLE · TRY AGAIN","boot-failed":"RANKED GAME FAILED TO START","frame-sequence-invalid":"GAME INTERRUPTED · SCORE NOT SUBMITTED","frame-execution-invalid":"GAME INTERRUPTED · SCORE NOT SUBMITTED","terminal-evidence-invalid":"FINAL SCORE NOT ACCEPTED","session-invalidated":"RANKED SESSION ENDED · SCORE NOT SUBMITTED"});
  let failureReason=null,rateLimitWords=null;
  const updateStatus=v=>{if(disposed)return;if(v.phase!=="local-only"){failureReason=null;rateLimitWords=null;}else if(v.reason==="rate-limited"&&arenaRateLimitMessage(v.retryAfterSeconds)){failureReason=v.reason;rateLimitWords=arenaRateLimitMessage(v.retryAfterSeconds);}else if(Object.hasOwn(failureWords,v.reason)){failureReason=v.reason;rateLimitWords=null;}remoteHint.textContent=v.phase==="local-only"&&failureReason?(rateLimitWords??failureWords[failureReason]):v.phase==="local-only"&&Number.isSafeInteger(v.localScore)?"LOCAL GAME OVER · "+v.localScore.toLocaleString("en-GB")+" POINTS · NOT SUBMITTED":v.busyRecovery?"SERVER BUSY · RECOVERING SCORE RECEIPT":phaseWords[v.phase]||"LOCAL PLAY ONLY";if(statusCheck)statusCheck.hidden=v.phase!=="submission-unknown";if(scoreRequested)modes.hidden=Boolean(statusCheck?.hidden);remoteHint.textContent=entryPanel?.status(v.phase,remoteHint.textContent,v.localScore,v.personalBest)??remoteHint.textContent;};
  async function initialiseTop5(){
    if(!scoreRequested||bootingHost)return;bootingHost=true;
    try{
      if(!win.CCG_SUPABASE_URL)await import("../ccg-supabase-config.js");
      if(!win.ccgSupabase?.getClient)await import("../ccg-supabase-client.js");
      if(disposed||!isCurrent())return;
      top5=createArenaTop5Host({enabled:true,win,fetchImpl:scoreFetchImpl,makeTransport:participation.makeTransport,observer:localRun,isCurrent,prepareStart:async()=>{
        if(disposed||!isCurrent()||!localRun.sawGameOver||!["attract","completed","invalid"].includes(localRun.phase))return false;
        autoStarter?.cancel();rankedStarter?.cancel();
        rankedStarter=new SierraOneClickStarter({onArm:()=>localRun.armFromUserF1(),onPress:startF1,onRelease:releaseF1});return true;
      },onAbortStart:()=>{rankedStarter?.cancel();rankedStarter=null;},onStatus:updateStatus,onBoard:showRows,onResult:d=>stage.setAttribute('data-ccg-arena-result',JSON.stringify(d))});
      if(!top5)return;
      const profile=win.ccgCommunityAuth?.getProfile?.();if(typeof profile?.display_name==="string")nameInput.value=profile.display_name;
      void top5.readBoard();void entryPanel?.refreshMember();
    }catch{if(!disposed)updateStatus({phase:"local-only"});}
  }
  const pendingReceipt=()=>["submitting","settling-zero","submission-unknown"].includes(top5?.phase);
  const beginRanked=()=>{if(!top5||disposed||rankedStart.disabled)return;rankedStart.disabled=true;autoStarter?.cancel();void top5.start(nameInput.value).then(ok=>{if(!ok&&!disposed)updateStatus({phase:"local-only"});});};
  rankedStart?.addEventListener("click",beginRanked);
  if(scoreRequested){
    participation=createArenaParticipation({win,onChange:()=>entryPanel?.paint(),onInvalidate:()=>{nativeGate?.invalidate();if(!pendingReceipt())top5?.invalidate();}});
    entryPanel=createArenaAutomaticEntryPanel({doc,stage,phoneContainer:section,game:"Crossfire",gameKey:GAME_KEY,win,fetchImpl:scoreFetchImpl,participation,onPreviousReceipt:words=>{remoteHint.textContent=words;},checkStatus:()=>void top5?.checkStatus()});
  }
  statusCheck?.addEventListener("click",()=>{void top5?.checkStatus();});
  let lastVisibleScore=null;
  const localRun=new SierraCrossfireLocalRunObserver();
  // The only permitted automatic F1 is an explicit exact-edition deep link
  // after a successful independent Sierra cartridge SHA-256 verification.
  let automaticLink=scoreRequested&&isSierraOneClickLaunchQuery(launchQuery);
  const autoStarter=!scoreRequested&&isSierraOneClickLaunchQuery(launchQuery) &&
    typeof startF1==="function" && typeof releaseF1==="function"
      ? new SierraOneClickStarter({
          onArm:()=>localRun.armFromUserF1(),
          onPress:startF1,
          onRelease:releaseF1
        }) : null;
  const freshBoundary=()=>!disposed&&localRun.sawGameOver&&["attract","completed","invalid"].includes(localRun.phase)&&!pendingReceipt();
  if(scoreRequested)nativeGate=createArenaNativeStartGate({
    getParticipation:()=>participation.getState(),canStart:freshBoundary,isCurrent:()=>!disposed&&isCurrent(),
    reserve:member=>top5?.reserve(member.displayName),
    startNative:({ranked})=>{
      if(typeof startF1!=="function"||typeof releaseF1!=="function")return false;
      if(!ranked)top5?.invalidate();
      rankedStarter?.cancel();
      rankedStarter=new SierraOneClickStarter({onArm:()=>localRun.armFromUserF1(),onPress:startF1,onRelease:releaseF1});
      return true;
    },
    onStatus:status=>{
      if(status==="preparing"){failureReason=null;rateLimitWords=null;remoteHint.textContent="PREPARING AUTOMATIC SCORE";}
      if(status==="not-ready"||status==="start-failed"){if(failureReason)updateStatus({phase:"local-only"});else remoteHint.textContent="SCORE SERVICE NOT READY · PRESS F1 TO RETRY";}
      if(status==="membership-not-ready")remoteHint.textContent="CHECKING MEMBERSHIP · PRESS F1 TO RETRY";
      if(status==="local-started"){failureReason=null;rateLimitWords=null;const words="LOCAL PLAY · SCORE NOT SUBMITTED";remoteHint.textContent=entryPanel?.status("local-only",words)??words;}
    }
  });
  function requestNativeF1(){
    if(!nativeGate||disposed)return false;
    if(nativeGate.pending||pendingReceipt()||["waiting","holding"].includes(rankedStarter?.phase)||localRun.phase==="armed")return true;
    // Protect an active ranked receipt during terminal confirmation, but
    // preserve native input for local play and initial emulator loading.
    if(!freshBoundary())return ["starting","booting","running"].includes(top5?.phase);
    automaticLink=false;void nativeGate.requestStart();return true;
  }
  let shownRunPhase;
  let shownStartPhase;
  const syncRunState=()=>{
    if (shownRunPhase!==localRun.phase) {
      shownRunPhase=localRun.phase;
      section.setAttribute("data-local-run-phase",shownRunPhase);
    }
    if (autoStarter && shownStartPhase!==autoStarter.phase) {
      shownStartPhase=autoStarter.phase;
      section.setAttribute("data-one-click-phase",shownStartPhase);
    }
  };
  syncRunState();
  void initialiseTop5();
  return Object.freeze({
    oneClickEnabled: Boolean(autoStarter)||automaticLink,
    requestNativeF1,
    syncMobileVisibility() {
      if(!disposed && phoneMedia?.matches && !mobileConsole?.classList?.contains?.("is-mobile-playing"))setMobileOpen(false);
    },
    whenHelioHostReady() { return Promise.resolve(false); },
    cancelOneClick() { autoStarter?.cancel(); rankedStarter?.cancel(); if(!pendingReceipt()){top5?.invalidate();if(scoreRequested)updateStatus({phase:"local-only"});} },
    armFromUserF1() {
      if(disposed)return false;
      const armed=localRun.armFromUserF1();
      if(armed) {
        hint.textContent="RUN START REQUESTED · LOCAL ONLY";
        if(!pendingReceipt())top5?.invalidate();
      }
      return armed;
    },
    observe(ram,frameMeta) {
      if(disposed)return;
      // Observe the verified cartridge without waiting for the score service.
      const candidate=readSierraCrossfireScreenScores(ram);
      top5?.frame(frameMeta);
      const completed=localRun.observe(ram);
      if(localRun.phase==="invalid"&&!pendingReceipt()&&!nativeGate?.pending&&!["waiting","holding"].includes(rankedStarter?.phase))top5?.invalidate();
      if(localRun.terminalDiagnostic)stage.setAttribute('data-ccg-arena-terminal-diagnostic',JSON.stringify(localRun.terminalDiagnostic));
      if(completed)void top5?.complete(completed);
      // Drive one user-requested F1 only from actual emulated PAL frames.
      if(automaticLink&&freshBoundary()&&top5&&participation?.getState().mode!=="checking")requestNativeF1();
      autoStarter?.tick(ram);
      rankedStarter?.tick(ram);
      if(rankedStarter?.phase==="cancelled"&&["booting","running"].includes(top5?.phase))top5.invalidate();
      if(rankedStart)rankedStart.disabled=!top5||!localRun.sawGameOver||!["attract","completed","invalid"].includes(localRun.phase)||["starting","booting","running","submitting","settling-zero","submission-unknown"].includes(top5.phase);
      entryPanel?.sync(Boolean(rankedStart&&!rankedStart.disabled),["armed","running"].includes(localRun.phase));
      syncRunState();
      if(candidate && !["armed","completed"].includes(localRun.phase) && candidate.score!==lastVisibleScore) {
        lastVisibleScore=candidate.score;
        cabinet.set(String(candidate.score).padStart(6,"0"));
        hint.textContent="LIVE LOCAL SCORE · NOT VERIFIED OR SUBMITTED";
      }
      if(completed) {
        lastVisibleScore=completed.score;
        if(scoreRequested&&!pendingReceipt()&&["idle","local-only","closed"].includes(top5?.phase??"idle"))updateStatus({phase:"local-only",localScore:completed.score});
        entryPanel?.finish(completed.score);
        cabinet.set(String(completed.score).padStart(6,"0"));
        hint.textContent=scoreRequested?"GAME OVER · LOCAL FINAL · SEE SCORE STATUS":"GAME OVER · LOCAL FINAL · NOT SUBMITTED";
      }
      if(localRun.terminalDiagnostic)hint.textContent='FINAL SCORE CONFLICT · NOT SUBMITTED';
    },
    invalidate() {
      if(disposed)return;
      autoStarter?.cancel();
      rankedStarter?.cancel();
      top5?.dispose();
      nativeGate?.invalidate();
      localRun.invalidate();
      entryPanel?.reset();
      syncRunState();
      lastVisibleScore=null;
      cabinet.set("—");
      hint.textContent="SESSION ENDED · NO SCORE RECORDED";
    },
    dispose() {
      if(disposed)return;
      disposed=true;
      entryPanel?.dispose();
      nativeGate?.dispose();participation?.dispose();
      autoStarter?.cancel();
      rankedStarter?.cancel();
      top5?.dispose();
      phoneMedia?.removeEventListener?.("change",onPhoneChange);
      link.removeEventListener?.("load",onStyleLoad);
      setMobileOpen(false);
      mobileToggle?.removeEventListener("click",onMobileToggle);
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
      link.remove();
    }
  });
}
