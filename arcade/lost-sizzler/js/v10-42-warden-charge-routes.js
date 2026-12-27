/* The Lost Sizzler V10.42 r3 — optional floor-specific Ward-Break Charge routes. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V142_WARDEN_CHARGE_ROUTES__)return;
  window.__CCG_LOST_SIZZLER_V142_WARDEN_CHARGE_ROUTES__=true;

  const C=window.CCG_CONFIG,PGR=window.CCGProgression;
  if(!C||!PGR)return;

  const ROUTES={
    1:{id:"alchemist-baseline",name:"ALCHEMIST ROUTE",objective:"Distil Banishment Essence at the sanctuary Alchemist.",reward:"The baseline route stays available for the entire run."},
    2:{id:"capacitor-core",name:"CAPACITOR CORE",objective:"Destroy any monster generator on this depth.",reward:"A ruptured generator yields one field-ready Ward-Break Charge."},
    3:{id:"memory-vault",name:"MEMORY VAULT",objective:"Solve the five-pad Memory Vault sequence on Floor 3.",reward:"The solved vault releases one field-ready Ward-Break Charge."},
    4:{id:"ashen-catalyst",name:"ASHEN CATALYST",objective:"Invoke any shrine on this depth.",reward:"The spent shrine leaves enough residue for one field-ready Ward-Break Charge."},
    5:{id:"seal-forge",name:"SEAL FORGE",objective:"Enter Floor 5 carrying at least 6 Seal Fragments.",reward:"Ward Temper forges one field-ready Ward-Break Charge without consuming Essence."}
  };

  const baseSync=typeof sync==="function"?sync:null;
  const R=()=>{try{return typeof run!=="undefined"?run:null}catch(_){return null}},H=()=>{try{return typeof host!=="undefined"?host:null}catch(_){return null}},P=()=>{try{return typeof p1!=="undefined"?p1:null}catch(_){return null}},M=()=>{try{return typeof mode!=="undefined"?mode:"menu"}catch(_){return"menu"}};
  const floor=(r=R())=>Math.max(1,Math.min(Number(C.maxFloors)||5,Math.floor(Number(r?.floor)||1)));
  const toast=(a,b,t="gold",d=9000)=>{try{showToast(a,b,t,d)}catch(_){}},broadcast=()=>{try{broadcastWorld()}catch(_){}},syncNow=()=>{try{if(typeof sync==="function")sync()}catch(_){}},sfx=n=>{try{S?.sfx?.(n)}catch(_){} };

  function init(r=R()){
    if(!r||r.tutorialSandbox||r.tutorial)return null;r.v142WardChargeRoutes=r.v142WardChargeRoutes&&typeof r.v142WardChargeRoutes==="object"?r.v142WardChargeRoutes:{};return r;
  }
  function state(n=floor(),r=R()){
    r=init(r);if(!r)return null;const key=String(n),profile=ROUTES[n];if(!profile)return null;return r.v142WardChargeRoutes[key]||(r.v142WardChargeRoutes[key]={floor:n,routeId:profile.id,unlocked:n===1,delivered:false,pending:false,rewardType:null});
  }
  function hasCharge(p=P()){try{return Boolean(p&&PGR.firstInventory(p,"banishment")>=0)}catch(_){return false}}
  // Match the procedural Vessel's authoritative cost. Field-route credits
  // must not exceed that capacity and later vanish at the next Essence award.
  function vesselCapacity(p){
    const cost=Number(window.CCGLostSizzlerV142ProceduralOverhaul?.essenceCost?.(p))||
      Number(p?.banishmentEssenceCost)||Number(C.stalker?.flaskArtefacts)||3;
    return Math.max(2,Math.floor(cost));
  }
  function sealCount(r=R()){return Math.max(0,Math.floor(Number(r?.v142SealFragments)||0))}
  function conditionMet(n=floor(),h=H(),r=R()){
    if(!r||r.tutorialSandbox||r.tutorial)return false;
    if(n===1)return true;
    if(!h)return false;
    if(n===2)return (h.generators||[]).some(g=>g&&g.alive===false);
    if(n===3)return Boolean(h.memoryPuzzle?.solved);
    if(n===4)return (h.shrines||[]).some(s=>s&&s.active===false);
    if(n===5)return sealCount(r)>=6;
    return false;
  }
  function sourceText(n,h=H()){
    if(n===2){const g=(h?.generators||[]).find(x=>x&&x.alive===false);return g?.id?`Generator ${g.id} destroyed`:"Monster generator destroyed"}
    if(n===3)return"Memory Vault sequence solved";
    if(n===4)return"Shrine invoked";
    if(n===5)return`${sealCount()} Seal Fragments carried into Floor 5`;
    return"Sanctuary Alchemist";
  }
  function wardenResolved(n=floor(),r=R()){
    const row=r?.v142WardenFloors?.[String(n)];return Boolean(row?.resolved||row?.cleansed);
  }

  function unlockRoute(n=floor(),h=H(),r=R()){
    const row=state(n,r),profile=ROUTES[n];if(!row||!profile||n===1||row.unlocked||!conditionMet(n,h,r))return false;
    row.unlocked=true;row.unlockedAt=Date.now();row.source=sourceText(n,h);row.pending=true;
    r.stats=r.stats||{};r.stats.wardChargeRoutesUnlocked=(Number(r.stats.wardChargeRoutesUnlocked)||0)+1;
    toast(`${profile.name} UNLOCKED`,`${row.source}. ${profile.reward} The Alchemist remains available if you want additional charges.`,"cyan",10000);return true;
  }

  function addReadyCharge(p){
    if(!p)return false;try{
      if(!PGR.inventoryCanAdd(p,{kind:"banishment"}))return false;
      return Boolean(PGR.inventoryAdd(p,{kind:"banishment",name:"Ward-Break Charge",short:"WARD BREAK",v142FieldRoute:true}));
    }catch(_){return false}
  }
  function deliverRoute(n=floor(),p=P(),r=R()){
    const row=state(n,r),profile=ROUTES[n];if(!row||!profile||n===1||!row.unlocked||row.delivered||!p)return false;
    if(hasCharge(p)){
      const capacity=vesselCapacity(p),held=Math.max(0,Math.floor(Number(p.banishmentEssence)||0));
      if(held>=capacity){
        // Preserve the actual earned reward in serialized run state until the
        // player spends the carried charge or makes space in the Vessel.
        // Delivering +1 beyond capacity would be silently truncated by
        // ProceduralOverhaul.awardEssence, permanently losing this reward.
        row.pending=true;
        if(!row.vesselWarningShown){row.vesselWarningShown=true;toast(`${profile.name} REWARD RESERVED`,`You already carry a Ward-Break Charge and your Essence Vessel is full (${held}/${capacity}). Your earned field reward stays reserved until you spend that charge or free Vessel space. It will be delivered automatically.`,"cyan",9500)}
        return false;
      }
      p.banishmentEssence=held+1;row.delivered=true;row.pending=false;row.rewardType="essence";row.deliveredAt=Date.now();
      toast(`${profile.name} CONVERTED`,`You already carry a Ward-Break Charge, so this route stabilises as +1 Banishment Essence instead of stockpiling a second free charge. Vessel Essence: ${p.banishmentEssence}/${capacity}.`,"purple",9000);sfx("pickup");broadcast();syncNow();return true;
    }
    if(addReadyCharge(p)){
      row.delivered=true;row.pending=false;row.rewardType="charge";row.deliveredAt=Date.now();
      toast("FIELD WARD-BREAK CHARGE EARNED",`${profile.name}: ${profile.reward} No Essence was spent. Press B near a sealed Warden to break its immunity, then finish it with normal weapons.`,"gold",10500);sfx("shrine");broadcast();syncNow();return true;
    }
    row.pending=true;
    if(!row.inventoryWarningShown){row.inventoryWarningShown=true;toast(`${profile.name} READY — INVENTORY FULL`,`The field charge has been earned but cannot be stored yet. Free an inventory slot; the reward stays reserved in run state and will be delivered automatically on this or a later floor once there is room.`,"red",9500)}
    if(wardenResolved(n,r)&&!row.resolvedWarningShown){row.resolvedWarningShown=true;toast("FIELD CHARGE STILL RESERVED","This floor's Warden is already cleansed, but the earned route reward remains reserved for the run and will carry into later depths until it can be delivered.","cyan",8500)}
    return false;
  }
  function pendingRows(r=R()){
    r=init(r);if(!r)return[];return Object.values(r.v142WardChargeRoutes||{}).filter(row=>row&&Number(row.floor)>1&&row.unlocked&&row.pending&&!row.delivered).sort((a,b)=>Number(a.floor)-Number(b.floor));
  }
  function deliverPendingRoutes(p=P(),r=R()){
    if(!p||!r)return 0;let delivered=0;
    for(const row of pendingRows(r))if(deliverRoute(Number(row.floor),p,r))delivered++;
    return delivered;
  }

  function routeStatus(n=floor(),r=R()){
    const profile=ROUTES[n];if(!r||r.tutorialSandbox||r.tutorial)return"";
    if(!profile||n===1)return"WARD ROUTE: ALCHEMIST";
    const row=state(n,r);if(!row)return"";
    if(row.delivered)return row.rewardType==="essence"?`WARD ROUTE: ${profile.name} → +1 ESSENCE`:`WARD ROUTE: ${profile.name} → CHARGE EARNED`;
    if(row.pending)return`WARD ROUTE: ${profile.name} READY`;
    if(n===2)return"WARD ROUTE: DESTROY GENERATOR";
    if(n===3)return"WARD ROUTE: SOLVE MEMORY VAULT";
    if(n===4)return"WARD ROUTE: INVOKE SHRINE";
    return`WARD ROUTE: SEALS ${sealCount(r)}/6`;
  }
  function reservedStatus(r=R(),current=floor(r)){
    const floors=pendingRows(r).map(row=>Number(row.floor)).filter(n=>n!==Number(current));return floors.length?`RESERVED F${floors.join("/")}`:"";
  }
  function refreshReadout(){
    try{
      if(!UI?.quickSpecials)return;const node=UI.quickSpecials,current=typeof r492HudText==="function"?r492HudText(node):String(node.textContent||"");
      // Only replace owned route/reservation segments, even when the old
      // route is the first (or only) item. Authored practice has no field route.
      const parts=current.split(/\s*•\s*/).filter(part=>part&&!/^WARD ROUTE:|^RESERVED F[0-9/]+$/.test(part)),status=routeStatus(),reserved=reservedStatus();
      if(status)parts.push(status);if(reserved)parts.push(reserved);const text=parts.join(" • ")||"NO ACTIVE BUFFS";
      if(typeof r492WriteHudText==="function")r492WriteHudText(node,text);else if(node.textContent!==text)node.textContent=text;
    }catch(_){}
  }
  function scan(){
    const r=init(),h=H(),p=P(),n=floor(r);if(!r||!h||!p||!["playing","inventory","paused"].includes(M())){refreshReadout();return}
    try{deliverPendingRoutes(p,r);unlockRoute(n,h,r);deliverRoute(n,p,r);refreshReadout()}catch(error){console.warn("[Lost Sizzler V10.42] Warden charge route tick failed safely",error)}
  }

  if(baseSync)sync=function(...args){const work=()=>{const result=baseSync(...args);refreshReadout();return result};return typeof r492WithHudReadouts==="function"?r492WithHudReadouts(typeof UI!=="undefined"?UI:null,work):work()};
  scan();const timer=setInterval(scan,250);addEventListener("pagehide",()=>clearInterval(timer),{once:true});

  window.CCGLostSizzlerV142WardenChargeRoutes={version:"V10.42 r3",routes:ROUTES,state,conditionMet,unlockRoute,deliverRoute,deliverPendingRoutes,routeStatus,reservedStatus};
})();
