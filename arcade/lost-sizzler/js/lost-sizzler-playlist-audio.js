(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_PLAYLIST_AUDIO__||!window.CCGSound)return;
  window.__CCG_LOST_SIZZLER_PLAYLIST_AUDIO__=true;

  const base=window.CCGSound;
  const original={
    start:typeof base.start==="function"?base.start.bind(base):null,
    startMusic:typeof base.startMusic==="function"?base.startMusic.bind(base):null,
    stopMusic:typeof base.stopMusic==="function"?base.stopMusic.bind(base):null,
    toggle:typeof base.toggle==="function"?base.toggle.bind(base):null,
    isEnabled:typeof base.isEnabled==="function"?base.isEnabled.bind(base):null,
    sfx:typeof base.sfx==="function"?base.sfx.bind(base):null,
    windWhistle:typeof base.windWhistle==="function"?base.windWhistle.bind(base):null
  };

  const assets=window.CCG_AUDIO_ASSETS||{music:{}};
  const FADE_MS=0;
  const TRANSITION_LEAD_SECONDS=.04;
  const RETRY_BASE_MS=4000;
  const RETRY_MAX_MS=60000;
  const STATE_KEYS=["normal","danger","sanctuary","named","stalker"];
  const LEGACY_ADMIN_KEYS={normal:"exploration",danger:"danger",sanctuary:"sanctuary",named:"named",stalker:"stalker"};

  let enabled=original.isEnabled?Boolean(original.isEnabled()):true;
  let started=false;
  let roomMood="normal";
  let stalkerNear=false;
  let stalkerSight=false;
  let musicLevel=.14;
  let current=null;
  let fadingOut=null;
  let fadeTimer=null;
  let retryTimer=null;
  let fallbackActive=false;
  let pendingGestureState="";
  const stateSlots=new Map();
  const lastByState=new Map();
  const failures=new Map();

  const musicBus=window.CCGLostSizzlerMusicBus||(()=>{
    let owner="",stopper=null;
    return window.CCGLostSizzlerMusicBus={
      claim(nextOwner,nextStopper){if(owner&&owner!==nextOwner)try{stopper?.()}catch(_){}owner=String(nextOwner||"");stopper=typeof nextStopper==="function"?nextStopper:null;return owner},
      release(releasingOwner){if(owner!==String(releasingOwner||""))return false;owner="";stopper=null;return true},
      get owner(){return owner}
    };
  })();

  const asList=value=>Array.isArray(value)?value.filter(Boolean):(value?[value]:[]);
  const unique=list=>[...new Set(list.map(String).filter(Boolean))];
  const normaliseState=value=>STATE_KEYS.includes(value)?value:"normal";
  const isMeteredRemoteTrack=url=>{
    try{
      const parsed=new URL(String(url||""),location.href);
      return /\.supabase\.co$/i.test(parsed.hostname)&&/\/storage\/v1\/object\//.test(parsed.pathname)&&/\/music\//.test(parsed.pathname)
    }catch(_){return false}
  };

  /* Test and standalone releases must not fetch production CDN songs, even
   * when asset-overrides.js pins a hardcoded Supabase music URL. */
  const isLocalPlaybackHost=()=>{
    let host=String(location.hostname||"").toLowerCase().replace(/\.$/,"");
    // The URL parser canonicalizes mapped IPv4 and expanded IPv6 spellings.
    if(host.includes(":"))try{host=new URL(`http://${host.startsWith("[")?host:`[${host}]`}`).hostname}catch(_){}
    return host==="localhost"||host.endsWith(".localhost")||host==="::1"||host==="[::1]"||host==="::"||host==="[::]"||host==="0.0.0.0"
      ||/^127(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(host)
      ||/^\[::ffff:(?:7f[0-9a-f]{2}:[0-9a-f]{1,4}|0:0)\]$/.test(host);
  };

  function remoteProductionAudioDisabled(){
    try{
      return window.CCGDungeonCarnageItchPackage===true
        || location.protocol==="file:"
        || isLocalPlaybackHost()
        || navigator.webdriver===true
        || /HeadlessChrome/i.test(String(navigator.userAgent||""));
    }catch(_){return true}
  }

  function safeMusicSources(sources){
    const list=unique(sources);
    if(!remoteProductionAudioDisabled())return list;
    return list.filter(url=>!isMeteredRemoteTrack(url));
  }

  function adminAudioPending(){
    try{
      const policy=window.CCGLostSizzlerRemoteMediaPolicy;
      return Boolean(policy&&typeof policy.remoteMediaAllowed==="function"&&policy.remoteMediaAllowed()&&window.CCG_ADMIN_AUDIO_READY!==true)
    }catch(_){return false}
  }

  function customSources(state){
    const override=window.CCG_ASSET_OVERRIDES?.audio?.music||{};
    const admin=window.CCG_ADMIN_AUDIO||{};
    const legacy=LEGACY_ADMIN_KEYS[state];
    return safeMusicSources([
      ...asList(override.playlists?.[state]),
      ...asList(override[legacy]),
      ...asList(admin.playlists?.[state]),
      ...asList(admin[legacy])
    ]);
  }

  function packagedSources(state){
    const legacy=LEGACY_ADMIN_KEYS[state],music=assets.music||{};
    return safeMusicSources([
      ...asList(music.playlists?.[state]),
      ...asList(music[state]),
      ...asList(music[legacy])
    ]);
  }

  function categorySources(state){
    const custom=customSources(state);
    if(custom.length)return custom;
    if(adminAudioPending())return [];
    return packagedSources(state);
  }

  const soundtrackOwned=state=>categorySources(state).length>0;

  function desiredState(){return stalkerNear?"stalker":roomMood}

  function publishMusicState(reason,detail={}){
    const state=desiredState();
    try{
      window.dispatchEvent(new CustomEvent("ccg:music-state",{detail:{
        reason:String(reason||""),
        state,
        roomMood,
        stalkerNear:Boolean(stalkerNear),
        stalkerSight:Boolean(stalkerSight),
        namedEnemy:"",
        asset:String(current?.url||""),
        useMusicAssets:true,
        uploaded:Boolean(current?.url&&customSources(state).includes(current.url)),
        paused:Boolean(current?.audio?.paused??true),
        pendingGestureState,
        at:performance.now(),
        ...detail
      }}))
    }catch(_){}
  }

  function targetVolume(state){
    const multiplier=state==="stalker"?(stalkerSight?1.15:1.05):state==="danger"||state==="named"?1.05:1;
    return Math.max(0,Math.min(.45,musicLevel*multiplier));
  }

  function failureInfo(url){return failures.get(url)||{count:0,retryAt:0}}

  function recordFailure(url){
    if(!url)return;
    const previous=failureInfo(url),count=Math.min(8,previous.count+1),delay=Math.min(RETRY_MAX_MS,RETRY_BASE_MS*Math.pow(2,count-1));
    failures.set(url,{count,retryAt:Date.now()+delay});
  }

  function clearFailure(url){if(url)failures.delete(url)}

  function pickTrack(state){
    const list=categorySources(state);
    if(!list.length)return "";
    const now=Date.now(),available=list.filter(url=>failureInfo(url).retryAt<=now);
    if(!available.length)return "";
    if(available.length===1){lastByState.set(state,available[0]);return available[0]}
    const last=lastByState.get(state);
    const choices=available.filter(url=>url!==last);
    const pool=choices.length?choices:available;
    const selected=pool[Math.floor(Math.random()*pool.length)];
    lastByState.set(state,selected);
    return selected;
  }

  function nextRetryDelay(state){
    const list=categorySources(state);
    if(!list.length)return RETRY_MAX_MS;
    const now=Date.now(),times=list.map(url=>failureInfo(url).retryAt).filter(value=>value>now);
    if(!times.length)return RETRY_BASE_MS;
    return Math.max(1000,Math.min(RETRY_MAX_MS,Math.min(...times)-now));
  }

  function startFallback(){
    fallbackActive=false;
    return false;
  }

  function stopFallback(){
    if(!fallbackActive)return;
    fallbackActive=false;
    try{original.stopMusic?.()}catch(_){}
  }

  function clearRetry(){
    if(retryTimer){clearTimeout(retryTimer);retryTimer=null}
  }

  function scheduleRetry(state){
    clearRetry();
    if(!enabled||!started)return;
    stopFallback();
    retryTimer=setTimeout(()=>{
      retryTimer=null;
      if(!enabled||!started||desiredState()!==state)return;
      transition(true,true);
    },nextRetryDelay(state));
  }

  function pauseSlot(slot){
    if(!slot||slot.destroyed)return;
    try{
      slot.audio.pause();
      slot.audio.volume=targetVolume(slot.state);
    }catch(_){}
    slot.advancing=false;
  }

  function destroySlot(slot){
    if(!slot||slot.destroyed)return;
    slot.destroyed=true;
    if(stateSlots.get(slot.state)===slot)stateSlots.delete(slot.state);
    try{
      slot.audio.pause();
      slot.audio.removeAttribute("src");
      slot.audio.load();
    }catch(_){}
  }

  function cancelFade(){
    if(fadeTimer){clearInterval(fadeTimer);fadeTimer=null}
    if(fadingOut&&fadingOut!==current)pauseSlot(fadingOut);
    fadingOut=null;
    if(current&&!current.destroyed)current.audio.volume=targetVolume(current.state);
  }

  function updateVolumes(){
    for(const [state,slot] of stateSlots){
      if(slot&&!slot.destroyed)slot.audio.volume=targetVolume(state);
    }
  }

  function finishPrevious(previous,next){
    if(!previous||previous===next)return;
    if(stateSlots.get(previous.state)===previous)pauseSlot(previous);
    else destroySlot(previous);
  }

  function fadeBetween(previous,next){
    cancelFade();
    finishPrevious(previous,next);
    next.audio.volume=targetVolume(next.state);
    fadingOut=null;
  }

  function armAdvance(slot){
    if(slot.armed)return;
    slot.armed=true;
    slot.audio.addEventListener("playing",()=>{
      if(slot.destroyed||current!==slot)return;
      if(pendingGestureState===slot.state)pendingGestureState="";
      clearFailure(slot.url);
      stopFallback();
      publishMusicState("playing-event")
    });
    if(!slot.meteredRemote){
      const advance=()=>{
        if(slot.destroyed||current!==slot||slot.advancing||!Number.isFinite(slot.audio.duration))return;
        if(slot.audio.duration-slot.audio.currentTime>TRANSITION_LEAD_SECONDS)return;
        slot.advancing=true;
        transition(true,true);
      };
      slot.audio.addEventListener("timeupdate",advance);
      slot.audio.addEventListener("ended",()=>{
        if(!slot.destroyed&&current===slot&&!slot.advancing){slot.advancing=true;transition(true,true)}
      });
    }
    slot.audio.addEventListener("error",()=>{
      if(slot.destroyed||current!==slot||slot.advancing)return;
      recordFailure(slot.url);
      slot.advancing=true;
      transition(true,true);
    });
  }

  function makeSlot(state,url){
    const audio=new Audio(url),meteredRemote=isMeteredRemoteTrack(url);
    /* Remote CDN songs are chosen once per state for this run and loop locally.
     * That preserves soundtrack variety between runs without downloading another
     * multi-megabyte Supabase MP3 every time a song reaches its end. */
    audio.preload=meteredRemote?"none":"metadata";
    audio.loop=meteredRemote;
    audio.muted=false;
    audio.volume=targetVolume(state);
    audio.playbackRate=1;
    audio.playsInline=true;
    const slot={audio,state,url,meteredRemote,advancing:false,armed:false,destroyed:false,playAttempt:0};
    armAdvance(slot);
    return slot;
  }

  function prepareSlotForPlay(slot){
    if(!slot||slot.destroyed)return false;
    try{
      slot.audio.muted=false;
      slot.audio.volume=targetVolume(slot.state);
      if(Number(slot.audio.readyState||0)===0)slot.audio.load();
      return true;
    }catch(_){return false}
  }

  function ensureStateSlot(state,advance=false){
    if(!advance){
      const existing=stateSlots.get(state);
      if(existing&&!existing.destroyed&&categorySources(state).includes(existing.url))return{slot:existing,replaced:null,created:false};
    }
    const replaced=stateSlots.get(state)||null;
    const url=pickTrack(state);
    if(!url)return{slot:null,replaced,created:false};
    const slot=makeSlot(state,url);
    stateSlots.set(state,slot);
    return{slot,replaced,created:true};
  }

  function primeState(state=desiredState()){
    const normalised=normaliseState(state);
    /* Pre-run priming is only for uploaded/custom production tracks. Packaged
     * fallback media must remain untouched until gameplay actually starts. */
    if(!customSources(normalised).length)return false;
    const {slot}=ensureStateSlot(normalised,false);
    if(!slot)return false;
    /* Priming selects the authored track and establishes audible state without
     * forcing a remote fetch. Metered Supabase media keeps preload="none" until
     * the trusted Start Game gesture calls prepareSlotForPlay(). */
    slot.audio.muted=false;
    slot.audio.volume=targetVolume(normalised);
    return true;
  }

  function restorePreviousState(previous,next,replaced){
    destroySlot(next);
    if(previous&&previous!==next&&previous.state!==next.state&&!previous.destroyed){
      current=previous;
      current.advancing=false;
      try{prepareSlotForPlay(current);Promise.resolve(current.audio.play()).catch(()=>{})}catch(_){}
      current.audio.volume=targetVolume(current.state);
      if(replaced&&replaced!==next&&replaced!==previous&&!replaced.destroyed)stateSlots.set(replaced.state,replaced);
      return;
    }
    if(replaced&&replaced!==next)destroySlot(replaced);
    if(previous&&previous!==next)destroySlot(previous);
    current=null;
  }

  /*
   * Every music category owns at most one persistent Audio object. Theme changes
   * pause/fade the old category and resume the new category from its saved
   * currentTime. Failed or missing tracks use bounded exponential retry instead
   * of creating a new Audio object every 250ms forever.
   */
  function transition(force=false,advance=false,gestureRetry=false){
    if(!enabled||!started)return;
    const state=desiredState();
    publishMusicState("transition-request",{gestureRetry:Boolean(gestureRetry),advance:Boolean(advance)});

    if(current?.state===state&&!advance&&!current.destroyed&&categorySources(state).includes(current.url)){
      const active=current;
      active.advancing=false;
      if(active.audio.paused){
        if(!gestureRetry&&soundtrackOwned(state))pendingGestureState=state;
        try{
          prepareSlotForPlay(active);
          const attempt=++active.playAttempt;
          Promise.resolve(active.audio.play()).then(()=>{
            if(active.playAttempt!==attempt||current!==active)return;
            if(pendingGestureState===state)pendingGestureState="";
            clearFailure(active.url);stopFallback();publishMusicState("playing")
          }).catch(error=>{
            if(active.playAttempt!==attempt||current!==active)return;
            pendingGestureState=soundtrackOwned(state)?state:"";
            recordFailure(active.url);
            publishMusicState("play-rejected",{error:String(error?.message||error||"play rejected").slice(0,180)});
            scheduleRetry(state)
          })
        }catch(error){
          if(current===active){
            pendingGestureState=soundtrackOwned(state)?state:"";
            recordFailure(active.url);
            publishMusicState("play-exception",{error:String(error?.message||error||"play exception").slice(0,180)});
            scheduleRetry(state)
          }
        }
      }
      active.audio.volume=targetVolume(state);
      return;
    }

    cancelFade();
    const {slot:next,replaced,created}=ensureStateSlot(state,advance);
    if(!next){
      /* If every authored URL is temporarily in backoff, retain the current
       * production slot and its identity. Destroying it here made the release
       * appear to have no soundtrack between retries even though ownership
       * correctly remained with the pinned production catalogue. */
      if(replaced&&replaced.state===state&&!replaced.destroyed){
        current=replaced;
        replaced.advancing=false;
        pauseSlot(replaced)
      }
      scheduleRetry(state);
      return;
    }
    const previous=current;

    if(next===previous){
      next.advancing=false;
      if(next.audio.paused){
        if(!gestureRetry&&soundtrackOwned(state))pendingGestureState=state;
        try{prepareSlotForPlay(next);const attempt=++next.playAttempt;Promise.resolve(next.audio.play()).then(()=>{if(next.playAttempt!==attempt)return;if(pendingGestureState===state)pendingGestureState="";clearFailure(next.url);stopFallback();publishMusicState("playing")}).catch(error=>{if(next.playAttempt!==attempt)return;pendingGestureState=soundtrackOwned(state)?state:"";recordFailure(next.url);publishMusicState("play-rejected",{error:String(error?.message||error||"play rejected").slice(0,180)});scheduleRetry(state)})}catch(error){pendingGestureState=soundtrackOwned(state)?state:"";recordFailure(next.url);publishMusicState("play-exception",{error:String(error?.message||error||"play exception").slice(0,180)});scheduleRetry(state)}
      }
      next.audio.volume=targetVolume(state);
      return;
    }

    current=next;
    next.advancing=false;
    clearRetry();

    finishPrevious(previous,next);
    stopFallback();
    if(!gestureRetry&&soundtrackOwned(state))pendingGestureState=state;
    try{
      prepareSlotForPlay(next);
      const attempt=++next.playAttempt;
      Promise.resolve(next.audio.play()).then(()=>{
        if(next.playAttempt!==attempt||current!==next)return;
        if(pendingGestureState===state)pendingGestureState="";
        clearFailure(next.url);
        fadeBetween(previous,next);
        publishMusicState("playing");
      }).catch(()=>{
        if(next.playAttempt!==attempt||current!==next)return;
        pendingGestureState=soundtrackOwned(state)?state:"";
        recordFailure(next.url);
        /* Keep the desired production slot authoritative while playback is
         * unavailable. Destroying it here erased the pinned Supabase identity
         * and made diagnostics report an empty URL between bounded retries. */
        next.advancing=false;
        if(replaced&&replaced!==next)destroySlot(replaced);
        if(previous&&previous!==next)pauseSlot(previous);
        publishMusicState("play-rejected");
        scheduleRetry(state);
      });
    }catch(_){
      if(current===next){
        pendingGestureState=soundtrackOwned(state)?state:"";
        recordFailure(next.url);
        next.advancing=false;
        if(replaced&&replaced!==next)destroySlot(replaced);
        if(previous&&previous!==next)pauseSlot(previous);
        publishMusicState("play-exception");
        scheduleRetry(state);
      }
    }
  }

  async function start(){
    // The playlist owns music but the original Web Audio context still owns
    // synthesized sound effects. Resume it on the same trusted gesture.
    if(enabled){try{Promise.resolve(original.start?.()).catch(()=>{})}catch(_){}}
    started=true;
    musicBus.claim("dungeon",()=>stopMusic(false));
    try{original.stopMusic?.()}catch(_){}
    fallbackActive=false;
    primeState(desiredState());
    transition(true,false,true);
    publishMusicState("trusted-start");
    return true;
  }

  function startMusic(){
    started=true;
    musicBus.claim("dungeon",()=>stopMusic(false));
    primeState(desiredState());
    transition(false,false);
  }

  function stopMusic(releaseOwnership=true){
    started=false;
    clearRetry();
    if(fadeTimer){clearInterval(fadeTimer);fadeTimer=null}
    const slots=new Set([...stateSlots.values(),current,fadingOut].filter(Boolean));
    current=null;
    fadingOut=null;
    for(const slot of slots)destroySlot(slot);
    stateSlots.clear();
    failures.clear();
    pendingGestureState="";
    if(fallbackActive){fallbackActive=false;try{original.stopMusic?.()}catch(_){}}
    else{try{original.stopMusic?.()}catch(_){}}
    if(releaseOwnership)musicBus.release("dungeon");
  }

  function setRoomMood(value){
    const next=normaliseState(value);
    if(next===roomMood){
      transition(false,false);
      return;
    }
    roomMood=next;
    transition(false,false);
  }

  function setStalkerNear(value){
    const next=Boolean(value);
    if(next===stalkerNear)return;
    stalkerNear=next;
    transition(false,false);
  }

  function setStalkerSight(value){
    stalkerSight=Boolean(value);
    updateVolumes();
  }

  function setMusicLevel(value){
    /* The legacy engine's music level is a pre-master WebAudio gain (normally
     * .075). Uploaded soundtrack tracks are direct HTMLMediaElement output, so
     * applying the legacy gain 1:1 makes them unnecessarily quiet. Preserve
     * zero/mute and the relative control while compensating for that gain stage. */
    const legacyLevel=Math.max(0,Number(value)||0);
    musicLevel=Math.max(0,Math.min(.45,legacyLevel*2));
    updateVolumes();
    // Keep the separately owned victory cue in sync with the same user slider.
    try{window.CCGEndCreditsMusic?.syncVolume?.(musicLevel)}catch(_){}
  }

  function reconcilePendingGestureState(){
    const slot=current;
    if(slot&&!slot.destroyed&&slot.state===desiredState()&&slot.audio.paused===false&&Number(slot.audio.readyState||0)>=1&&pendingGestureState===slot.state)pendingGestureState="";
    return pendingGestureState
  }

  function retryUploadedMusicOnGesture(event){
    if(!enabled)return false;
    reconcilePendingGestureState();
    const state=desiredState();
    if(!started){
      const launchTarget=event?.target?.closest?.("#solo-btn,#tutorial-zone-btn");
      if(!launchTarget)return false;
      primeState(state);
      const slot=stateSlots.get(state);
      if(slot)prepareSlotForPlay(slot);
      return Boolean(slot);
    }
    if(!pendingGestureState&&!soundtrackOwned(state))return false;
    failures.clear();
    clearRetry();
    pendingGestureState="";
    stopFallback();
    transition(true,false,true);
    return true;
  }

  window.addEventListener("pointerdown",retryUploadedMusicOnGesture,{capture:true});
  window.addEventListener("touchstart",retryUploadedMusicOnGesture,{capture:true,passive:true});
  window.addEventListener("keydown",retryUploadedMusicOnGesture,{capture:true});

  function toggle(){
    enabled=!enabled;
    try{original.stopMusic?.()}catch(_){}
    fallbackActive=false;
    if(enabled){
      started=true;
      musicBus.claim("dungeon",()=>stopMusic(false));
      transition(false,false);
    }else{
      // R155: the credits cue owns a separate Audio element. The global sound
      // switch must silence it immediately, not just the dungeon playlists.
      try{window.CCGEndCreditsMusic?.stop?.()}catch(_){}
      clearRetry();
      cancelFade();
      for(const slot of stateSlots.values())pauseSlot(slot);
    }
    return enabled;
  }

  function windWhistle(...args){
    const result=original.windWhistle?.(...args);
    setTimeout(()=>{try{original.stopMusic?.()}catch(_){}},0);
    return result;
  }

  try{original.stopMusic?.()}catch(_){}

  Object.assign(base,{
    start,
    startMusic,
    stopMusic,
    toggle,
    isEnabled:()=>enabled,
    setMusicLevel,
    getMusicLevel:()=>musicLevel,
    setRoomMood,
    setNamedEnemy:()=>{},
    setStalkerNear,
    setStalkerSight,
    setDanger:()=>{},
    sfx:(name,...args)=>!enabled||name==="room"?undefined:original.sfx?.(name,...args),
    windWhistle:(...args)=>enabled?windWhistle(...args):undefined
  });
  window.CCGSound=base;

  window.CCGLostSizzlerPlaylistAudio={
    refresh:()=>transition(false,false),
    getState:()=>({
      state:desiredState(),
      url:current?.url||"",
      enabled,
      started,
      fallbackActive,
      pendingGestureState:reconcilePendingGestureState(),
      customSoundtrackOwned:customSources(desiredState()).length>0,
      soundtrackOwned:soundtrackOwned(desiredState()),
      adminAudioReady:window.CCG_ADMIN_AUDIO_READY===true,
      adminAudioPending:adminAudioPending(),
      failures:Object.fromEntries([...failures].map(([url,data])=>[url,{count:data.count,retryInMs:Math.max(0,data.retryAt-Date.now())}])),
      slots:Object.fromEntries(STATE_KEYS.map(state=>{
        const slot=stateSlots.get(state);
        return[state,{
          url:slot?.url||"",
          time:Number(slot?.audio?.currentTime||0),
          paused:Boolean(slot?.audio?.paused??true),
          active:slot===current,
          meteredRemote:Boolean(slot?.meteredRemote),
          looping:Boolean(slot?.audio?.loop),
          readyState:Number(slot?.audio?.readyState||0),
          networkState:Number(slot?.audio?.networkState||0),
          volume:Number(slot?.audio?.volume||0),
          muted:Boolean(slot?.audio?.muted),
          errorCode:Number(slot?.audio?.error?.code||0)
        }];
      }))
    }),
    getPlaylist:state=>categorySources(normaliseState(state)),
    retryUploadedMusicOnGesture,
    isMeteredRemoteTrack,
    crossfadeMs:0,
    exclusive:true
  };

  window.addEventListener("ccg:admin-audio-ready",event=>{
    failures.clear();
    clearRetry();
    if(started&&enabled){
      primeState(desiredState());
      transition(false,false);
    }
    event?.stopImmediatePropagation?.();
  });

  window.addEventListener("ccg:run-started",()=>{
    if(!enabled)return;
    started=true;
    musicBus.claim("dungeon",()=>stopMusic(false));
    failures.clear();
    clearRetry();
    pendingGestureState="";
    transition(true,false,true);
  });

  function recoverActiveRunMusic(){
    if(!enabled)return false;
    const runActive=(typeof document!=="undefined"&&document.body?.dataset?.runActive==="true")||String(window.mode||"")==="playing";
    if(!runActive)return false;
    started=true;
    musicBus.claim("dungeon",()=>stopMusic(false));
    failures.clear();
    clearRetry();
    pendingGestureState="";
    transition(true,false,true);
    return true;
  }

  if(typeof document!=="undefined"){
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(recoverActiveRunMusic,0),{once:true});
    else setTimeout(recoverActiveRunMusic,0);
  }
  window.addEventListener("load",()=>setTimeout(recoverActiveRunMusic,0),{once:true});

  window.addEventListener("pagehide",()=>{
    clearRetry();
    if(fadeTimer){clearInterval(fadeTimer);fadeTimer=null}
  },{once:true});
})();
