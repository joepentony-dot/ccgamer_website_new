/* The Lost Sizzler V10.4 — final lighting and retro-run credits. */
(function(){
  "use strict";
  if(window.__CCG_LOST_SIZZLER_FINAL_UI_V104__)return;
  window.__CCG_LOST_SIZZLER_FINAL_UI_V104__=true;

  const NORMAL_SIGHT_RADIUS=4.5;
  const gameSlugs=new Map();let slugLoad=null;
  function normalTitle(value){return String(value||"").trim().toLocaleLowerCase("en-GB")}
  function loadGameSlugs(){return slugLoad||(slugLoad=fetch("/games/games.json",{cache:"no-cache"}).then(r=>r.ok?r.json():[]).then(rows=>{for(const game of Array.isArray(rows)?rows:[])if(game?.title&&game?.slug&&!gameSlugs.has(normalTitle(game.title)))gameSlugs.set(normalTitle(game.title),String(game.slug));return gameSlugs}).catch(()=>gameSlugs))}

  if(window.CCGProgression?.effectiveSight){
    const originalEffectiveSight=window.CCGProgression.effectiveSight.bind(window.CCGProgression);
    window.CCGProgression.effectiveSight=function effectiveSightV104(player,runState){
      if(player?.torchMs>0)return window.CCG_CONFIG.player.torchRadius;
      let radius=NORMAL_SIGHT_RADIUS;
      if(runState?.modifier?.id==="EXTRA_DARK")radius=Math.max(3,radius-1);
      return radius;
    };
    window.CCGProgression._v104OriginalEffectiveSight=originalEffectiveSight;
  }

  function recordGame(title){
    if(!run)return;
    const name=String(title||"").trim();
    if(!name)return;
    run.v104CollectedGameHistory=Array.isArray(run.v104CollectedGameHistory)?run.v104CollectedGameHistory:[];
    run.v104CollectedGameHistory.push(name);
  }

  if(typeof onCollected==="function"){
    const originalOnCollected=onCollected;
    onCollected=function onCollectedV104RetroHistory(event){
      const item=event?.item;
      if(item?.kind==="game")recordGame(item.title||"Unknown C64 Game");
      return originalOnCollected.apply(this,arguments);
    };
  }

  function gameHistory(){
    const history=Array.isArray(run?.v104CollectedGameHistory)?run.v104CollectedGameHistory:[];
    if(history.length)return history;
    return [...(run?.bankedGames||[]),...(run?.floorGames||[])].filter(Boolean);
  }

  // R400: credits are a read-only view of the authoritative run ledger.
  function r400Count(value){
    const number=Number(value);return Number.isFinite(number)?Math.max(0,Math.floor(number)):0;
  }
  function r400EnemyRecap(runState){
    const rows=(Array.isArray(runState?.enemyDefeats)?runState.enemyDefeats:[]).filter(row=>row&&r400Count(row.count)>0)
      .map(row=>row.key==="count-loadula"?{...row,name:"Count Veyr",initials:"CV"}:row);
    const total=rows.reduce((sum,row)=>sum+r400Count(row.count),0),kills=r400Count(runState?.stats?.kills);
    return {rows,total,kills,unrecorded:Math.max(0,kills-total),excess:Math.max(0,total-kills)};
  }
  function r400JourneyStats(runState){
    const st=runState?.stats||{};
    return [["Rooms explored",st.rooms],["Chests opened",st.chests],["Champions defeated",st.champions],["Named enemies freed",st.namedDefeats],["Death caches recovered",st.deathCachesRecovered],["Deaths",st.deaths],["XP retained",runState?.bankedXP]].filter(([,v])=>v!=null&&Number.isFinite(Number(v))).map(([name,value])=>({name,value:r400Count(value)}));
  }
  function r400VictoryRelic(){
    // Original pixel artwork; no external image or music dependency.
    return '<svg class="r400-victory-relic" viewBox="0 0 96 96" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="#2b1923" d="M44 0h8v8h-8zM0 44h8v8H0zM88 44h8v8h-8zM44 88h8v8h-8z"/><path fill="#85573d" d="M44 6h8v8h8v8h8v8h8v8h8v20h-8v8h-8v8h-8v8h-8v8h-8v-8h-8v-8h-8v-8h-8v-8h-8V38h8v-8h8v-8h8v-8h8z"/><path fill="#f2cb7a" d="M44 10h8v8h8v8h8v8h8v8h4v12h-4v8h-8v8h-8v8h-8v8h-8v-8h-8v-8h-8v-8h-8v-8h-4V42h4v-8h8v-8h8v-8h8z"/><path fill="#4a2832" d="M44 18h8v8h8v8h8v8h8v12h-8v8h-8v8h-8v8h-8v-8h-8v-8h-8v-8h-8V42h8v-8h8v-8h8z"/><path fill="#210f20" d="M28 37h8v-8h8v8h8v-8h8v8h8v16h-8v8h-8v8h-8v-8h-8v-8h-8z"/><path fill="#90273d" d="M30 39h8v-8h4v8h12v-8h4v8h8v12h-8v8h-8v8h-4v-8h-8v-8h-8z"/><path fill="#f06a65" d="M34 39h8v4h-4v8h-4zM54 35h4v4h-4zM42 47h4v12h-4z"/><path fill="#ffd6a1" d="M35 39h4v4h-4zM57 41h4v4h-4z"/><path fill="#c58c4d" d="M46 10h4v6h-4zM14 46h6v4h-6zM76 46h6v4h-6zM46 80h4v6h-4z"/></svg>';
  }
  function renderEnemyCredits(){
    if(!UI?.endText)return;const {rows,total,unrecorded,excess}=r400EnemyRecap(run);
    const block=rows.length?rows.map((row,index)=>{
      const initials=esc(row.initials||String(row.name||"Enemy").slice(0,2).toUpperCase()),fallback=row.avatar?`<img src="${esc(row.avatar)}" alt="">`:`<span class="v106-enemy-avatar-fallback">${initials}</span>`,avatar=`<canvas class="v106-enemy-avatar-canvas" data-enemy-avatar-index="${index}" hidden width="64" height="64" role="img" aria-label="${esc(row.name||"Enemy")} in-game sprite"></canvas>${fallback}`;
      const floors=(Array.isArray(row.floors)?[...row.floors]:[]).filter(Boolean).sort((a,b)=>a.floor-b.floor).map(f=>`F${Number(f.floor||1)} ×${Number(f.count||0)}`).join(" • ");
      const killers=(Array.isArray(row.killers)?row.killers:[]).filter(Boolean).map(k=>`${esc(k.name||"The Dungeon")} ×${Number(k.count||0)}`).join(" • ")||"The Dungeon";
      return `<article class="v106-enemy-credit ${row.named?"named":""}"><span class="v106-enemy-avatar">${avatar}</span><div><h4>${esc(row.name||"Enemy")} <b>×${r400Count(row.count)}</b></h4><p>${esc(floors||"Floor unknown")}</p><small>${row.named?"Freed by":"Defeated by"}: ${killers}</small></div></article>`
    }).join(""):`<div class="v104-credit-empty">${unrecorded?"No individual enemy records are available for this run.":"No enemies were defeated on this run."}</div>`;
    // Enemy entries do not depend on the async games catalogue: retain the
    // existing section and its focus target while game links are enriched.
    if(document.getElementById("v106-enemy-credits"))return;
    UI.endText.insertAdjacentHTML("beforeend",`<section id="v106-enemy-credits" class="v104-retro-credits v106-enemy-credits"><h3>ENEMIES DEFEATED THIS RUN — ${total}</h3><p class="r400-ledger-summary">${rows.length} recorded enemy identities${unrecorded?` · ${unrecorded} additional defeats lack individual records`:excess?` · Recorded total exceeds run kill counter by ${excess}`:""}</p><div class="v106-enemy-grid">${block}</div>${rows.some(row=>row.named)?'<small>Named enemies are recorded as freed from the dungeon corruption, while all other enemies are recorded as defeated.</small>':""}</section>`);
    document.querySelectorAll("#v106-enemy-credits [data-enemy-avatar-index]").forEach(canvas=>{const row=rows[Number(canvas.dataset.enemyAvatarIndex)];try{canvas.hidden=window.CCGRenderEnemyCreditAvatar?.(canvas,row)!==true}catch(error){console.warn("Enemy credit avatar render failed",error)}})
  }

  // R155: local-only, one-time post-victory relic. Existing runs and saved
  // checkpoint formats are untouched; loss of local storage fails visibly.
  const CRIMSON_KEY="ccg-dungeon-carnage-crimson-dungeonheart-v1";
  const CRIMSON_TITLE="Keeper of the Crimson Dungeonheart";
  function readCrimsonReward(){
    try{
      const value=JSON.parse(localStorage.getItem(CRIMSON_KEY)||"null");
      return value?.id==="crimson-dungeonheart"&&value.title===CRIMSON_TITLE?value:null;
    }catch(_){return null}
  }
  function awardCrimsonReward(){
    if(!campaignComplete())return null;
    const existing=readCrimsonReward();
    if(existing)return existing;
    const reward={id:"crimson-dungeonheart",title:CRIMSON_TITLE,earnedAt:new Date().toISOString(),maxFloor:15};
    try{localStorage.setItem(CRIMSON_KEY,JSON.stringify(reward))}catch(_){return null}
    return readCrimsonReward(); // Verify durable write before claiming an unlock.
  }
  function updateCrimsonMenu(){
    const panel=document.querySelector?.("#menu .panel");
    if(!panel)return;
    const reward=readCrimsonReward(),old=panel.querySelector?.("#v155-permanent-title");
    if(!reward){old?.remove?.();return}
    let target=old;
    if(!target){
      const anchor=panel.querySelector?.(".menu-blurb");
      if(!anchor)return;
      target=document.createElement("p");
      target.id="v155-permanent-title";target.className="v155-permanent-title";
      anchor.insertAdjacentElement("afterend",target);
    }
    target.textContent="PERMANENT TITLE UNLOCKED — "+reward.title;
  }
  function verifiedItchRelease(){
    try{
      const value=String(window.CCG_DUNGEON_RELEASE?.itchUrl||"");
      if(!value)return "";
      const url=new URL(value);
      const host=url.hostname.toLowerCase();
      if(url.protocol!=="https:"||(host!=="itch.io"&&!host.endsWith(".itch.io"))||url.pathname==="/")return "";
      return url.href;
    }catch(_){return ""}
  }
  function releaseDownloadAction(){
    const url=verifiedItchRelease();
    return url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Download C64 Dungeon Carnage on itch.io</a>':
      '<span>Windows / itch.io edition is not yet released. The game-specific download link will appear after release approval.</span>';
  }

  // The default credits cue is a physically bundled WAV, never a live Supabase
  // fetch. A same-origin owner override can replace it after audio acceptance.
  let creditsAudio=null;
  function stopCreditsAudio(){
    if(creditsAudio){try{creditsAudio.pause();creditsAudio.currentTime=0}catch(_){}creditsAudio=null}
    try{window.CCGLostSizzlerMusicBus?.release?.("end-credits")}catch(_){}
  }
  function creditsAudioUrl(){
    const candidates=[
      window.CCG_ASSET_OVERRIDES?.audio?.music?.endgame,
      window.CCG_ADMIN_AUDIO?.endgame,
      window.CCG_AUDIO_ASSETS?.music?.endgame
    ];
    for(const candidate of candidates){
      if(!candidate)continue;
      try{
        const base=new URL(document.baseURI||location.href);
        const url=new URL(String(candidate),base),page=new URL(location.href);
        if(url.origin===page.origin&&/^https?:$/.test(url.protocol))return url.href;
        // Electron/standalone file launches: permit ONLY packaged audio under
        // this game's own assets/audio directory. Never accept arbitrary file
        // paths or network music in an offline build.
        if(url.protocol==="file:"&&page.protocol==="file:"&&url.host===page.host){
          const packagedAudio=new URL("assets/audio/",base);
          if(url.href.startsWith(packagedAudio.href))return url.href;
        }
      }catch(_){}
    }
    return "";
  }
  function creditsVolume(){
    const level=Number(window.CCGSound?.getMusicLevel?.());
    return Number.isFinite(level)?Math.max(0,Math.min(.45,level)):.12;
  }
  if(!window.CCGEndCreditsMusic){
    window.CCGEndCreditsMusic={
      play({reason}={}){
        if(reason!=="campaign-complete"||window.CCGSound?.isEnabled?.()===false)return false;
        const volume=creditsVolume();
        if(volume<=0){stopCreditsAudio();return false}
        if(creditsAudio&&!creditsAudio.paused){creditsAudio.volume=volume;return true}
        const url=creditsAudioUrl();
        if(!url)return false;
        try{
          stopCreditsAudio();
          const audio=new Audio(url);
          audio.preload="none";audio.loop=true;audio.volume=volume;
          creditsAudio=audio;
          window.CCGLostSizzlerMusicBus?.claim?.("end-credits",stopCreditsAudio);
          const started=audio.play();
          started?.catch?.(()=>{if(creditsAudio===audio)stopCreditsAudio()});
          return true;
        }catch(_){stopCreditsAudio();return false}
      },
      stop:stopCreditsAudio,
      syncVolume(value){
        const level=Number(value);
        const volume=Number.isFinite(level)?Math.max(0,Math.min(.45,level)):creditsVolume();
        if(volume<=0){stopCreditsAudio();return false}
        if(creditsAudio)creditsAudio.volume=volume;
        return true;
      },
      isPlaying(){return Boolean(creditsAudio&&!creditsAudio.paused)}
    };
  }
  window.addEventListener?.("pagehide",()=>window.CCGEndCreditsMusic?.stop?.(),{once:true});

  function campaignComplete(){
    return run?.campaignComplete===true;
  }

  // R130 is strictly end-screen presentation, after canonical endRun has
  // resolved the game outcome. No rewards or save state change here.
  function finalRunHighlights(){
    const count=value=>Math.max(0,Math.floor(Number(value)||0));
    const elapsed=Math.floor(count(run?.elapsed)/1000);
    const minutes=Math.floor(elapsed/60),seconds=elapsed%60;
    return {
      floor:count(window.CCG_CONFIG?.maxFloors||15),
      level:count(p1?.level)||1,
      score:count(score),
      kills:count(run?.stats?.kills),
      secrets:count(run?.stats?.secrets),
      elapsed:`${minutes}:${String(seconds).padStart(2,"0")}`
    };
  }
  // The campaign result has already been resolved. Read the canonical
  // floor catalogue without changing the live run or allocating rewards.
  function r286CampaignChronicle(highlights){
    const count=Math.max(1,Math.min(15,Math.floor(Number(highlights?.floor)||15)));
    return Array.from({length:count},(_,index)=>{
      const floor=index+1;
      let name="";
      try{name=String(PGR.floorInfo?.({floor})?.name||"")}catch(_){}
      return {floor,name:name||"Floor "+floor,final:floor===count};
    });
  }
  // Share the earned Floor 15 result, not the generic game introduction.
  // This is presentation-only: it never changes score, save or completion state.
  function completionShareUrl(){
    const fallback="https://www.cheekycommodoregamer.co.uk/arcade/c64-dungeon-carnage/";
    try{
      const url=new URL(location.href);
      // Never distribute temporary local origins, query credentials or fragments.
      if(url.protocol!=="https:"||!["www.cheekycommodoregamer.co.uk","cheekycommodoregamer.co.uk"].includes(url.hostname)||url.port||url.username||url.password)return fallback;
      if(!/^\/arcade\/(?:c64-dungeon-carnage|lost-sizzler)\/(?:index\.html)?$/.test(url.pathname))return fallback;
      url.search="";url.hash="";
      return url.href;
    }catch(_){return fallback}
  }
  async function shareCompletion(){
    if(!campaignComplete())return;
    const result=finalRunHighlights(),url=completionShareUrl();
    const message=`I completed all ${result.floor} floors of C64 Dungeon Carnage with ${result.score.toLocaleString("en-GB")} points, hero level ${result.level}, ${result.kills} enemies defeated and a time of ${result.elapsed}.`;
    try{
      if(navigator.share){
        await navigator.share({title:"C64 Dungeon Carnage — Campaign Complete",text:message,url});
        return;
      }
      if(navigator.clipboard?.writeText){
        await navigator.clipboard.writeText(`${message}\n${url}`);
        showToast("COMPLETION COPIED","Your final result and game link were copied.","green");
        return;
      }
    }catch(error){if(error?.name==="AbortError")return}
    showToast("SHARE COMPLETION",`${message}\n${url}`,"cyan");
  }
  function renderCompletionCredits(){
    if(!UI?.endText)return;
    const existing=document.getElementById("v108-completion-credits");
    if(!campaignComplete()){existing?.remove();return}
    // The asynchronous C64 slug lookup renders retro credits again. Do not
    // restart music, replace DOM or restart the ceremony when it finishes.
    if(existing)return;
    const highlights=finalRunHighlights(),crimson=awardCrimsonReward(),journey=r400JourneyStats(run);
    const chronicle=r286CampaignChronicle(highlights).map(row=>`<li class="${row.final?"r286-final-depth":""}"><span class="r286-depth-seal" aria-hidden="true">${String(row.floor).padStart(2,"0")}</span><span class="r286-depth-copy"><b>${esc(row.name)}</b><small>${row.final?"CITADEL CLEARED":"FLOOR CLEARED"}</small></span><span class="r286-depth-check" aria-hidden="true">✓</span></li>`).join("");
    updateCrimsonMenu();
    UI.endText.insertAdjacentHTML("afterbegin",`<section id="v108-completion-credits" class="v104-retro-credits v108-completion-credits v130-finale" aria-labelledby="v130-victory-heading">
      <div class="v130-cinematic-header">
        <span class="v130-victory-kicker">FLOOR ${highlights.floor} — THE FINAL DESCENT</span>
        <span class="v130-victory-mark" aria-hidden="true">${r400VictoryRelic()}</span>
        <h3 id="v130-victory-heading">CAMPAIGN COMPLETE — BLOOD CITADEL CLEARED</h3>
        <p class="v130-victory-lead">The Blood Archivist is defeated. The Iron, Bone and Ash keys have served their purpose, and your escape from the Citadel is complete.</p>
      </div>
      <div class="r400-victory-banner"><span>THE CRIMSON DUNGEONHEART</span><strong>FIFTEEN FLOORS · ONE COMPLETED QUEST</strong><small>Victory recorded in your adventure chronicle.</small></div>
      <div class="v130-final-chapters" aria-label="Campaign finale">
        <article class="v130-final-chapter"><b>01</b><div><strong>THE THREE KEYS</strong><span>Iron. Bone. Ash. The journey through all ${highlights.floor} floors is over.</span></div></article>
        <article class="v130-final-chapter"><b>02</b><div><strong>THE LAST GUARDIAN</strong><span>The Citadel's final keeper has fallen. The path out is yours.</span></div></article>
        <article class="v130-final-chapter"><b>03</b><div><strong>THE RECORD REMAINS</strong><span>Your defeated enemies and recovered Commodore classics are listed below.</span></div></article>
      </div>
      <section class="r286-campaign-chronicle" aria-labelledby="r286-chronicle-title">
        <div class="r286-chronicle-heading"><div><span>THE DUNGEON CONQUERED</span><h4 id="r286-chronicle-title">The fifteen-floor journey</h4></div><strong>${highlights.floor}/${highlights.floor}</strong></div>
        <ol class="r286-depth-list">${chronicle}</ol>
      </section>
      <div class="v155-crimson-reward" role="status"><strong>CRIMSON DUNGEONHEART</strong><span>${crimson?"PERMANENT TITLE — "+esc(crimson.title):"Victory recorded, but permanent reward could not be saved on this device."}</span></div>
      <div class="v130-victory-scoreboard" aria-label="Final run highlights">
        <div><strong>${highlights.score.toLocaleString("en-GB")}</strong><span>FINAL SCORE</span></div>
        <div><strong>${highlights.level}</strong><span>HERO LEVEL</span></div>
        <div><strong>${highlights.kills}</strong><span>ENEMIES DEFEATED</span></div>
        <div><strong>${highlights.secrets}</strong><span>SECRETS FOUND</span></div>
        <div><strong>${highlights.elapsed}</strong><span>RUN TIME</span></div>
      </div>
      ${journey.length?`<section class="r400-journey" aria-labelledby="r400-journey-heading"><h4 id="r400-journey-heading">THE ADVENTURER'S RECORD</h4><dl>${journey.map(row=>`<div><dt>${esc(row.name)}</dt><dd>${row.value.toLocaleString("en-GB")}</dd></div>`).join("")}</dl></section>`:""}
      <div class="v130-credits-navigation" aria-label="Jump to detailed credits">
        <button type="button" id="v130-jump-bestiary">Skip Ceremony — Enemy Bestiary</button>
        <button type="button" id="v130-jump-pickups">C64 Games Collected</button>
        <button type="button" id="v155-credits-music">Play / Pause Credits Music</button>
        <button type="button" id="v155-skip-credits">Skip Credits — Return to Menu</button>
      </div>
      <div class="v155-itch-release"><b>DOWNLOADABLE EDITION</b>${releaseDownloadAction()}</div>
      <div class="v108-special-thanks"><b>SPECIAL THANKS</b><span>Patreon and long-term supporters, including AZALEA and CPU, for supporting C64 Dungeon Carnage and the Cheeky Commodore Gamer channel.</span></div>
      <div class="v108-special-thanks" aria-label="Artwork credits"><b>ARTWORK CREDIT</b><span>Treasure chest artwork: Will Tice — Super Pixel Objects Sample (free edition). More third-party artwork credits are included with the game.</span></div>
      <div class="v108-end-actions">
        <button id="v108-end-share" type="button" class="primary">Share Completion</button>
        <a href="https://www.paypal.com/donate/?hosted_button_id=LGG86ZV9P4YKL" target="_blank" rel="noopener noreferrer">Donate / Buy Joe a Beer</a>
        <a href="mailto:info@cheekycommodoregamer.co.uk?subject=C64%20Dungeon%20Carnage%20Feedback">Send Feedback</a>
        <a href="https://www.cheekycommodoregamer.co.uk/support.html" target="_blank" rel="noopener noreferrer">CCG Support Page</a>
      </div>
      <small>Completion sharing uses the public game-page URL without private access parameters. Continue scrolling for the actual enemy sprites and retro game pickups from your run.</small>
    </section>`);
    const jump=(buttonId,targetId)=>{
      document.getElementById(buttonId)?.addEventListener("click",()=>{
        const target=document.getElementById(targetId);
        if(!target)return;
        target.setAttribute("tabindex","-1");
        target.scrollIntoView({behavior:"auto",block:"start"});
        target.focus({preventScroll:true});
      });
    };
    jump("v130-jump-bestiary","v106-enemy-credits");
    jump("v130-jump-pickups","v104-retro-credits");
    document.getElementById("v155-credits-music")?.addEventListener("click",()=>{
      const music=window.CCGEndCreditsMusic;
      if(music?.isPlaying?.())music.stop?.();
      else music?.play?.({reason:"campaign-complete",run});
    });
    document.getElementById("v155-skip-credits")?.addEventListener("click",()=>{
      window.CCGEndCreditsMusic?.stop?.();
      document.getElementById("again-btn")?.click?.();
    });
    document.getElementById("v108-end-share")?.addEventListener("click",()=>shareCompletion());
    if(!run.v108CreditsMusicStarted){
      run.v108CreditsMusicStarted=true;
      try{window.CCGEndCreditsMusic?.play?.({reason:"campaign-complete",run})}catch(_){}
    }
  }

  function renderRetroCredits(){
    if(!UI?.endText)return;
    renderEnemyCredits();
    const history=gameHistory();
    const counts=new Map();
    for(const raw of history){const title=String(raw||"").trim();if(title)counts.set(title,(counts.get(title)||0)+1)}
    const entries=[...counts.entries()];
    const block=entries.length
      ? entries.map(([title,count])=>{const slug=gameSlugs.get(normalTitle(title)),link=slug?`<a href="/games/${encodeURIComponent(slug)}/" target="_blank" rel="noopener noreferrer">View game page</a>`:"";return `<div class="v104-credit-game"><span>▸ ${esc(title)}</span><span class="v104-credit-actions">${count>1?`<b>×${count}</b>`:""}${link}</span></div>`}).join("")
      : '<div class="v104-credit-empty"><b>None collected.</b> Look for glowing boxed pickups marked C64 and labelled with a game title, then walk over one to register it. Keys, ammo, doors and ordinary loot do not count.</div>';
    const note=entries.length?'<small>Every title you picked up during this run is shown here, even if it was later lost with an unrecovered death cache.</small>':"";
    const old=document.getElementById("v104-retro-credits");
    const content=`<h3>C64 GAME PICKUPS COLLECTED THIS RUN — ${history.length}</h3>${block}${note}`;
    // Preserve the focused section node during async slug-link enrichment.
    // Only its contents change; skip links retain a stable keyboard target.
    if(old){if(old.innerHTML!==content)old.innerHTML=content}
    else UI.endText.insertAdjacentHTML("beforeend",`<section id="v104-retro-credits" class="v104-retro-credits">${content}</section>`);
    renderCompletionCredits();
  }

  if(typeof endRun==="function"){
    const originalEndRun=endRun;
    endRun=function endRunV104RetroCredits(){
      const result=originalEndRun.apply(this,arguments);
      renderRetroCredits();
      const endedRun=run,endedText=UI?.endText;
      loadGameSlugs().then(()=>{
        if(endedRun&&run===endedRun&&mode==="ended"&&UI?.endText===endedText&&!UI?.end?.classList.contains("hidden"))renderRetroCredits();
      });
      return result;
    };
  }

  const style=document.createElement("style");
  style.id="lost-sizzler-v104-final-ui-style";
  style.textContent=`
    .v104-retro-credits{margin-top:18px;padding:14px;border:1px solid rgba(255,216,90,.5);background:rgba(15,9,20,.72);text-align:left}
    .v104-retro-credits h3{margin:0 0 10px;color:#ffd85a;font-size:13px;letter-spacing:.6px}
    .v104-credit-game{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px dotted rgba(255,255,255,.12);color:#faf4ff;font-size:11px;line-height:1.35}
    .v104-credit-actions{display:flex;align-items:center;gap:10px}.v104-credit-game b{color:#6cecff}.v104-credit-game a{color:#ffd85a;text-decoration:underline;text-underline-offset:2px}.v104-credit-empty{color:#b9aec8;font-size:11px}.v104-retro-credits small{display:block;margin-top:10px;color:#9f93ad;font-size:9px;line-height:1.45}.v108-completion-credits p{margin:0 0 12px;color:#faf4ff;font-size:11px;line-height:1.5}.v108-special-thanks{display:grid;gap:5px;padding:10px;border:1px solid rgba(255,216,90,.28);background:rgba(255,216,90,.06);font-size:10px;line-height:1.45}.v108-special-thanks b{color:#ffd85a}.v108-end-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.v108-end-actions a,.v108-end-actions button{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:8px 10px;border:1px solid rgba(108,236,255,.42);background:rgba(108,236,255,.08);color:#faf4ff;text-decoration:none;font-size:10px}.v108-end-actions .primary{border-color:rgba(255,216,90,.55);background:rgba(255,216,90,.12);color:#ffd85a}

    .v155-permanent-title{margin:8px 0;color:#ffd85a;font-size:11px;text-align:center;letter-spacing:.5px}
    .v155-crimson-reward{display:grid;gap:7px;margin:14px 0;padding:15px;text-align:center;border:1px solid #e7a56b;background:linear-gradient(125deg,rgba(130,13,30,.4),rgba(246,191,102,.08));color:#ffe7c3}
    .v155-crimson-reward strong{font-size:16px;letter-spacing:1.4px}.v155-crimson-reward span{font-size:12px}
    .v155-itch-release{display:grid;gap:6px;margin:14px 0;padding:12px;border:1px solid rgba(255,216,90,.35);font-size:11px;color:#dfd1ca}
    .v155-itch-release b{color:#ffd85a}.v155-itch-release a{color:#6cecff;text-decoration:underline}
    /* R130 finale: simple transform/opacity only; no timers or new game loops. */
    .v130-finale{position:relative;overflow:hidden;border-color:rgba(255,138,88,.7);background:linear-gradient(155deg,#210e17 0%,#100910 48%,#080c17 100%);box-shadow:inset 0 0 0 1px rgba(255,216,90,.08)}
    .v130-cinematic-header{text-align:center;padding:16px 8px 22px;border-bottom:1px solid rgba(255,216,90,.3)}
    .v130-victory-kicker{display:block;font-size:10px;letter-spacing:2.5px;color:#f6af78;font-weight:900}
    .v130-victory-mark{display:grid;place-items:center;height:112px;margin:12px auto;color:#ffd85a}
    .v130-mark-ring{display:grid;place-items:center;width:94px;height:94px;border:3px solid #d17d4e;outline:1px solid rgba(255,216,90,.6);outline-offset:6px;transform:rotate(45deg);box-shadow:0 0 21px rgba(222,64,47,.24),inset 0 0 18px rgba(160,34,31,.18)}
    .v130-mark-core{display:grid;place-items:center;width:57px;height:57px;border:2px solid #ffd85a;transform:rotate(-45deg);font:bold 24px/1 Consolas,'Courier New',monospace;color:#fff2c5;text-shadow:0 0 14px rgba(255,216,90,.5)}
    .v130-cinematic-header h3{color:#fff1d8;font-size:clamp(16px,3vw,27px);line-height:1.2;margin:0 auto 12px;letter-spacing:1.2px;max-width:680px}
    .v130-victory-lead{max-width:590px;margin:0 auto!important;color:#e5c4b9!important;font-size:12px!important}
    .v130-final-chapters{display:grid;gap:10px;margin:18px auto}
    .v130-final-chapter{display:flex;gap:12px;align-items:center;padding:12px;background:rgba(3,3,10,.6);border-left:3px solid #c76a4b;animation:v130-ceremony-enter .7s ease-out both}
    .v130-final-chapter:nth-child(2){animation-delay:.65s;border-left-color:#eb9948}
    .v130-final-chapter:nth-child(3){animation-delay:1.3s;border-left-color:#ffd85a}
    .v130-final-chapter>b{font:bold 24px/1 Consolas,'Courier New',monospace;color:#ecad73;min-width:40px}
    .v130-final-chapter div{display:grid;gap:4px;text-align:left}
    .v130-final-chapter strong{font-size:11px;letter-spacing:1.2px;color:#fff0d0}
    .v130-final-chapter span{font-size:11px;line-height:1.5;color:#c4b4c6}
    .v130-victory-scoreboard{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:18px 0}
    .v130-victory-scoreboard>div{display:grid;gap:7px;place-items:center;align-content:center;min-height:72px;padding:9px 4px;text-align:center;background:rgba(255,255,255,.05);border:1px solid rgba(255,216,90,.18)}
    .v130-victory-scoreboard strong{font:bold clamp(15px,2.4vw,22px)/1 Consolas,'Courier New',monospace;color:#fff2ce}
    .v130-victory-scoreboard span{font-size:9px;line-height:1.3;letter-spacing:.5px;color:#cfbcae}
    .v130-credits-navigation{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:16px 0 20px}
    .v130-credits-navigation button{min-height:40px;padding:8px 12px;background:rgba(255,216,90,.1);border:1px solid rgba(255,216,90,.45);color:#ffdfa0;font:bold 11px/1.3 Consolas,'Courier New',monospace;cursor:pointer}
    .v130-credits-navigation button:hover,.v130-credits-navigation button:focus-visible{background:rgba(255,216,90,.22);outline:2px solid #ffd85a;outline-offset:2px}
    .r286-campaign-chronicle{position:relative;margin:22px 0;padding:16px;border:1px solid #98734e;background:linear-gradient(155deg,#2a221c,#17161a 48%,#231b19);box-shadow:inset 0 0 0 3px #100e10}
    .r286-chronicle-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:12px;border-bottom:1px solid #6b5741;text-align:left}
    .r286-chronicle-heading span{font-size:9px;font-weight:bold;letter-spacing:1.4px;color:#d5b488}
    .r286-chronicle-heading h4{margin:4px 0 0;font-size:clamp(14px,2.4vw,20px);color:#f2dfb8}
    .r286-chronicle-heading>strong{font:bold 23px/1 Consolas,'Courier New',monospace;color:#f0d39a}
    .r286-depth-list{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:0;margin:12px 0 0}
    .r286-depth-list li{display:flex;align-items:center;gap:7px;min-width:0;padding:8px 6px;background:#1b191a;border:1px solid #574b3c;animation:v130-ceremony-enter .55s ease-out both}
    .r286-depth-seal{display:grid;place-items:center;flex:0 0 29px;height:29px;font:bold 13px/1 Consolas,'Courier New',monospace;color:#ecd0a0;border:1px solid #987650;background:linear-gradient(140deg,#584235,#292320)}
    .r286-depth-copy{display:grid;gap:3px;flex:1;min-width:0}.r286-depth-copy b{font-size:10px;line-height:1.3;color:#ece0cd;overflow-wrap:anywhere}.r286-depth-copy small{margin:0!important;font-size:8px!important;letter-spacing:.3px;color:#b3a28b!important}
    .r286-depth-check{font-size:13px;color:#b4c89c}.r286-depth-list li.r286-final-depth{border-color:#c38b51;background:linear-gradient(125deg,#4a2227,#2a2020)}.r286-final-depth .r286-depth-seal{border-color:#e3bc77;color:#fff0c7}
    @media(max-width:680px){.r286-depth-list{grid-template-columns:repeat(2,minmax(0,1fr))}.r286-campaign-chronicle{padding:10px}.r286-depth-list li.r286-final-depth{grid-column:1/-1}}
    @media(max-width:340px){.r286-depth-list{grid-template-columns:1fr}}
    @media(prefers-reduced-motion:reduce){.r286-depth-list li{animation:none!important;transform:none!important}}
    @keyframes v130-ceremony-enter{from{opacity:.1;transform:translateY(9px)}to{opacity:1;transform:translateY(0)}}
    @media(max-width:680px){.v130-victory-scoreboard{grid-template-columns:repeat(2,minmax(0,1fr))}.v130-victory-scoreboard>div:last-child{grid-column:span 2}.v130-victory-kicker{letter-spacing:1.1px}.v130-final-chapter{padding:10px 8px}}
    @media(prefers-reduced-motion:reduce){.v130-final-chapter{animation:none!important;transform:none!important}}

    #end>.panel{width:min(1060px,96%)!important;max-height:min(92vh,880px);overflow:auto}
    .v130-finale .v130-victory-mark{height:144px;margin:10px auto 18px}
    .r400-victory-relic{width:144px;height:144px;filter:drop-shadow(0 0 15px rgba(201,71,67,.42));image-rendering:pixelated}
    .r400-victory-banner{display:grid;gap:6px;text-align:center;padding:15px 10px;margin:16px 0;background:linear-gradient(125deg,#48232a,#26151c 55%,#36271d);border:1px solid #a67d4d;box-shadow:inset 0 0 0 3px #170e16}
    .r400-victory-banner>span{font-size:10px;letter-spacing:2px;color:#f0be83}.r400-victory-banner>strong{font:700 clamp(15px,2.4vw,24px)/1.25 Georgia,serif;color:#fff1cf}.r400-victory-banner>small{margin:0;color:#cfb3a3;font-size:11px}
    .r400-journey{margin:16px 0;padding:14px;border:1px solid #886343;background:linear-gradient(135deg,#302321,#19141a);text-align:left}
    .r400-journey h4{margin:0 0 10px;color:#efd3a1;font-size:13px;letter-spacing:1px}
    .r400-journey dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 16px;margin:0}
    .r400-journey dl>div{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:7px 0;border-bottom:1px solid #5a4739;min-width:0}
    .r400-journey dt{font-size:12px;color:#e2d2c5;overflow-wrap:anywhere}.r400-journey dd{margin:0;font:bold 15px/1 Consolas,monospace;color:#ffe6ab}
    .r400-ledger-summary{font-size:11px;color:#d4c4da;line-height:1.4;margin:0 0 12px}
    .v106-enemy-avatar-canvas[hidden]{display:none!important}
    @media(max-width:540px){.r400-journey dl{grid-template-columns:1fr}.r400-journey{padding:10px}.v130-finale .v130-victory-mark{height:112px}.r400-victory-relic{width:112px;height:112px}}
    @media(prefers-reduced-motion:reduce){.r400-victory-relic{filter:none}}
    .v106-enemy-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:8px}.v106-enemy-credit{display:grid;grid-template-columns:58px 1fr;gap:10px;align-items:center;padding:8px;border:1px solid rgba(108,236,255,.18);background:rgba(3,2,5,.42)}.v106-enemy-credit.named{border-color:rgba(255,216,90,.38)}.v106-enemy-avatar{position:relative;display:grid;place-items:center;width:54px;height:54px;border:1px solid rgba(108,236,255,.45);background:#120c1b;overflow:hidden}.v106-enemy-credit.named .v106-enemy-avatar{border-color:#ffd85a}.v106-enemy-avatar img,.v106-enemy-avatar-fallback,.v106-enemy-avatar-canvas{position:absolute;inset:0;width:100%;height:100%}.v106-enemy-avatar img{z-index:1;object-fit:cover;image-rendering:pixelated}.v106-enemy-avatar-fallback{z-index:1;display:grid;place-items:center;color:#6cecff;font-weight:bold;font-size:12px;background:radial-gradient(circle at 50% 35%,#2f2550,#090611 72%)}.v106-enemy-avatar-canvas{z-index:2;image-rendering:pixelated}.v106-enemy-credit h4{margin:0;color:#faf4ff;font-size:11px}.v106-enemy-credit h4 b{color:#ffd85a}.v106-enemy-credit p{margin:3px 0 0;color:#9f93ad;font-size:9px}.v106-enemy-credit small{margin-top:3px;color:#6cecff;font-size:9px}
  `;
  document.head.appendChild(style);
  document.getElementById("again-btn")?.addEventListener("click",()=>window.CCGEndCreditsMusic?.stop?.());
  updateCrimsonMenu();
  loadGameSlugs();
})();
