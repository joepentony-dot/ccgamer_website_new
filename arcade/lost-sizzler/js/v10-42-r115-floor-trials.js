/* C64 Dungeon Carnage V10.42 R115 — fifteen-floor authored trial director.
 *
 * Fills the quieter campaign depths with deterministic, floor-specific tasks
 * while reusing the canonical switch, timed-room, enemy and inventory
 * owners. No trial may replace the main floor objective or create a softlock.
 */
(()=>{
  "use strict";
  if(window.__CCG_DUNGEON_R115_FLOOR_TRIALS__)return;
  window.__CCG_DUNGEON_R115_FLOOR_TRIALS__=true;

  const SYS=window.CCGSystems,PGR=window.CCGProgression,W=window.CCGWorld,C=window.CCG_CONFIG;
  if(!SYS||!PGR||!W||!C||typeof SYS.decorate!=="function")return;

  const PLAN=Object.freeze({
    1:Object.freeze({id:"threshold",label:"THRESHOLD TRIAL",summary:"Learn the dungeon, map the Threshold and defeat its guardian.",existing:true}),
    2:Object.freeze({id:"driveworks",label:"DRIVEWORKS TRIAL",summary:"Destroy the monster generators and read the first blood-clue route.",existing:true}),
    3:Object.freeze({id:"iron-memory",label:"IRON MEMORY",summary:"Recover the Key of Iron and survive the five-pad Memory Vault.",existing:true}),
    4:Object.freeze({id:"budget-sequence",label:"BUDGET TRIAL",summary:"Escort the scout, solve the torch sequence and survive the boulder corridor.",existing:true}),
    5:Object.freeze({id:"cartridge-trick",label:"CARTRIDGE TRICK",summary:"Cross the rotten bridge, recover the stolen stash and defeat the Cartridge Maw.",existing:true}),
    6:Object.freeze({id:"tape-relays",label:"ARCHIVE SEALS",summary:"Activate four archive seals scattered across the labyrinth.",target:4}),
    7:Object.freeze({id:"crypt-braziers",label:"CRYPT BRAZIERS",summary:"Carry a live torch through the crypt and ignite ten cold braziers.",target:10}),
    8:Object.freeze({id:"undercroft-lockdown",label:"UNDERCROFT LOCKDOWN",summary:"Enter and survive the Undercroft timed chamber.",target:1}),
    9:Object.freeze({id:"timed-lockdown",label:"DREAD LOCKDOWN",summary:"Enter the timed chamber and survive its full countdown.",target:1}),
    10:Object.freeze({id:"sid-abomination",label:"SID ABOMINATION",summary:"Defeat the SID Abomination and survive its changing arena phases.",existing:true}),
    11:Object.freeze({id:"coolant-valves",label:"EMBER FORGE VALVES",summary:"Shoot three forge pressure valves inside the late-floor hazard network.",target:3}),
    12:Object.freeze({id:"seven-pad-vault",label:"SEVEN-PAD VAULT",summary:"Complete the seven-pad Memory Vault before leaving the Foundry.",existing:true}),
    13:Object.freeze({id:"high-score-hunt",label:"OATHBREAKER HUNT",summary:"Find and destroy three marked Oathbreakers.",target:3}),
    14:Object.freeze({id:"crt-sequence",label:"MIRROR SEQUENCE",summary:"Shoot four numbered mirror seals in the displayed seal order.",target:4}),
    15:Object.freeze({id:"blood-citadel",label:"BLOOD CITADEL",summary:"Bring all three Campaign Keys, defeat the Blood Archivist and complete the final Sigil escape.",existing:true})
  });

  const state={installed:false,hosts:0,activations:0,completions:0,failures:0};
  const floorOf=runState=>Math.max(1,Math.min(15,Math.floor(Number(runState?.floor)||1)));
  const cellKey=(x,y)=>`${x},${y}`;
  const roomAt=(worldState,x,y)=>{try{return W.roomAt(worldState,x,y)}catch(_){return-1}};
  const occupied=(hostState,x,y)=>{
    const activeAt=(rows,isActive)=>Array.isArray(rows)&&rows.some(row=>row&&isActive(row)&&Number(row.x)===x&&Number(row.y)===y);
    // Defeated enemies / broken generators free their cells. Active death
    // caches still own their tile until all recoverable contents are claimed.
    if(activeAt(hostState.items,row=>row.active!==false)||activeAt(hostState.chests,row=>row.active!==false)||activeAt(hostState.switches,row=>row.active!==false)||activeAt(hostState.shrines,row=>row.active!==false)||activeAt(hostState.deathCaches,row=>row.active!==false)||activeAt(hostState.enemies,row=>row.alive===true)||activeAt(hostState.generators,row=>row.alive===true))return true;
    // NPC tiles are solid to the real player movement owner. Late trial
    // supplies and switches must never occupy a shopkeeper or questgiver.
    const npcs=[...(hostState.shops||[]),...(hostState.r414Residents||[]),hostState.trader,hostState.startShop,hostState.r349Questgiver,hostState.r383Resident,hostState.r413Instructor,hostState.rescue];
    if(activeAt(npcs,row=>row.active!==false&&!row.rescued))return true;
    if((hostState.doors||[]).some(row=>Number(row.x)===x&&Number(row.y)===y))return true;
    return false
  };
  function roomCells(worldState,hostState,room){
    const out=[];if(!room)return out;
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
      if(worldState.map?.[y]?.[x]!==0||!W.walkable(worldState.map,x,y,hostState)||occupied(hostState,x,y))continue;
      out.push({x,y,roomId:room.id})
    }
    return out
  }
  function busyRooms(worldState,hostState){
    const busy=new Set([worldState.startRoomId,worldState.exitRoomId,hostState.sigilRoomId,hostState.trader?.roomId,hostState.startShop?.roomId].filter(v=>v!=null));
    for(const row of hostState.generators||[])if(row.roomId!=null)busy.add(row.roomId);
    for(const row of hostState.arenas||[])if(row.roomId!=null)busy.add(row.roomId);
    for(const row of hostState.timedRooms||[])if(row.roomId!=null)busy.add(row.roomId);
    for(const row of hostState.hazardRooms||[])if(row.roomId!=null)busy.add(row.roomId);
    for(const row of [hostState.rescue,hostState.memoryPuzzle,hostState.sequenceTorchPuzzle,hostState.weightBridge,hostState.boulderTrap,hostState.skeletonHorde,hostState.spiderNest])if(row?.roomId!=null)busy.add(row.roomId);
    return busy
  }
  function safeRooms(worldState,hostState){
    const busy=busyRooms(worldState,hostState);
    const primary=(worldState.rooms||[]).filter(room=>room&&room.id!==worldState.startRoomId&&room.id!==worldState.exitRoomId&&!room.optional&&!room.sanctuary&&!room.sigilRoom&&!busy.has(room.id)&&room.w>=5&&room.h>=5);
    const fallback=(worldState.rooms||[]).filter(room=>room&&room.id!==worldState.startRoomId&&room.id!==worldState.exitRoomId&&!room.sanctuary&&!room.sigilRoom&&room.id!==hostState.boulderTrap?.roomId&&!primary.some(x=>x.id===room.id)&&room.w>=4&&room.h>=4);
    return[...primary,...fallback].sort((a,b)=>(b.depth||0)-(a.depth||0)||a.id-b.id)
  }
  function takeCell(worldState,hostState,room,used){
    // R479: a trial mechanism or its supplied consumable must not sit in
    // a firing lane, rolling-boulder track, doorway or a sealed hazard
    // footprint. Require a nearby safe cardinal approach to the target.
    const forbidden=SYS.lootForbiddenCells?.(hostState)||new Set();
    const available=roomCells(worldState,hostState,room).filter(q=>!used.has(cellKey(q.x,q.y))&&!forbidden.has(cellKey(q.x,q.y)));
    const coords=new Set(available.map(q=>cellKey(q.x,q.y)));
    const cells=available.filter(q=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>coords.has(cellKey(q.x+dx,q.y+dy))));
    if(!cells.length)return null;
    const q=cells[Math.floor(cells.length/2)];used.add(cellKey(q.x,q.y));return q
  }
  function makeTrial(runState,kind,target,extra={}){
    const spec=PLAN[floorOf(runState)]||{};
    return{id:`r115-${kind}-f${floorOf(runState)}`,kind,floor:floorOf(runState),label:spec.label||"FLOOR TRIAL",summary:spec.summary||"",target:Math.max(1,Number(target)||1),progress:0,complete:false,rewarded:false,introduced:false,roomNotices:{},nodes:[],...extra}
  }
  function addTrialSwitch(hostState,trial,q,index,{shotOnly=false,label=""}={}){
    const sw={id:`${trial.id}-switch-${index}`,x:q.x,y:q.y,roomId:q.roomId,active:true,toggled:false,wallMounted:true,remote:false,shotOnly:Boolean(shotOnly),r115Trial:true,r115TrialKind:trial.kind,r115TrialIndex:index,r115Label:label||`${trial.label} ${index+1}`};
    hostState.switches=hostState.switches||[];hostState.switches.push(sw);trial.nodes.push({id:sw.id,x:q.x,y:q.y,roomId:q.roomId,index,type:"switch"});return sw
  }
  function addSupplies(worldState,hostState,runState,kind,count,prefix,objectiveNodes=[]){
    // Essential trial supplies must be obtainable without buying a key
    // or entering an optional locked annex. Keep the entrance first.
    const rooms=[worldState.rooms?.[worldState.startRoomId],...safeRooms(worldState,hostState).filter(r=>!r.optional&&!r.sigilRoom&&!worldState.lockedRooms?.has(r.id))].filter(Boolean),
      used=new Set(objectiveNodes.map(q=>cellKey(q.x,q.y))),points=[];
    // Search the other eligible rooms if the preferred one lacks a safe
    // cell. Install the whole supply allocation or none, with no overlapping
    // objective tile or partial unreachable trial.
    for(let i=0;i<count&&rooms.length;i++){
      let q=null;for(let offset=0;offset<rooms.length&&!q;offset++)q=takeCell(worldState,hostState,rooms[(i+offset)%rooms.length],used);
      if(!q)return false;points.push(q);
    }
    if(points.length!==count)return false;
    hostState.items.push(...points.map((q,i)=>({id:`r115-${prefix}-${floorOf(runState)}-${i}`,x:q.x,y:q.y,kind,active:true,title:kind==="torch"?"CRYPT TRIAL TORCH":"TRIAL AMMO CACHE",r115TrialSupply:true})));
    return true;
  }
  function installTapeRelays(worldState,hostState,runState){
    const trial=makeTrial(runState,"tape-relays",4),rooms=safeRooms(worldState,hostState),used=new Set();
    const points=[];for(const room of rooms){if(points.length>=trial.target)break;const q=takeCell(worldState,hostState,room,used);if(q)points.push(q)}
    if(points.length<trial.target)return null;
    points.forEach((q,i)=>addTrialSwitch(hostState,trial,q,i,{label:`ARCHIVE SEAL ${i+1}`}));trial.roomIds=trial.nodes.map(n=>n.roomId);return trial
  }
  // R297: objective rooms own their illumination, not decorative fixtures.
  function r297CryptRoomLights(worldState,hostState,trial){
    if(trial?.kind!=="crypt-braziers")return;
    const ids=new Set((trial.nodes||[]).map(n=>n.roomId));
    const inRoom=o=>o&&(ids.has(o.roomId)||ids.has(roomAt(worldState,o.x,o.y)));
    worldState.wallLights=(worldState.wallLights||[]).filter(o=>!inRoom(o));
    worldState.fireplaces=(worldState.fireplaces||[]).filter(o=>!inRoom(o));
    worldState.decor=(worldState.decor||[]).filter(o=>!inRoom(o)||!["candleSconce","lightBar","lantern"].includes(o.type)||o.blocking);
    // Replace structural hearths with inert stone pillars, retaining their
    // original blocking cells, IDs, HP and collision ownership.
    for(const o of [...worldState.decor,...(hostState.blockingDecor||[])])if(inRoom(o)&&["fireplace","candleSconce","lightBar","lantern"].includes(o.type))o.type="pillar";
    for(const id of ids){const room=worldState.rooms?.[id];if(room){room.r297CryptBrazier=true;room.fireplace=false}}
  }
  function r297CryptSafeCells(worldState,hostState,room,used){
    const busy=busyRooms(worldState,hostState);
    if(!room||busy.has(room.id)||room.dedicatedHazard||room.sanctuary||room.sigilRoom||room.voidRoom||room.traderRoom||room.optional||room.id===worldState.startRoomId||room.id===worldState.exitRoomId)return [];
    const unsafe=new Set();
    for(const o of [...(hostState.traps||[]),...(hostState.hazardRooms||[]).flatMap(h=>h.cells||[]),...(hostState.blockingDecor||[]),...(worldState.fireplaces||[]),...(worldState.wallLights||[]),...(hostState.shops||[]),hostState.stalker,hostState.guardian])if(o&&Number.isFinite(o.x)&&Number.isFinite(o.y))unsafe.add(cellKey(o.x,o.y));
    const safe=(x,y)=>roomAt(worldState,x,y)===room.id&&worldState.map?.[y]?.[x]===0&&W.walkable(worldState.map,x,y,hostState)&&!occupied(hostState,x,y)&&!unsafe.has(cellKey(x,y))&&!used.has(cellKey(x,y));
    return roomCells(worldState,hostState,room).filter(q=>safe(q.x,q.y)&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>safe(q.x+dx,q.y+dy)));
  }
  function installCryptBraziers(worldState,hostState,runState){
    const trial=makeTrial(runState,"crypt-braziers",10),rooms=safeRooms(worldState,hostState).filter(r=>r297CryptSafeCells(worldState,hostState,r,new Set()).length),used=new Set();
    if(!rooms.length)return null;
    let cursor=0,guard=0;
    while(trial.nodes.length<trial.target&&guard++<Math.max(80,rooms.length*trial.target)){
      const room=rooms[cursor++%rooms.length],cells=r297CryptSafeCells(worldState,hostState,room,used),q=cells[Math.floor(cells.length/2)];if(!q)continue;
      used.add(cellKey(q.x,q.y));
      // Reserve a cardinal approach as well as the objective tile.
      const approach=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:q.x+dx,y:q.y+dy})).find(a=>cells.some(c=>c.x===a.x&&c.y===a.y));
      if(approach)used.add(cellKey(approach.x,approach.y));
      trial.nodes.push({id:`${trial.id}-brazier-${trial.nodes.length}`,x:q.x,y:q.y,roomId:q.roomId,index:trial.nodes.length,type:"brazier",lit:false})
    }
    if(trial.nodes.length<trial.target)return null;
    if(!addSupplies(worldState,hostState,runState,"torch",4,"crypt-torch",trial.nodes))return null;
    trial.roomIds=[...new Set(trial.nodes.map(n=>n.roomId))];r297CryptRoomLights(worldState,hostState,trial);return trial
  }
  function installTimedTrial(hostState,runState,kind="timed-lockdown"){
    const timed=(hostState.timedRooms||[])[0];if(!timed)return null;
    timed.r115Required=true;return makeTrial(runState,kind,1,{sourceId:timed.id,roomIds:[timed.roomId]})
  }
  function installCoolantValves(worldState,hostState,runState){
    const trial=makeTrial(runState,"coolant-valves",3),hazardRooms=(hostState.hazardRooms||[]).map(h=>worldState.rooms?.[h.roomId]).filter(Boolean),fallback=safeRooms(worldState,hostState),rooms=[...hazardRooms,...fallback.filter(r=>!hazardRooms.some(h=>h.id===r.id))],used=new Set();
    const points=[];for(const room of rooms){if(points.length>=trial.target)break;const q=takeCell(worldState,hostState,room,used);if(q)points.push(q)}
    if(points.length<trial.target)return null;
    if(!addSupplies(worldState,hostState,runState,"ammo",2,"coolant-ammo",points))return null;
    points.forEach((q,i)=>addTrialSwitch(hostState,trial,q,i,{shotOnly:true,label:`FORGE VALVE ${i+1}`}));
    trial.roomIds=trial.nodes.map(n=>n.roomId);return trial
  }
  function installHighScoreHunt(worldState,hostState,runState){
    const trial=makeTrial(runState,"high-score-hunt",3);
    const safeDepth=floorOf(runState)===1?2:1,roomFor=e=>roomAt(worldState,e.x,e.y);
    // Never nominate a required actor in the protected opening, an optional
    // locked route, sanctuary or another reserved encounter. The installed
    // gentle-opening owner can remove such actors after this director runs.
    const busy=busyRooms(worldState,hostState),reachable=r304ExpeditionReachable(worldState,hostState),
      forbidden=SYS.lootForbiddenCells?.(hostState)||new Set(),usedRooms=new Set(),usedCells=new Set();
    const legalRoom=id=>{const r=worldState.rooms?.[id];return Boolean(r&&!r.optional&&!r.sanctuary&&!r.sigilRoom&&Number(r.depth||0)>safeDepth&&id!==worldState.startRoomId&&id!==worldState.exitRoomId&&!(hostState.timedRooms||[]).some(t=>t.roomId===id)&&id!==hostState.rescue?.roomId&&id!==hostState.skeletonHorde?.roomId&&id!==hostState.spiderNest?.roomId)};
    const named=e=>Boolean(e?.alive&&(e.follower||e.championName||e.namedEnemy||e.ccgBoss||e.champion));
    const rival=(id,e)=>hostState.enemies.some(other=>other!==e&&named(other)&&roomFor(other)===id);
    const traversable=q=>reachable.has(cellKey(q.x,q.y))&&!forbidden.has(cellKey(q.x,q.y));
    const approach=q=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>traversable({x:q.x+dx,y:q.y+dy}));
    const champions=(hostState.enemies||[]).filter(e=>e?.alive&&e.champion&&!e.guardian&&!e.keyGuardian&&!e.follower&&!e.deathStalker&&!e.voidStalker&&!e.bridgeThief&&!e.sigilDefender&&!e.exitWarden&&!e.skeletonHordeId&&!e.spiderNestId&&!e.treasureGoblin&&!e.passiveNpc&&!e.lostAdventurer&&!e.gildedElf);
    const plan=[];
    for(const e of champions){
      const id=roomFor(e);if(!legalRoom(id)||usedRooms.has(id)||!traversable(e)||!approach(e))continue;
      plan.push({e,id});usedRooms.add(id);if(plan.length===trial.target)break;
    }
    // Some otherwise eligible champions start on reserved or obstructed cells.
    // Reposition within their own reachable room first, avoiding new named
    // actor room collisions and preserving the room's encounter identity.
    for(const e of champions){
      if(plan.length>=trial.target)break;if(plan.some(row=>row.e===e))continue;
      const id=roomFor(e);if(!legalRoom(id)||usedRooms.has(id))continue;
      const q=roomCells(worldState,hostState,worldState.rooms[id]).find(q=>traversable(q)&&approach(q)&&!usedCells.has(cellKey(q.x,q.y)));
      if(q){plan.push({e,id,q});usedRooms.add(id);usedCells.add(cellKey(q.x,q.y))}
    }
    // Rehouse an existing champion if too few eligible deep actors exist.
    // Reserve all placements before changing any actor; never manufacture
    // kills or create a partial required roster.
    for(const e of champions){
      if(plan.length>=trial.target)break;if(plan.some(row=>row.e===e))continue;
      const rooms=safeRooms(worldState,hostState).sort((a,b)=>Number(busy.has(a.id))-Number(busy.has(b.id))||Number(rival(a.id,e))-Number(rival(b.id,e))||Number(b.depth||0)-Number(a.depth||0)||a.id-b.id);
      for(const r of rooms){
        if(!legalRoom(r.id)||usedRooms.has(r.id))continue;
        const q=roomCells(worldState,hostState,r).find(q=>traversable(q)&&approach(q)&&!usedCells.has(cellKey(q.x,q.y)));
        if(!q)continue;plan.push({e,id:r.id,q});usedRooms.add(r.id);usedCells.add(cellKey(q.x,q.y));break;
      }
    }
    if(plan.length!==trial.target)return null;
    const titles=["HIGH-SCORE WARDEN ALPHA","HIGH-SCORE WARDEN BETA","HIGH-SCORE WARDEN GAMMA"];
    plan.forEach(({e,id,q},i)=>{if(q){e.x=q.x;e.y=q.y;e.rx=q.x;e.ry=q.y}e.roomId=id;e.r115TrialTarget=true;e.r115TrialIndex=i;e.championName=titles[i];e.maxHp=Math.ceil(Math.max(1,Number(e.maxHp||e.hp||1))*1.35);e.hp=e.maxHp;e.maxArmor=Math.max(Number(e.maxArmor||e.armor||0),6+i);e.armor=e.maxArmor});
    trial.enemyIds=plan.map(row=>row.e.id);trial.roomIds=plan.map(row=>row.id);return trial
  }
  function seededOrder(runState,count){
    let hash=2166136261;const text=`${runState?.seed||"CCG"}|F${floorOf(runState)}|R115-CRT`;
    for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619)}
    const rows=Array.from({length:count},(_,i)=>i);
    for(let i=rows.length-1;i>0;i--){hash^=hash<<13;hash^=hash>>>17;hash^=hash<<5;const j=Math.abs(hash)%(i+1);[rows[i],rows[j]]=[rows[j],rows[i]]}
    return rows
  }
  function installCrtSequence(worldState,hostState,runState){
    const trial=makeTrial(runState,"crt-sequence",4),rooms=safeRooms(worldState,hostState),used=new Set();
    const points=[];for(const room of rooms){if(points.length>=trial.target)break;const q=takeCell(worldState,hostState,room,used);if(q)points.push(q)}
    if(points.length<trial.target)return null;
    if(!addSupplies(worldState,hostState,runState,"ammo",2,"crt-ammo",points))return null;
    points.forEach((q,i)=>addTrialSwitch(hostState,trial,q,i,{shotOnly:true,label:`MIRROR SEAL ${i+1}`}));
    trial.sequence=seededOrder(runState,trial.target);trial.orderText=trial.sequence.map(i=>String(i+1)).join(" → ");trial.inputIndex=0;trial.failures=0;trial.roomIds=trial.nodes.map(n=>n.roomId);
    return trial
  }
  function installTrial(worldState,hostState,runState){
    let trial=null;
    switch(floorOf(runState)){
      case 6:trial=installTapeRelays(worldState,hostState,runState);break;
      case 7:trial=installCryptBraziers(worldState,hostState,runState);break;
      case 8:trial=installTimedTrial(hostState,runState,"undercroft-lockdown");break;
      case 9:trial=installTimedTrial(hostState,runState);break;
      case 11:trial=installCoolantValves(worldState,hostState,runState);break;
      case 13:trial=installHighScoreHunt(worldState,hostState,runState);break;
      case 14:trial=installCrtSequence(worldState,hostState,runState);break;
      default:trial=null
    }
    hostState.floorTrial=trial;hostState.r115FloorPlan=PLAN[floorOf(runState)]||null;if(trial)state.hosts++;return trial
  }

  function trialProgress(hostState){
    const t=hostState?.floorTrial;if(!t)return{progress:1,target:1,complete:true};
    if(t.kind==="undercroft-lockdown"||t.kind==="timed-lockdown"){const row=(hostState.timedRooms||[]).find(x=>x.id===t.sourceId);t.progress=row?.cleared?1:0}
    else if(t.kind==="high-score-hunt"){const ids=new Set(t.enemyIds||[]);t.progress=(hostState.enemies||[]).filter(e=>ids.has(e.id)&&e.alive===false).length}
    else if(t.kind==="crypt-braziers")t.progress=(t.nodes||[]).filter(n=>n.lit).length;
    t.progress=Math.max(0,Math.min(t.target,Number(t.progress)||0));t.complete=t.progress>=t.target;return{progress:t.progress,target:t.target,complete:t.complete}
  }
  function trialText(hostState){
    const t=hostState?.floorTrial;if(!t)return"";
    const p=trialProgress(hostState);
    if(t.kind==="tape-relays")return`Activate archive seals: ${p.progress}/${p.target}`;
    if(t.kind==="crypt-braziers")return`Ignite Crypt Braziers with an active torch: ${p.progress}/${p.target}`;
    if(t.kind==="undercroft-lockdown")return p.complete?"Undercroft Lockdown survived":"Enter the Undercroft timed chamber and survive the countdown";
    if(t.kind==="timed-lockdown")return p.complete?"Dread Lockdown survived":"Enter the timed chamber and survive the full countdown";
    if(t.kind==="coolant-valves")return`Shoot forge pressure valves: ${p.progress}/${p.target}`;
    if(t.kind==="high-score-hunt")return`Defeat marked Oathbreakers: ${p.progress}/${p.target}`;
    if(t.kind==="crt-sequence")return`Mirror seal sequence ${p.progress}/${p.target} — order ${t.orderText}`;
    return t.summary||t.label
  }
  function rewardCell(t){
    const p=(typeof p1!=="undefined"&&p1)?p1:null,last=t.lastPos||p;
    if(!last||!world?.map||!host)return null;
    const canWalk=(x,y)=>{try{return typeof W.playerWalkable==="function"?W.playerWalkable(world.map,x,y,host):W.walkable(world.map,x,y,host)}catch(_){return false}};
    const taken=(x,y)=>{
      if(p&&p.x===x&&p.y===y)return true;
      if(host.stalker?.awake&&host.stalker.x===x&&host.stalker.y===y)return true;
      if([host.trader,host.startShop,host.alchemist,host.sanctuaryKeeper,host.rescue,host.deathCache,...(host.shops||[])].some(a=>a&&a.x===x&&a.y===y&&a.active!==false))return true;
      return occupied(host,x,y)
    };
    // Search reachable floor near the completed mechanism; never fall back
    // to an occupied player's, objective's or other entity's tile.
    const directions=[[1,0],[-1,0],[0,1],[0,-1]],queue=[{x:last.x,y:last.y}],seen=new Set([`${last.x},${last.y}`]);
    for(let i=0;i<queue.length;i++){
      const q=queue[i];
      if(canWalk(q.x,q.y)&&!taken(q.x,q.y))return q;
      for(const [dx,dy] of directions){
        const x=q.x+dx,y=q.y+dy,key=`${x},${y}`;
        if(seen.has(key)||!canWalk(x,y))continue;
        seen.add(key);queue.push({x,y})
      }
    }
    return null
  }
  function finishTrial(hostState,trial){
    if(!trial||trial.rewarded||!trialProgress(hostState).complete)return false;
    if(Number(trial.rewardRetryAt||0)>Date.now())return false;
    let q=null;try{q=rewardCell(trial)}catch(_){}
    if(!q){trial.rewardRetryAt=Date.now()+2000;return false}
    try{
      const roomId=W.roomAt(world,q.x,q.y),room=world.rooms?.[roomId];
      hostState.chests.push({id:`r115-trial-cache-f${trial.floor}-${Date.now()}`,x:q.x,y:q.y,locked:false,active:true,depth:(room?.depth||0)+14,roomId,r115TrialReward:true})
    }catch(_){trial.rewardRetryAt=Date.now()+2000;return false}
    trial.rewarded=true;delete trial.rewardRetryAt;state.completions++;
    try{
      score+=1000;S.sfx("open");
      showToast(`${trial.label} COMPLETE`,"Floor trial complete. +1,000 score and a high-tier Trial Cache have been awarded.","gold",9500);
      hostState.revision++;updateQuests?.()
    }catch(_){}
    return true
  }
  function refreshTrial(hostState=typeof host!=="undefined"?host:null){
    if(!hostState?.floorTrial)return true;const status=trialProgress(hostState);if(status.complete)finishTrial(hostState,hostState.floorTrial);return status.complete
  }
  function introduceTrial(trial){
    if(!trial||trial.introduced)return;trial.introduced=true;
    try{
      const suffix=trial.kind==="crt-sequence"?` Seal order: ${trial.orderText}.`:trial.kind==="crypt-braziers"?" Four trial torches are guaranteed on this floor so the objective cannot run dry.":"";
      showToast(`FLOOR TRIAL — ${trial.label}`,`${trial.summary}${suffix}`,"cyan",11000)
    }catch(_){}
  }
  function noticeForRoom(player){
    const t=host?.floorTrial;if(!t||t.complete)return;const roomId=W.roomAt(world,player.x,player.y);if(!(t.roomIds||[]).includes(roomId)||t.roomNotices?.[roomId])return;
    t.roomNotices=t.roomNotices||{};t.roomNotices[roomId]=true;
    try{
      const text=t.kind==="crypt-braziers"?"This dark crypt contains an unlit objective brazier. Activate a carried torch with Q, then step onto it. A Teleport Spell can take you beside another unlit brazier.":t.kind==="coolant-valves"?"A coolant valve is mounted in this danger room. Shoot the numbered valve; touching it does nothing.":t.kind==="crt-sequence"?`A numbered CRT relay is nearby. Shoot relays only in the calibration order ${t.orderText}; a wrong relay resets the sequence.`:t.kind==="tape-relays"?"A Tape Relay is in this room. Step onto its switch to bring the archive circuit online.":t.summary;
      showToast(t.label,text,"cyan",8500)
    }catch(_){}
  }

  // R300: optional exploration encounter. Three actual trail markers and a
  // preplaced, initially inactive chest use the existing switch/chest owners.
  // Never touch the mandatory trial, door state, score or exit conditions.
  const r300ExpeditionClues=[
    "A torn expedition map points towards the deeper chambers.",
    "A discarded journal describes an expedition supply cache.",
    "A rough sketch identifies the chamber where the supplies were abandoned."
  ];
  // R304: conservative cardinal access from the entrance, allowing only
  // ordinary unlocked doors to be opened. No reliance on breaking furniture,
  // a secret door, a generator, a teleporter or an unfinished trial.
  function r304ExpeditionReachable(w,h,origin=w.start,distances=null,known=null,firstSteps=null){
    const map=w.map||[],start=origin,seen=new Set(),queue=[];
    const blocked=new Set([...(h.blockingDecor||[]),...(h.generators||[]).filter(g=>g.alive)].map(o=>cellKey(o.x,o.y)));
    const bridge=h.weightBridge;
    if(bridge){for(const q of bridge.pitTiles||[])blocked.add(cellKey(q.x,q.y));if(!bridge.rebuilt&&!bridge.stabilized)for(const q of bridge.bridgeTiles||[])blocked.add(cellKey(q.x,q.y))}
    const doors=new Map((h.doors||[]).map(d=>[cellKey(d.x,d.y),d]));
    const pass=(x,y)=>{
      const key=cellKey(x,y),d=doors.get(key);
      if(map[y]?.[x]!==0||blocked.has(key)||(known&&(!known.has(key)||d?.hidden)))return false;
      if(W.playerWalkable(map,x,y,h))return true;
      return Boolean(d&&!d.locked&&!d.hidden&&d.type==="room"&&!W.woodenObjectiveAt?.(h,x,y));
    };
    if(!start||!pass(start.x,start.y))return seen;
    queue.push({...start,steps:0});seen.add(cellKey(start.x,start.y));distances?.set(cellKey(start.x,start.y),0);
    for(let i=0;i<queue.length;i++){
      const p=queue[i];
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const x=p.x+dx,y=p.y+dy,k=cellKey(x,y);
        if(seen.has(k)||!pass(x,y))continue;
        seen.add(k);distances?.set(k,p.steps+1);if(firstSteps)firstSteps.set(k,p.steps===0?{x,y}:firstSteps.get(cellKey(p.x,p.y)));queue.push({x,y,steps:p.steps+1});
      }
    }
    return seen;
  }
  function r300InstallExpedition(w,h,r){
    const f=floorOf(r);
    let campaignHash=2166136261;for(const ch of String(r?.seed||"CCG")+"|expedition-floor"){campaignHash^=ch.charCodeAt(0);campaignHash=Math.imul(campaignHash,16777619)}
    // Earliest seed-selected floor, then try later eligible floors only when
    // no encounter was installed. Floor-entry saves regenerate the same floor.
    const earliest=[6,8,10][(campaignHash>>>0)%3],previous=r?.r300ExpeditionFloor;
    if(![6,8,10,11,13,14].includes(f)||f<earliest||(previous!=null&&previous!==f)||h.switches?.some(s=>s.r300Expedition))return null;
    const busy=busyRooms(w,h);
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    const reserved=new Set();
    for(const o of [...(h.chests||[]),...(h.traps||[]),...(h.blockingDecor||[]),...(h.shops||[]),...(w.wallLights||[]),...(w.fireplaces||[]),...(w.decor||[]),h.stalker,h.guardian,h.alchemist,h.sanctuaryKeeper])if(o&&Number.isFinite(o.x)&&Number.isFinite(o.y))reserved.add(cellKey(o.x,o.y));
    const rooms=(w.rooms||[]).filter(q=>q&&!q.optional&&!q.sanctuary&&!q.sigilRoom&&!q.dedicatedHazard&&!q.voidRoom&&!q.traderRoom&&!busy.has(q.id)&&q.w>=5&&q.h>=5&&!(h.doors||[]).some(d=>d.roomId===q.id&&(d.locked||d.hidden||d.type!=="room")));
    const salt=String(r?.seed||"CCG")+"|"+f+"|expedition";
    let seed=2166136261;for(const ch of salt){seed^=ch.charCodeAt(0);seed=Math.imul(seed,16777619)}
    const reachable=r304ExpeditionReachable(w,h);
    const safe=q=>reachable.has(cellKey(q.x,q.y))&&!reserved.has(cellKey(q.x,q.y));
    const candidates=rooms.filter(room=>{const cells=roomCells(w,h,room).filter(safe);return cells.some(q=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>cells.some(a=>a.x===q.x+dx&&a.y===q.y+dy)))});
    candidates.sort((a,b)=>(a.depth||0)-(b.depth||0)||a.id-b.id);
    if(candidates.length<3)return null;
    const offset=(seed>>>0)%candidates.length,chosen=[...candidates.slice(offset),...candidates.slice(0,offset)].slice(0,3).sort((a,b)=>(a.depth||0)-(b.depth||0)||a.id-b.id);
    const points=[];
    for(const room of chosen){
      const cells=roomCells(w,h,room).filter(safe);
      const p=cells.find(q=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>cells.some(a=>a.x===q.x+dx&&a.y===q.y+dy)));
      if(!p)return null;
      points.push(p);reserved.add(cellKey(p.x,p.y));
    }
    const last=points[2],reward=roomCells(w,h,chosen[2]).filter(safe).find(q=>Math.abs(q.x-last.x)+Math.abs(q.y-last.y)===1);
    if(!reward)return null;
    const key="r300-expedition-f"+f,cacheId=key+"-cache";
    const switches=points.map((q,i)=>({id:key+"-clue-"+i,...q,active:true,toggled:false,shotOnly:false,wallMounted:false,remote:false,r300Expedition:true,r300Index:i,r300CacheId:cacheId}));
    h.switches=h.switches||[];h.chests=h.chests||[];
    h.switches.push(...switches);h.chests.push({id:cacheId,...reward,active:false,locked:false,depth:(chosen[2].depth||0)+4,reward:"ammo",r300ExpeditionCache:true});
    r.r300ExpeditionFloor=f;
    return {key,cacheId,points};
  }
  function r300ReadExpedition(h,sw,p,shot,activate){
    if(!sw?.r300Expedition||!sw.active||shot||p?.x!==sw.x||p?.y!==sw.y)return false;
    const rows=(h.switches||[]).filter(x=>x.r300Expedition&&x.r300CacheId===sw.r300CacheId);
    const cache=(h.chests||[]).find(x=>x.id===sw.r300CacheId&&x.r300ExpeditionCache);
    if(rows.length!==3||!cache)return false;
    const result=activate(sw,p,false);if(result===false||sw.active!==false||!sw.toggled)return false;
    const done=rows.filter(x=>x.toggled&&!x.active).length;
    if(done===rows.length){cache.active=true;h.revision=(h.revision||0)+1}
    return {done,total:rows.length,clue:r300ExpeditionClues[sw.r300Index],unlocked:done===rows.length};
  }

  // R305 optional timed supply vault: a single trigger and a measured
  // cross-room sprint. Expiry removes only the optional prize.
  // R336: vary the optional vault prize by campaign seed and depth.
  function r336VaultReward(r){
    const fallback={kind:"potion",qty:2,rarity:"GOLD MEDAL",name:"Vault Restoration Supplies"};
    if(!PGR.portableSupplyPool(r).length||PGR.portableSupplyHash(String(r.seed)+"|"+r.floor+"|vault-prize")%3===0)return fallback;
    const loot=PGR.portableLootForFloor(r,"vault-prize-kind");
    return loot?{...loot,rarity:"GOLD MEDAL"}:fallback;
  }
  function r305InstallVault(w,h,r){
    const f=floorOf(r),prior=r?.r305VaultFloor;
    if(![5,7,9,11,12,14].includes(f)||(prior!=null&&prior!==f)||h.r305Vault)return null;
    const busy=busyRooms(w,h);
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const row of [...(h.switches||[]),...(h.chests||[])])if(row.r300Expedition||row.r300ExpeditionCache)busy.add(row.roomId);
    const reserved=new Set();
    for(const o of [...(h.chests||[]),...(h.traps||[]),...(h.blockingDecor||[]),...(h.shops||[]),...(h.switches||[]),...(h.items||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[])])if(o&&Number.isFinite(o.x)&&Number.isFinite(o.y))reserved.add(cellKey(o.x,o.y));
    const access=r304ExpeditionReachable(w,h);
    const rooms=(w.rooms||[]).filter(q=>q&&!q.optional&&!q.sanctuary&&!q.sigilRoom&&!q.dedicatedHazard&&!q.voidRoom&&!q.traderRoom&&!busy.has(q.id)&&q.w>=5&&q.h>=5);
    const points=rooms.map(q=>roomCells(w,h,q).filter(p=>access.has(cellKey(p.x,p.y))&&!reserved.has(cellKey(p.x,p.y))).sort((a,b)=>Math.abs(a.x-q.x-q.w/2)+Math.abs(a.y-q.y-q.h/2)-Math.abs(b.x-q.x-q.w/2)-Math.abs(b.y-q.y-q.h/2))[0]).filter(Boolean);
    let hash=2166136261;for(const ch of String(r.seed)+"|"+f+"|vault"){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619)}
    const offset=(hash>>>0)%Math.max(1,points.length),ordered=[...points.slice(offset),...points.slice(0,offset)];
    for(const pad of ordered.slice(0,8)){
      const steps=new Map();r304ExpeditionReachable(w,h,pad,steps);
      const target=ordered.filter(q=>q.roomId!==pad.roomId&&steps.get(cellKey(q.x,q.y))>=12&&steps.get(cellKey(q.x,q.y))<=26).sort((a,b)=>Math.abs(19-steps.get(cellKey(a.x,a.y)))-Math.abs(19-steps.get(cellKey(b.x,b.y))))[0];
      if(!target)continue;
      const id="r305-vault-f"+f,routeSteps=steps.get(cellKey(target.x,target.y)),limit=15000+routeSteps*700;
      h.switches=h.switches||[];h.chests=h.chests||[];
      h.switches.push({id:id+"-pad",...pad,active:true,toggled:false,shotOnly:false,r305VaultPad:true});
      h.chests.push({id:id+"-cache",...target,active:false,locked:false,depth:6,r305VaultCache:true,r336VariedVault:true,loot:r336VaultReward(r)});
      h.r305Vault={id,padId:id+"-pad",cacheId:id+"-cache",phase:"ready",limit,remaining:limit,routeSteps,fastBonus:PGR.portableSupplyPool(r).length?3:0,bonusAwarded:0};
      r.r305VaultFloor=f;return h.r305Vault;
    }
    return null;
  }
  function r305VaultStart(h,sw,p,shot,activate){
    const v=h?.r305Vault,cache=h?.chests?.find(c=>c.id===v?.cacheId);
    if(!v||v.phase!=="ready"||!sw?.r305VaultPad||sw.id!==v.padId||!sw.active||shot||p?.x!==sw.x||p?.y!==sw.y||!cache)return false;
    if(activate(sw,p,false)===false||sw.active||!sw.toggled)return false;
    v.phase="running";v.remaining=v.limit;cache.active=true;h.revision=(h.revision||0)+1;return true;
  }
  function r305VaultTick(h,dt,r=null){
    const v=h?.r305Vault;if(!v||v.phase!=="running")return null;
    const cache=h.chests?.find(c=>c.id===v.cacheId);
    if(cache?.opened){
      v.phase="won";
      // Claiming with at least half the clock left earns a single Gold bonus.
      // Only the ordinary campaign owns a Gold purse; no score changes.
      if(v.fastBonus===3&&v.remaining>=v.limit/2&&r&&PGR.portableSupplyPool(r).length){
        r.gold=PGR.merchantGoldBalance(r)+v.fastBonus;v.bonusAwarded=v.fastBonus;
      }
      h.revision=(h.revision||0)+1;return "won"
    }
    if(!Number.isFinite(dt)||dt<=0)return null;
    v.remaining=Math.max(0,v.remaining-dt);
    if(v.remaining>0)return null;
    v.phase="expired";if(cache)cache.active=false;h.revision=(h.revision||0)+1;return "expired";
  }
  // R308: cached actual cardinal directions, rather than a compass
  // bearing which can point straight into a solid wall. The cache is
  // transient per floor and refreshes independently of render frame rate.
  const r308RouteCache=new WeakMap();
  function r308RouteHint(w,h,p,target,now){
    if(!w||!h||!p||!target||!Number.isFinite(now))return "";
    if(p.x===target.x&&p.y===target.y)return "HERE";
    let byTarget=r308RouteCache.get(h);if(!byTarget){byTarget=new Map();r308RouteCache.set(h,byTarget)}
    const key=cellKey(target.x,target.y);
    let row=byTarget.get(key);
    if(!row||row.world!==w||now<row.at||now-row.at>=500){
      const distances=new Map();r304ExpeditionReachable(w,h,target,distances);
      row={world:w,at:now,distances};if(byTarget.size>=4&&!byTarget.has(key))byTarget.delete(byTarget.keys().next().value);
      byTarget.set(key,row);
    }
    const distance=row.distances.get(cellKey(p.x,p.y));
    if(!Number.isFinite(distance))return "ROUTE BLOCKED";
    for(const [dx,dy,name] of [[0,-1,"NORTH"],[1,0,"EAST"],[0,1,"SOUTH"],[-1,0,"WEST"]]){
      const x=p.x+dx,y=p.y+dy;if(row.distances.get(cellKey(x,y))!==distance-1)continue;
      const bridge=h.weightBridge;
      if(bridge&&((bridge.pitTiles||[]).some(q=>q.x===x&&q.y===y)||(!bridge.rebuilt&&!bridge.stabilized&&(bridge.bridgeTiles||[]).some(q=>q.x===x&&q.y===y))))continue;
      const door=W.doorAt(h,x,y);
      const openable=door&&!door.open&&!door.locked&&!door.hidden&&door.type==="room";
      if(!W.playerWalkable(w.map,x,y,h)&&!openable)continue;
      return (openable?"OPEN DOOR ":"")+name+" · "+distance+" STEPS";
    }
    return "ROUTE BLOCKED";
  }
  // R316: only already charted cells may enter the route search.
  // Select reachable objective approach cells, then a known sanctuary.
  const r316CompassCache=new WeakMap();
  function r316CompassHint(w,h,p,known,now,preflight=false){
    if(!w||!h||!p||!known?.has||!Number.isFinite(now)||(!preflight&&!(p.r316CompassMs>0)))return "";
    const prior=r316CompassCache.get(p);
    if(prior&&prior.h===h&&prior.w===w&&prior.known===known&&prior.x===p.x&&prior.y===p.y&&prior.revision===h.revision&&prior.size===known.size&&now>=prior.at&&now-prior.at<500){
      if(!prior.step)return prior.text;
      const q=prior.step,d=W.doorAt(h,q.x,q.y),bridge=h.weightBridge,unsafe=bridge&&((bridge.pitTiles||[]).some(v=>v.x===q.x&&v.y===q.y)||(!bridge.rebuilt&&!bridge.stabilized&&(bridge.bridgeTiles||[]).some(v=>v.x===q.x&&v.y===q.y)));
      if(!unsafe&&!d?.hidden&&(W.playerWalkable(w.map,q.x,q.y,h)||(d&&!d.locked&&d.type==="room"&&!W.woodenObjectiveAt?.(h,q.x,q.y))))return prior.text;
    }
    const distances=new Map(),steps=new Map();
    r304ExpeditionReachable(w,h,p,distances,known,steps);
    const candidates=[],add=(q,label,priority,adjacent=false)=>{
      if(!q||!known.has(cellKey(q.x,q.y)))return;
      const cells=adjacent?[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:q.x+dx,y:q.y+dy})):[q];
      for(const v of cells){const key=cellKey(v.x,v.y),distance=distances.get(key);if(Number.isFinite(distance))candidates.push({label,priority,distance,step:steps.get(key)||null})}
    };
    if(h.exitOpen&&h.exitSigilCollected)add(w.exit,"EXIT",0);
    else if(h.objective?.complete){
      for(const q of h.items||[])if(q.active&&q.kind==="exitSigil")add(q,"EXIT SIGIL",0);
    }else{
      const type=h.objective?.type;
      if(type==="keys")for(const q of h.items||[])if(q.active&&q.kind==="key")add(q,"MAIN KEY",0);
      if(type==="generators")for(const q of h.generators||[])if(q.alive)add(q,"GENERATOR",0,true);
      if(type==="rescue"&&h.rescue&&!h.rescue.rescued)add(h.rescue,"SCOUT",0,true);
      if(["guardian","explore_guardian"].includes(type)&&h.guardian?.alive)add(h.guardian,"GUARDIAN",0,true);
    }
    // A sanctuary's known walkable interior is a valid fallback. Avoid
    // routing back to the current sanctuary when a reachable other exists.
    for(const room of w.rooms||[])if((w.sanctuaryRooms||[]).includes(room.id)){
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
        if(x===p.x&&y===p.y)continue;
        if(SYS.inSanctuary(w,x,y))add({x,y},"SANCTUARY",SYS.inSanctuary(w,p.x,p.y)?2:1);
      }
    }
    candidates.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
    const best=candidates[0],step=best?.step;
    let text="";
    if(best){
      if(!step)text=best.label+" · HERE";
      else{const d=W.doorAt(h,step.x,step.y),direction=step.x>p.x?"EAST":step.x<p.x?"WEST":step.y>p.y?"SOUTH":"NORTH";
        text=best.label+" · "+(d&&!d.open?"OPEN DOOR ":"")+direction+" · "+best.distance+" STEPS"}
    }
    r316CompassCache.set(p,{h,w,known,size:known.size,x:p.x,y:p.y,revision:h.revision,at:now,text,step});
    return text;
  }
  function r305VaultGuidance(h,p,w=null,now=0){
    const v=h?.r305Vault;if(!v||v.phase!=="running"||!p)return "";
    const c=h.chests?.find(x=>x.id===v.cacheId);if(!c)return "";
    if(w)return r308RouteHint(w,h,p,c,now);
    const x=c.x-p.x,y=c.y-p.y;
    return [y<0?"NORTH":y>0?"SOUTH":"",x<0?"WEST":x>0?"EAST":""].filter(Boolean).join("-")||"HERE";
  }
  function r308ExpeditionStatus(h){
    const notes=(h?.switches||[]).filter(s=>s.r300Expedition);
    if(notes.length!==3)return null;
    const cache=(h.chests||[]).find(c=>c.r300ExpeditionCache&&c.id===notes[0].r300CacheId);
    if(!cache)return null;
    const done=notes.filter(s=>s.toggled&&!s.active).length;
    if(!done)return null;
    return {done,cache,unlocked:done===3,claimed:Boolean(cache.opened)};
  }

  // R307: optional stranded merchant, separate from the mandatory scout
  // and all shop, alchemist, floor-objective and exit ownership.
  function r307InstallMerchant(w,h,r){
    const f=floorOf(r),prior=r?.r307MerchantFloor;
    if(![6,10,12,13,15].includes(f)||r?.daily||(prior!=null&&prior!==f)||h.r307Merchant)return null;
    const busy=busyRooms(w,h);
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const o of [...(h.switches||[]),...(h.chests||[])])if(o.r300Expedition||o.r300ExpeditionCache||o.r305VaultPad||o.r305VaultCache)busy.add(o.roomId);
    const reachable=r304ExpeditionReachable(w,h),reserved=new Set();
    for(const o of [...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shops||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[])])if(o&&Number.isFinite(o.x)&&Number.isFinite(o.y))reserved.add(cellKey(o.x,o.y));
    const sanctuaries=(w.sanctuaryRooms||[]).map(id=>w.rooms.find(q=>q.id===id)).filter(Boolean);
    const safe=p=>reachable.has(cellKey(p.x,p.y))&&!reserved.has(cellKey(p.x,p.y));
    const choices=[];
    for(const sanctuary of sanctuaries){
      const target=roomCells(w,h,sanctuary).find(safe);if(!target)continue;
      const distances=new Map();r304ExpeditionReachable(w,h,target,distances);
      for(const room of w.rooms||[]){
        if(!room||room.optional||room.sanctuary||room.sigilRoom||room.dedicatedHazard||room.voidRoom||room.traderRoom||busy.has(room.id)||room.w<5||room.h<5)continue;
        const point=roomCells(w,h,room).find(p=>safe(p)&&distances.get(cellKey(p.x,p.y))>=8&&distances.get(cellKey(p.x,p.y))<=28);
        if(point)choices.push({...point,targetRoomId:sanctuary.id,targetX:target.x,targetY:target.y,distance:distances.get(cellKey(point.x,point.y))});
      }
    }
    if(!choices.length)return null;
    choices.sort((a,b)=>a.roomId-b.roomId||a.targetRoomId-b.targetRoomId||a.y-b.y||a.x-b.x);
    let hash=2166136261;for(const ch of String(r.seed)+"|"+f+"|stranded-merchant"){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619)}
    const q=choices[(hash>>>0)%choices.length];
    h.r307Merchant={id:"r307-merchant-f"+f,x:q.x,y:q.y,roomId:q.roomId,targetRoomId:q.targetRoomId,targetX:q.targetX,targetY:q.targetY,distance:q.distance,phase:"waiting",stepMs:0,reward:5};
    r.r307MerchantFloor=f;return h.r307Merchant;
  }
  // R342: rescue guidance follows the merchant first if separated,
  // then the originally reachable sanctuary. Existing rescue completion
  // accepts any sanctuary; never force the selected destination.
  function r342EscortGuidance(w,h,p,now,route=r308RouteHint){
    const m=h?.r307Merchant;
    if(!m||m.phase!=="following"||!p||!(p.health>0)||!Number.isFinite(now))return "";
    if(SYS.inSanctuary(w,p.x,p.y)&&SYS.inSanctuary(w,m.x,m.y)&&W.roomAt(w,p.x,p.y)===W.roomAt(w,m.x,m.y))return "ESCORT — SAFE";
    const gap=Math.abs(m.x-p.x)+Math.abs(m.y-p.y);
    if(gap>3)return "MERCHANT BEHIND — "+route(w,h,p,m,now);
    if(SYS.inSanctuary(w,p.x,p.y))return "WAIT FOR MERCHANT";
    if(!Number.isSafeInteger(m.targetX)||!Number.isSafeInteger(m.targetY))return "ESCORT — FIND A SANCTUARY";
    const target={x:m.targetX,y:m.targetY};
    const hint=route(w,h,p,target,now);
    return hint==="ROUTE BLOCKED"?"ESCORT — FIND ANOTHER SANCTUARY":"SANCTUARY — "+hint;
  }
  function r307Recruit(h,p){
    const m=h?.r307Merchant;if(!m||m.phase!=="waiting"||!p||p.health<=0||Math.abs(m.x-p.x)+Math.abs(m.y-p.y)>1)return false;
    m.phase="following";m.stepMs=0;h.revision=(h.revision||0)+1;return true;
  }
  function r307EscortTick(w,h,r,players,dt,api){
    const m=h?.r307Merchant;if(!m||m.phase!=="following"||!Number.isFinite(dt)||dt<=0)return null;
    const live=(players||[]).filter(p=>p&&p.health>0);
    if(!live.length)return null;
    const target=live.slice().sort((a,b)=>Math.abs(a.x-m.x)+Math.abs(a.y-m.y)-Math.abs(b.x-m.x)-Math.abs(b.y-m.y))[0];
    const finish=()=>{
      if(!api.inSanctuary(w,m.x,m.y)||!live.some(p=>api.inSanctuary(w,p.x,p.y)&&api.roomAt(w,p.x,p.y)===api.roomAt(w,m.x,m.y)))return false;
      const balance=api.goldBalance(r),next=balance+m.reward;if(!Number.isSafeInteger(next))return false;
      m.phase="rescued";r.gold=next;h.revision=(h.revision||0)+1;return true;
    };
    if(finish())return "rescued";
    m.stepMs=Math.max(0,m.stepMs-dt);if(m.stepMs>0)return null;
    m.stepMs=280;
    const targetSafe=api.inSanctuary(w,target.x,target.y),sameSafe=targetSafe&&api.inSanctuary(w,m.x,m.y)&&api.roomAt(w,m.x,m.y)===api.roomAt(w,target.x,target.y);
    if(!targetSafe&&Math.abs(target.x-m.x)+Math.abs(target.y-m.y)<=1)return null;
    const blocked=[...(h.blockingDecor||[]),...(h.generators||[]).filter(g=>g.alive),...(h.traps||[]).filter(t=>t.active),...(h.enemies||[]).filter(e=>e.alive),...live.filter(p=>p!==target)];
    const bridge=h.weightBridge;
    if(bridge){blocked.push(...(bridge.pitTiles||[]));if(!bridge.rebuilt&&!bridge.stabilized)blocked.push(...(bridge.bridgeTiles||[]))}
    const routeHost={...h,blockingDecor:blocked.filter(o=>!(o.x===m.x&&o.y===m.y)&&!(o.x===target.x&&o.y===target.y))};
    // If the leader is safely inside, aim for an unoccupied tile in
    // that same room rather than stopping outside an adjacent threshold.
    const safeStep=q=>q&&api.walkable(w.map,q.x,q.y,h)&&!blocked.some(o=>o.x===q.x&&o.y===q.y)&&!live.some(p=>p.x===q.x&&p.y===q.y);
    let next=null;
    if(targetSafe&&!sameSafe&&Math.abs(target.x-m.x)+Math.abs(target.y-m.y)<=1){
      const roomId=api.roomAt(w,target.x,target.y),room=w.rooms?.find(r=>r.id===roomId);
      const candidates=[];
      if(room)for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
        const q={x,y};if(api.roomAt(w,x,y)===roomId&&safeStep(q))candidates.push(q);
      }
      candidates.sort((a,b)=>Math.abs(a.x-m.x)+Math.abs(a.y-m.y)-Math.abs(b.x-m.x)-Math.abs(b.y-m.y)||a.y-b.y||a.x-b.x);
      const safeRoute={...routeHost,blockingDecor:[...routeHost.blockingDecor,...live]};
      for(const q of candidates){const step=api.pathStep(w,safeRoute,m,q,true);if(step&&Math.abs(step.x-m.x)+Math.abs(step.y-m.y)===1&&safeStep(step)){next=step;break}}
    }else next=api.pathStep(w,routeHost,m,target,true);
    if(!next||Math.abs(next.x-m.x)+Math.abs(next.y-m.y)!==1||!safeStep(next))return null;
    const from={x:m.x,y:m.y};m.x=next.x;m.y=next.y;h.revision=(h.revision||0)+1;
    api.motion?.(m,from,next);
    return finish()?"rescued":null;
  }

  // R309: four interconnected runes. Each footstep flips itself and
  // its two orthogonal neighbours. The seeded starting pattern is
  // reachable by construction, and the prize is entirely optional.
  const r309RuneMasks=[7,11,13,14];
  function r309RuneMove(bits,index){
    return Number.isInteger(index)&&index>=0&&index<4?(bits^r309RuneMasks[index])&15:bits;
  }
  function r309RunePlan(seed){
    let hash=2166136261;for(const ch of String(seed)+"|rune-vault"){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619)}
    const a=(hash>>>0)%4,b=(a+1+((hash>>>8)%3))%4;
    const moves=[a,b];if((hash>>>16)&1)moves.push([0,1,2,3].find(i=>!moves.includes(i)));
    return moves.reduce((bits,i)=>r309RuneMove(bits,i),15);
  }
  function r309InstallRunes(w,h,r){
    const f=floorOf(r),prior=r?.r309RuneFloor;
    if(![8,10,12,14,15].includes(f)||r?.daily||(prior!=null&&prior!==f)||h.r309Runes)return null;
    const busy=busyRooms(w,h);
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const o of [...(h.switches||[]),...(h.chests||[])])if(o.r300Expedition||o.r300ExpeditionCache||o.r305VaultPad||o.r305VaultCache)busy.add(o.roomId);
    if(h.r307Merchant)busy.add(h.r307Merchant.roomId);
    const reachable=r304ExpeditionReachable(w,h),reserved=new Set();
    for(const o of [...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shops||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[])])if(o&&Number.isFinite(o.x)&&Number.isFinite(o.y))reserved.add(cellKey(o.x,o.y));
    const rooms=(w.rooms||[]).filter(q=>q&&!q.optional&&!q.sanctuary&&!q.sigilRoom&&!q.dedicatedHazard&&!q.voidRoom&&!q.traderRoom&&!busy.has(q.id)&&q.w>=6&&q.h>=6);
    const choices=[];
    for(const room of rooms){
      const cells=roomCells(w,h,room).filter(q=>reachable.has(cellKey(q.x,q.y))&&!reserved.has(cellKey(q.x,q.y)));
      const keys=new Set(cells.map(q=>cellKey(q.x,q.y)));
      for(const q of cells){
        const pads=[q,{x:q.x+1,y:q.y,roomId:q.roomId},{x:q.x,y:q.y+1,roomId:q.roomId},{x:q.x+1,y:q.y+1,roomId:q.roomId}];
        if(!pads.every(p=>keys.has(cellKey(p.x,p.y))))continue;
        const cache=cells.find(p=>!pads.some(a=>p.x===a.x&&p.y===a.y)&&pads.some(a=>Math.abs(a.x-p.x)+Math.abs(a.y-p.y)===1));
        if(cache){choices.push({pads,cache,roomId:room.id});break}
      }
    }
    if(!choices.length)return null;
    const id="r309-runes-f"+f,initial=r309RunePlan(String(r.seed)+"|"+f);
    const selected=choices[(initial+f)%choices.length];
    h.switches=h.switches||[];h.chests=h.chests||[];
    h.switches.push(...selected.pads.map((q,i)=>({id:id+"-"+i,...q,active:true,toggled:false,shotOnly:false,r309Rune:true,r309RuneIndex:i})));
    h.chests.push({id:id+"-cache",...selected.cache,active:false,locked:false,depth:7,r309RuneCache:true,loot:{kind:"mapReveal",qty:1,rarity:"GOLD MEDAL",name:"Runic Cartographer's Eye"}});
    h.r309Runes={id,cacheId:id+"-cache",roomId:selected.roomId,bits:initial,initial,phase:"ready",moves:0};
    r.r309RuneFloor=f;return h.r309Runes;
  }
  function r309PressRune(h,sw,p,shot){
    const v=h?.r309Runes;
    if(!v||v.phase==="solved"||!sw?.r309Rune||!sw.active||shot||p?.x!==sw.x||p?.y!==sw.y||!Number.isInteger(sw.r309RuneIndex)||sw.r309RuneIndex<0||sw.r309RuneIndex>3)return null;
    const rows=(h.switches||[]).filter(q=>q.r309Rune),cache=(h.chests||[]).find(q=>q.id===v.cacheId&&q.r309RuneCache);
    if(rows.length!==4||!rows.includes(sw)||!cache)return null;
    v.bits=r309RuneMove(v.bits,sw.r309RuneIndex);v.moves++;v.phase=v.bits===15?"solved":"active";
    if(v.phase==="solved"){for(const row of rows){row.active=false;row.toggled=true}cache.active=true}
    h.revision=(h.revision||0)+1;
    return {solved:v.phase==="solved",lit:[0,1,2,3].filter(i=>v.bits&(1<<i)).length};
  }

  // Extra seeded supplies; never replace existing floor resources.
  function r317PlaceSupplies(w,h,r){
    const pool=PGR.portableSupplyPool(r);
    if(!pool.length||h.r317SuppliesPlaced)return 0;
    const busy=busyRooms(w,h),reachable=r304ExpeditionReachable(w,h),reserved=new Set();
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const o of [...(h.switches||[]),...(h.chests||[])])if(o.r300Expedition||o.r300ExpeditionCache||o.r305VaultPad||o.r305VaultCache||o.r309Rune||o.r309RuneCache)busy.add(W.roomAt(w,o.x,o.y));
    if(h.r307Merchant)busy.add(h.r307Merchant.roomId);
    for(const o of [...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shops||[]),...(h.enemies||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[])])if(o&&Number.isFinite(o.x)&&Number.isFinite(o.y))reserved.add(cellKey(o.x,o.y));
    const hash=s=>PGR.portableSupplyHash(String(r.seed)+"|"+r.floor+"|"+s);
    const rooms=(w.rooms||[]).filter(q=>q&&!q.optional&&!q.sanctuary&&!q.sigilRoom&&!q.dedicatedHazard&&!q.voidRoom&&!q.traderRoom&&!busy.has(q.id)&&q.w>=5&&q.h>=5).sort((a,b)=>hash("room"+a.id)-hash("room"+b.id)||a.id-b.id);
    const limit=Number(r.floor)>=7?2:1;let placed=0;
    for(const room of rooms){
      if(placed>=limit)break;
      const cells=roomCells(w,h,room).filter(q=>reachable.has(cellKey(q.x,q.y))&&!reserved.has(cellKey(q.x,q.y))&&W.playerWalkable(w.map,q.x,q.y,h)).sort((a,b)=>hash(cellKey(a.x,a.y))-hash(cellKey(b.x,b.y)));
      if(!cells.length)continue;
      const q=cells[0],loot=PGR.portableLootForFloor(r,"room-supply-"+placed);if(!loot)break;
      h.items.push({id:"r317-supply-f"+r.floor+"-"+placed,...q,kind:loot.kind,title:loot.name,active:true,r317Supply:true});reserved.add(cellKey(q.x,q.y));placed++;
    }
    h.r317SuppliesPlaced=true;return placed;
  }
  // R330: optional encounters vary their first eligible floor by campaign seed.
  // Existing recorded floors win (including restored floor-entry checkpoints).
  // If no safe room exists on the chosen floor, later eligible floors can retry.
  function r330EncounterFloor(r,f,eligible,key,prior){
    if(!eligible.includes(f))return false;
    if(prior!=null)return prior===f;
    const planned=eligible[PGR.portableSupplyHash(String(r.seed)+"|encounter-floor|"+key)%eligible.length];
    return f>=planned;
  }
  // R321: optional stone track, confined to an unobstructed interior.
  function r321InstallStone(w,h,r){
    const f=floorOf(r);
    if(!r330EncounterFloor(r,f,[6,9,11,13,15],"stone",r.r321StoneFloor)||!PGR.portableSupplyPool(r).length||h.r321Stone)return null;
    const busy=busyRooms(w,h),reachable=r304ExpeditionReachable(w,h),reserved=new Set();
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const o of [...(h.switches||[]),...(h.chests||[])])if(o.r300Expedition||o.r300ExpeditionCache||o.r305VaultPad||o.r305VaultCache||o.r309Rune||o.r309RuneCache)busy.add(roomAt(w,o.x,o.y));
    if(h.r307Merchant)busy.add(h.r307Merchant.roomId);
    for(const o of [...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shrines||[]),...(h.shops||[]),...(h.enemies||[]),...(h.doors||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[])])if(Number.isFinite(o?.x)&&Number.isFinite(o?.y))reserved.add(cellKey(o.x,o.y));
    const rooms=(w.rooms||[]).filter(q=>q&&!q.optional&&!q.sanctuary&&!q.sigilRoom&&!q.dedicatedHazard&&!q.voidRoom&&!q.traderRoom&&!busy.has(q.id)&&q.w>=5&&q.h>=5);
    const choices=[];
    for(const room of rooms){
      const cells=new Set(roomCells(w,h,room).filter(q=>reachable.has(cellKey(q.x,q.y))&&!reserved.has(cellKey(q.x,q.y))).map(q=>cellKey(q.x,q.y)));
      for(let y=room.y+1;y+2<room.y+room.h;y++)for(let x=room.x+1;x+2<room.x+room.w;x++){
        if(!Array.from({length:9},(_,i)=>cellKey(x+i%3,y+Math.floor(i/3))).every(k=>cells.has(k)))continue;
        if(x+2>=room.x+room.w-1||y+2>=room.y+room.h-1)continue;
        choices.push({x,y,roomId:room.id});
      }
    }
    if(!choices.length)return null;
    const q=choices[PGR.portableSupplyHash(String(r.seed)+"|"+f+"|stone-vault")%choices.length],id="r321-stone-f"+f;
    const track=[{x:q.x+1,y:q.y+1},{x:q.x+2,y:q.y+1},{x:q.x+2,y:q.y+2}],reset={x:q.x,y:q.y+2},cache={x:q.x,y:q.y};
    const loot=PGR.portableLootForFloor(r,"stone-vault");if(!loot)return null;
    h.switches.push({id:id+"-reset",...reset,roomId:q.roomId,active:true,r321Reset:true});
    h.chests.push({id:id+"-cache",...cache,roomId:q.roomId,active:false,locked:false,depth:7,r321StoneCache:true,loot});
    h.r321Stone={id,roomId:q.roomId,track,block:{...track[0]},plate:{...track[2]},resetId:id+"-reset",cacheId:id+"-cache",phase:"ready",moves:0};
    r.r321StoneFloor=f;return h.r321Stone;
  }
  function r321StoneCanMove(w,h,q,players){
    if(!W.playerWalkable(w.map,q.x,q.y,h)||SYS.inSanctuary(w,q.x,q.y)||occupied(h,q.x,q.y))return false;
    if((players||[]).some(p=>p?.health>0&&p.x===q.x&&p.y===q.y))return false;
    if((h.traps||[]).some(p=>p.x===q.x&&p.y===q.y)||(h.chests||[]).some(p=>p.x===q.x&&p.y===q.y))return false;
    if([h.rescue,h.r307Merchant,h.stalker,h.deathCache].some(p=>p&&p.active!==false&&p.x===q.x&&p.y===q.y))return false;
    return true;
  }
  function r321PushStone(w,h,p,dx,dy,players=[]){
    const v=h?.r321Stone;if(!v||!p||v.block.x!==p.x+dx||v.block.y!==p.y+dy)return null;
    if(v.phase==="solved"||p.health<=0||Math.abs(dx)+Math.abs(dy)!==1||!Number.isInteger(dx)||!Number.isInteger(dy))return false;
    const next={x:v.block.x+dx,y:v.block.y+dy};
    if(!v.track.some(q=>q.x===next.x&&q.y===next.y)||!r321StoneCanMove(w,h,next,players))return false;
    const solved=next.x===v.plate.x&&next.y===v.plate.y,cache=h.chests.find(q=>q.id===v.cacheId&&q.r321StoneCache);
    if(solved&&(!cache||cache.opened))return false;
    v.block=next;v.moves++;v.phase=solved?"solved":"active";
    if(solved){cache.active=true;const reset=h.switches.find(q=>q.id===v.resetId);if(reset)reset.active=false}
    h.revision=(h.revision||0)+1;return solved?"solved":"moved";
  }
  function r321ResetStone(w,h,p,sw,shot,players=[]){
    const v=h?.r321Stone;if(!v||!p||v.phase==="solved"||!sw?.r321Reset||sw.id!==v.resetId||!sw.active||shot||p.health<=0||p.x!==sw.x||p.y!==sw.y)return false;
    const origin=v.track[0];if(v.block.x===origin.x&&v.block.y===origin.y)return false;
    if(!r321StoneCanMove(w,h,origin,players))return false;
    v.block={...origin};v.moves=0;v.phase="ready";h.revision=(h.revision||0)+1;return true;
  }
  // R328: a shared abandoned field station. Choose one useful resupply;
  // R338 adds an armour bench; full resources never consume supplies.
  function r328InstallStation(w,h,r){
    const f=floorOf(r);
    if(!r330EncounterFloor(r,f,[5,8,12,14],"station",r.r328StationFloor)||!PGR.portableSupplyPool(r).length||h.r328Station)return null;
    const busy=busyRooms(w,h),reachable=r304ExpeditionReachable(w,h),reserved=new Set();
    for(const q of h.floorTrial?.nodes||[])busy.add(q.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const q of [h.r307Merchant,h.r321Stone,h.r309Runes,h.r305Vault])if(q?.roomId!=null)busy.add(q.roomId);
    for(const q of [...(h.switches||[]),...(h.chests||[])])if(q.r300Expedition||q.r300ExpeditionCache||q.r305VaultPad||q.r305VaultCache||q.r309Rune||q.r309RuneCache)busy.add(W.roomAt(w,q.x,q.y));
    for(const q of [...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shrines||[]),...(h.shops||[]),...(h.enemies||[]),...(h.doors||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[])])if(Number.isFinite(q?.x)&&Number.isFinite(q?.y))reserved.add(cellKey(q.x,q.y));
    const choices=[];
    for(const room of w.rooms||[]){
      if(!room||busy.has(room.id)||room.optional||room.sanctuary||room.sigilRoom||room.dedicatedHazard||room.voidRoom||room.traderRoom||room.dangerous||room.w<5||room.h<5)continue;
      const cells=new Set(roomCells(w,h,room).filter(q=>reachable.has(cellKey(q.x,q.y))&&!reserved.has(cellKey(q.x,q.y))&&W.playerWalkable(w.map,q.x,q.y,h)).map(q=>cellKey(q.x,q.y)));
      for(let y=room.y+1;y+1<room.y+room.h;y++)for(let x=room.x+1;x+2<room.x+room.w;x++){
        if([0,1,2].every(i=>cells.has(cellKey(x+i,y))&&cells.has(cellKey(x+i,y+1))))choices.push({x,y,roomId:room.id});
      }
    }
    if(!choices.length)return null;
    const q=choices[PGR.portableSupplyHash(String(r.seed)+"|"+f+"|field-station")%choices.length],id="r328-station-f"+f;
    h.switches.push({id:id+"-medical",x:q.x,y:q.y,roomId:q.roomId,active:true,r328Station:"medical"},{id:id+"-ammo",x:q.x+2,y:q.y,roomId:q.roomId,active:true,r328Station:"ammo"},{id:id+"-armour",x:q.x+1,y:q.y+1,roomId:q.roomId,active:true,r328Station:"armour"});
    h.r328Station={id,roomId:q.roomId,phase:"ready",choice:null,options:["medical","ammo","armour"]};r.r328StationFloor=f;return h.r328Station;
  }
  function r328ClaimStation(h,p,sw,shot=false){
    const v=h?.r328Station;
    if(!v||v.phase!=="ready"||!p||!(p.health>0)||shot||!sw?.active||p.x!==sw.x||p.y!==sw.y)return null;
    // Legacy two-pad saved fixtures remain valid; new installations declare three.
    const options=Array.isArray(v.options)?v.options:["medical","ammo"];
    if(options.length!==2&&options.length!==3||new Set(options).size!==options.length||!options.every(k=>["medical","ammo","armour"].includes(k))||!options.includes("medical")||!options.includes("ammo"))return null;
    const rows=(h.switches||[]).filter(s=>options.some(k=>s.id===v.id+"-"+k));
    if(rows.length!==options.length||new Set(rows.map(s=>s.id)).size!==options.length||!rows.includes(sw)||rows.some(s=>!s.active||s.id!==v.id+"-"+s.r328Station)||!options.includes(sw.r328Station)||sw.id!==v.id+"-"+sw.r328Station)return null;
    const medical=sw.r328Station==="medical",armour=sw.r328Station==="armour",key=medical?"health":armour?"armor":"mana",cap=medical?p.maxHealth:armour?PGR.armourCap(p):p.maxMana;
    if(!Number.isFinite(p[key])||!Number.isFinite(cap)||p[key]<0||cap<p[key])return null;
    const amount=Math.min(medical?5:armour?4:45,cap-p[key]);
    if(!(amount>0))return {full:true,choice:sw.r328Station,amount:0};
    p[key]+=amount;if(medical||armour)p.hpBarMs=3200;else p.ammoFlashMs=C.player.ammoFlashMs;
    v.phase="claimed";v.choice=sw.r328Station;
    for(const row of rows){row.active=false;row.toggled=row===sw}
    h.revision=(h.revision||0)+1;return {choice:v.choice,amount};
  }
  // R341: one optional crossbow service brake per campaign. It is never
  // placed on an active hazard tile and cannot replace an authored trial.
  function r341InstallBrake(w,h,r){
    const f=floorOf(r);
    if(!r330EncounterFloor(r,f,[6,8,9,10,11,12,13,14,15],"crossbow-brake",r.r341BrakeFloor)||!PGR.portableSupplyPool(r).length||h.r341Brake)return null;
    const reachable=r304ExpeditionReachable(w,h),blockedRooms=new Set([w.startRoomId,w.exitRoomId,h.sigilRoomId,...(h.floorTrial?.roomIds||[]),...(h.floorTrial?.nodes||[]).map(q=>q.roomId)]);
    for(const q of [h.rescue,h.memoryPuzzle,h.sequenceTorchPuzzle,h.weightBridge,h.boulderTrap,h.r307Merchant,h.r321Stone,h.r328Station,h.r309Runes])if(q?.roomId!=null)blockedRooms.add(q.roomId);
    const reserved=new Set([...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shrines||[]),...(h.shops||[]),...(h.enemies||[]),...(h.doors||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[])].filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y)).map(q=>cellKey(q.x,q.y)));
    const danger=new Set((h.hazardRooms||[]).flatMap(q=>(q.cells||[]).map(c=>cellKey(c.x,c.y))));
    const choices=[];
    for(const hazard of h.hazardRooms||[]){
      if(hazard.type!=="arrows"||!hazard.r298ArrowMechanism||blockedRooms.has(hazard.roomId)||hazard.r341Disabled)continue;
      const room=(w.rooms||[]).find(q=>q.id===hazard.roomId);
      if(!room||room.sanctuary||room.sigilRoom||room.optional||room.traderRoom)continue;
      for(const q of roomCells(w,h,room)){
        const key=cellKey(q.x,q.y);
        if(reserved.has(key)||danger.has(key)||!reachable.has(key)||!W.playerWalkable(w.map,q.x,q.y,h))continue;
        if(!(hazard.cells||[]).some(c=>Math.abs(c.x-q.x)+Math.abs(c.y-q.y)===1))continue;
        choices.push({q,hazard});
      }
    }
    if(!choices.length)return null;
    const {q,hazard}=choices[PGR.portableSupplyHash(String(r.seed)+"|"+f+"|crossbow-brake")%choices.length],id="r341-brake-f"+f;
    h.switches.push({id,...q,active:true,toggled:false,shotOnly:false,r341Brake:true,hazardId:hazard.id});
    h.r341Brake={id,hazardId:hazard.id,roomId:q.roomId,phase:"ready"};r.r341BrakeFloor=f;return h.r341Brake;
  }
  function r341UseBrake(h,p,sw,shot=false){
    const v=h?.r341Brake;
    if(!v||v.phase!=="ready"||!sw?.r341Brake||!sw.active||sw.id!==v.id||sw.hazardId!==v.hazardId||!p||p.health<=0||shot||p.x!==sw.x||p.y!==sw.y||!(h.switches||[]).includes(sw))return false;
    const hazard=(h.hazardRooms||[]).find(q=>q.id===v.hazardId&&q.roomId===v.roomId&&q.type==="arrows"&&q.r298ArrowMechanism);
    if(!hazard||hazard.r341Disabled)return false;
    hazard.r341Disabled=true;sw.active=false;sw.toggled=true;v.phase="disabled";h.revision=(h.revision||0)+1;return true;
  }
  // R403: one optional two-locker salvage choice, distinct from immediate field-station healing.
  function r403InstallSalvage(w,h,r){
    const f=floorOf(r),pool=PGR.portableSupplyPool(r);
    if(r?.tutorialSandbox||!r330EncounterFloor(r,f,[7,9,10,12,13,15],"salvage",r.r403SalvageFloor)||pool.length<2||h.r403Salvage)return null;
    const busy=busyRooms(w,h),reachable=r304ExpeditionReachable(w,h),reserved=new Set();
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const q of [h.r307Merchant,h.r321Stone,h.r328Station,h.r309Runes,h.r341Brake,h.r114BossFight])if(q?.roomId!=null)busy.add(q.roomId);
    for(const q of [...(h.switches||[]),...(h.chests||[])])if(q.r300Expedition||q.r300ExpeditionCache||q.r305VaultPad||q.r305VaultCache||q.r309Rune||q.r309RuneCache)busy.add(q.roomId??W.roomAt(w,q.x,q.y));
    for(const q of [...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shrines||[]),...(h.shops||[]),...(h.enemies||[]),...(h.doors||[]),...(h.blockingDecor||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[]),h.stalker,h.guardian,h.alchemist,h.sanctuaryKeeper])if(Number.isFinite(q?.x)&&Number.isFinite(q?.y))reserved.add(cellKey(q.x,q.y));
    const choices=[];
    for(const room of w.rooms||[]){
      if(!room||busy.has(room.id)||room.optional||room.sanctuary||room.sigilRoom||room.dedicatedHazard||room.voidRoom||room.traderRoom||room.dangerous||room.w<5||room.h<5)continue;
      const cells=new Map(roomCells(w,h,room).filter(q=>reachable.has(cellKey(q.x,q.y))&&!reserved.has(cellKey(q.x,q.y))&&W.playerWalkable(w.map,q.x,q.y,h)).map(q=>[cellKey(q.x,q.y),q]));
      for(const q of cells.values())for(const [dx,dy] of [[2,0],[0,2]]){
        const other=cells.get(cellKey(q.x+dx,q.y+dy)),gap=cells.get(cellKey(q.x+dx/2,q.y+dy/2));
        if(other&&gap)choices.push([q,other]);
      }
    }
    if(!choices.length)return null;
    const hash=PGR.portableSupplyHash(String(r.seed)+"|"+f+"|salvage-lockers"),cells=choices[hash%choices.length],first=hash%pool.length,second=(first+1+PGR.portableSupplyHash(String(r.seed)+"|salvage-choice")%(pool.length-1))%pool.length;
    const options=[pool[first],pool[second]],id="r403-salvage-f"+f;
    if(!options.every(k=>PGR.portableSupply(k)))return null;
    h.switches.push(...cells.map((q,i)=>({id:id+"-"+i,...q,active:true,toggled:false,shotOnly:false,r403Salvage:options[i]})));
    h.r403Salvage={id,roomId:cells[0].roomId,phase:"ready",options,choice:null};
    r.r403SalvageFloor=f;return h.r403Salvage;
  }
  function r403ClaimSalvage(h,p,sw,shot=false){
    const v=h?.r403Salvage;
    if(!v||v.phase!=="ready"||!p||!(p.health>0)||shot||!sw?.active||p.x!==sw.x||p.y!==sw.y||!Array.isArray(v.options)||v.options.length!==2||new Set(v.options).size!==2)return null;
    const rows=v.options.map((k,i)=>(h.switches||[]).find(q=>q.id===v.id+"-"+i&&q.r403Salvage===k&&q.active));
    if(rows.some(q=>!q)||!rows.includes(sw))return null;
    const def=PGR.portableSupply(sw.r403Salvage);
    if(!def)return null;
    if(!PGR.inventoryAdd(p,{kind:def.kind,name:def.name,short:def.short,qty:1}))return {full:true,name:def.name};
    v.phase="claimed";v.choice=def.kind;
    for(const row of rows){row.active=false;row.toggled=row===sw}
    h.revision=(h.revision||0)+1;return {name:def.name,kind:def.kind};
  }
  // R405: balance three interconnected cisterns without a timer or resource cost.
  function r405InstallSluice(w,h,r){
    const f=floorOf(r);
    if(r?.tutorialSandbox||!PGR.portableSupplyPool(r).length||!r330EncounterFloor(r,f,[8,10,11,12,14,15],"sluice",r.r405SluiceFloor)||h.r405Sluice)return null;
    const busy=busyRooms(w,h),reachable=r304ExpeditionReachable(w,h),reserved=new Set();
    for(const n of h.floorTrial?.nodes||[])busy.add(n.roomId);
    for(const id of h.floorTrial?.roomIds||[])busy.add(id);
    for(const q of [h.r307Merchant,h.r321Stone,h.r328Station,h.r309Runes,h.r341Brake,h.r114BossFight,h.r403Salvage])if(q?.roomId!=null)busy.add(q.roomId);
    for(const q of [...(h.switches||[]),...(h.chests||[])])if(q.r300Expedition||q.r300ExpeditionCache||q.r305VaultPad||q.r305VaultCache||q.r309Rune||q.r309RuneCache)busy.add(q.roomId??W.roomAt(w,q.x,q.y));
    for(const q of [...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.switches||[]),...(h.shrines||[]),...(h.shops||[]),...(h.enemies||[]),...(h.doors||[]),...(h.blockingDecor||[]),...(w.decor||[]),...(w.wallLights||[]),...(w.fireplaces||[]),h.stalker,h.guardian,h.alchemist,h.sanctuaryKeeper])if(Number.isFinite(q?.x)&&Number.isFinite(q?.y))reserved.add(cellKey(q.x,q.y));
    const choices=[];
    for(const room of w.rooms||[]){
      if(!room||busy.has(room.id)||room.optional||room.sanctuary||room.sigilRoom||room.dedicatedHazard||room.voidRoom||room.traderRoom||room.dangerous||room.w<5||room.h<5)continue;
      const cells=new Map(roomCells(w,h,room).filter(q=>reachable.has(cellKey(q.x,q.y))&&!reserved.has(cellKey(q.x,q.y))&&W.playerWalkable(w.map,q.x,q.y,h)).map(q=>[cellKey(q.x,q.y),q]));
      for(const q of cells.values()){
        const square=Array.from({length:9},(_,i)=>cells.get(cellKey(q.x+i%3,q.y+Math.floor(i/3))));
        if(square.every(Boolean))choices.push([square[0],square[2],square[8],square[6]]);
      }
    }
    if(!choices.length)return null;
    const loot=PGR.portableLootForFloor(r,"sluice-reward");if(!loot||!PGR.portableSupply(loot.kind))return null;
    const hash=PGR.portableSupplyHash(String(r.seed)+"|"+f+"|sluice"),cells=choices[hash%choices.length],id="r405-sluice-f"+f;
    const levels=[4,1,1];for(let i=0;i<hash%3;i++)levels.push(levels.shift());
    h.switches.push(...cells.map((q,i)=>({id:id+"-"+i,...q,active:i<3,toggled:false,shotOnly:false,r405Sluice:i})));
    h.r405Sluice={id,roomId:cells[0].roomId,phase:"ready",levels,loot:loot.kind,moves:0};
    r.r405SluiceFloor=f;return h.r405Sluice;
  }
  function r405UseSluice(h,p,sw,shot=false){
    const v=h?.r405Sluice,i=sw?.r405Sluice;
    if(!v||!p||!(p.health>0)||shot||!sw?.active||p.x!==sw.x||p.y!==sw.y||!Number.isInteger(i)||i<0||i>3||sw.id!==v.id+"-"+i||!(h.switches||[]).includes(sw))return null;
    const rows=[0,1,2,3].map(k=>(h.switches||[]).find(q=>q.id===v.id+"-"+k&&q.r405Sluice===k));
    if(rows.some(q=>!q)||!Array.isArray(v.levels)||v.levels.length!==3||!v.levels.every(n=>Number.isInteger(n)&&n>=0&&n<=6)||v.levels.reduce((a,b)=>a+b,0)!==6)return null;
    if(i===3){
      if(v.phase!=="solved")return null;
      const def=PGR.portableSupply(v.loot);if(!def)return null;
      if(!PGR.inventoryAdd(p,{kind:def.kind,name:def.name,short:def.short,qty:1}))return {full:true};
      v.phase="claimed";sw.active=false;sw.toggled=true;h.revision=(h.revision||0)+1;return {claimed:true,name:def.name};
    }
    if(v.phase!=="ready"||rows.slice(0,3).some(q=>!q.active)||rows[3].active)return null;
    if(v.levels[i]===0)return {empty:true,levels:[...v.levels]};
    v.levels[i]--;v.levels[(i+1)%3]++;v.moves++;
    const solved=v.levels.every(n=>n===2);
    if(solved){v.phase="solved";for(const row of rows.slice(0,3)){row.active=false;row.toggled=true}rows[3].active=true}
    h.revision=(h.revision||0)+1;return {solved,levels:[...v.levels]};
  }
  const baseDecorate=SYS.decorate.bind(SYS);
  SYS.decorate=function r115Decorate(worldState,hostState,runState){
    const result=baseDecorate(worldState,hostState,runState),resolved=result||hostState;installTrial(worldState,resolved,runState);r300InstallExpedition(worldState,resolved,runState);r305InstallVault(worldState,resolved,runState);r307InstallMerchant(worldState,resolved,runState);r309InstallRunes(worldState,resolved,runState);r317PlaceSupplies(worldState,resolved,runState);r321InstallStone(worldState,resolved,runState);r328InstallStation(worldState,resolved,runState);r341InstallBrake(worldState,resolved,runState);r403InstallSalvage(worldState,resolved,runState);r405InstallSluice(worldState,resolved,runState);return resolved
  };
  const baseUpdateObjective=SYS.updateObjective.bind(SYS);
  SYS.updateObjective=function r115UpdateObjective(hostState,runState,explorePct=0){
    const result=baseUpdateObjective(hostState,runState,explorePct),trial=hostState?.floorTrial;
    if(!trial)return result;
    const done=refreshTrial(hostState);
    if(!done){if(hostState.objective)hostState.objective.complete=false;hostState.exitOpen=false;return false}
    return result
  };
  const baseObjectiveText=SYS.objectiveText.bind(SYS);
  SYS.objectiveText=function r115ObjectiveText(hostState,runState,explorePct=0){
    const expedition=r308ExpeditionStatus(hostState),expeditionText=expedition?(expedition.claimed?" • EXPEDITION CACHE CLAIMED":expedition.unlocked?" • EXPEDITION CACHE UNLOCKED":` • EXPEDITION NOTES ${expedition.done}/3`):"",v=hostState?.r305Vault,suffix=v?.phase==="running"?` • OPTIONAL VAULT: ${Math.ceil(v.remaining/1000)}s`:v?.phase==="won"?" • VAULT CLAIMED":"",base=baseObjectiveText(hostState,runState,explorePct)+suffix+expeditionText+(hostState?.r307Merchant?.phase==="following"?" • OPTIONAL: ESCORT MERCHANT TO SANCTUARY":""),trial=hostState?.floorTrial;if(!trial)return base;
    const status=trialProgress(hostState);return status.complete?`${base} • ${trial.label} COMPLETE`:`${base} • FLOOR TRIAL: ${trialText(hostState)}`
  };

  if(typeof activateSwitch==="function"){
    const baseActivateSwitch=activateSwitch;
    activateSwitch=function r115ActivateSwitch(sw,player,shot=false){
      if(sw?.r405Sluice!=null){
        const result=r405UseSluice(host,player,sw,shot);if(!result)return false;
        if(result.full){showToast("SLUICE CACHE","Free inventory space. The reward remains available.","cyan",4000);return false}
        if(result.empty){showToast("EMPTY CISTERN","Step on another valve to transfer water. Balance all three at 2.","cyan",3200);return false}
        S.sfx(result.claimed?"pickup":result.solved?"open":"switch");
        showToast(result.claimed?"SLUICE CACHE CLAIMED":result.solved?"CISTERNS BALANCED":"SLUICE — "+result.levels.join(" / "),result.claimed?result.name+" recovered.":result.solved?"The supply locker is unlocked.":"Each valve sends one unit to the next cistern. Target: 2 / 2 / 2.","gold",4400);updateQuests();return true;
      }
      if(sw?.r403Salvage){const result=r403ClaimSalvage(host,player,sw,shot);if(!result)return false;if(result.full){showToast("SALVAGE LOCKERS","Free inventory space. Both choices remain available.","cyan",4200);return false}S.sfx("pickup");showToast("SALVAGE RECOVERED",result.name+" collected. The other locker is sealed.","gold",5200);updateQuests();return true}
      if(sw?.r341Brake){if(!r341UseBrake(host,player,sw,shot))return false;S.sfx("door");showToast("CROSSBOWS DISARMED","The service brake has locked this gallery's firing mechanism. Other traps remain active.","green",6500);updateQuests();return true}
      if(sw?.r328Station){const result=r328ClaimStation(host,player,sw,shot);if(!result)return false;if(result.full){showToast("FIELD STATION",result.choice==="medical"?"Health is full. Medical supplies remain available.":result.choice==="armour"?"Armour is full. Repair supplies remain available.":"Ammo is full. Ammunition remains available.","cyan",3200);return false}S.sfx("pickup");showToast("FIELD STATION RESUPPLIED","+"+result.amount+(result.choice==="medical"?" HEALTH":result.choice==="armour"?" ARMOUR":" AMMO")+". Shared supplies exhausted.","green",5200);updateQuests();return true}
      if(sw?.r309Rune){
        const result=r309PressRune(host,sw,player,shot);if(!result)return false;
        try{S.sfx(result.solved?"open":"switch");showToast(result.solved?"RUNE CACHE UNSEALED":"RUNE CIRCUIT — "+result.lit+"/4",result.solved?"All four runes are lit. Collect the cache.":"Each rune flips itself and both adjacent runes. Light all four.","gold",4500);updateQuests?.()}catch(_){}
        return true;
      }
      if(sw?.r305VaultPad){
        if(!r305VaultStart(host,sw,player,shot,baseActivateSwitch))return false;
        try{showToast("SUPPLY VAULT OPEN",Math.ceil(host.r305Vault.remaining/1000)+" seconds. "+(host.chests.find(c=>c.id===host.r305Vault.cacheId)?.loot?.name||"Supplies")+". Follow the direction indicator."+(host.r305Vault.fastBonus?" Finish with half the time left for +3 Gold.":""),"gold",5500);updateQuests?.()}catch(_){}
        return true;
      }
      if(sw?.r300Expedition){
        const info=r300ReadExpedition(host,sw,player,shot,baseActivateSwitch);
        if(!info)return false;
        try{showToast(info.unlocked?"EXPEDITION CACHE FOUND":"LOST EXPEDITION — "+info.done+"/"+info.total,info.clue+(info.unlocked?" The supply cache is now open. Follow the route indicator.":""),"gold",8500);updateQuests?.()}catch(_){}
        return true;
      }
      const trial=host?.floorTrial;
      if(!sw?.r115Trial||!trial||sw.r115TrialKind!==trial.kind)return baseActivateSwitch(sw,player,shot);
      introduceTrial(trial);
      if(sw.shotOnly&&!shot){try{showToast(`${trial.label} — SHOOT IT`,"This trial mechanism only responds to weapon fire.","cyan",5000)}catch(_){}return false}
      if(trial.kind==="crt-sequence"){
        const expected=trial.sequence?.[trial.inputIndex]??0;
        if(sw.r115TrialIndex!==expected){
          trial.failures=(trial.failures||0)+1;trial.inputIndex=0;trial.progress=0;state.failures++;
          for(const row of host.switches||[])if(row.r115Trial&&row.r115TrialKind==="crt-sequence"){row.active=true;row.toggled=false}
          try{
            const existing=(host.enemies||[]).some(e=>e.alive&&String(e.id||"").startsWith("crt-sequence-fail-"));
            if(!existing&&typeof spawnPuzzleAmbush==="function")spawnPuzzleAmbush(sw.roomId,player,1,"crt-sequence-fail");
            S.sfx("alert");showToast("MIRROR SEQUENCE RESET",`Wrong seal. The required order is ${trial.orderText}. The sequence has reset to 0/${trial.target}; only one punishment guard can be active at a time.`,"red",9000)
          }catch(_){}
          return false
        }
      }
      const result=baseActivateSwitch(sw,player,shot);if(result===false)return result;
      if(trial.kind==="crt-sequence"){trial.inputIndex++;trial.progress=trial.inputIndex}
      else trial.progress=Math.min(trial.target,(trial.progress||0)+1);
      trial.lastPos={x:sw.x,y:sw.y};state.activations++;refreshTrial(host);try{updateQuests?.()}catch(_){};return result
    }
  }

  function lightBrazierAt(player){
    const trial=host?.floorTrial;if(!trial||trial.kind!=="crypt-braziers"||trial.complete)return false;
    const node=(trial.nodes||[]).find(n=>!n.lit&&n.x===player.x&&n.y===player.y);if(!node)return false;
    introduceTrial(trial);
    if(Number(player.torchMs||0)<=0){try{showToast("COLD CRYPT BRAZIER","This brazier will not light by itself. Activate a carried torch with Q, then step onto it while your flame is burning.","cyan",7000)}catch(_){}return false}
    node.lit=true;trial.lastPos={x:node.x,y:node.y};trial.progress=(trial.nodes||[]).filter(n=>n.lit).length;state.activations++;
    try{S.sfx("torch");showToast("CRYPT BRAZIER LIT",`${trial.progress}/${trial.target} braziers are burning.`,"gold",4200)}catch(_){}
    refreshTrial(host);try{
      reveal(player);
      const room=world.rooms?.[node.roomId],known=explored.get(player.id);
      if(room&&known)for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(world.map?.[y]?.[x]===0&&roomAt(world,x,y)===node.roomId)known.add(cellKey(x,y));
      updateQuests?.()
    }catch(_){};return true
  }
  if(typeof movementTriggers==="function"){
    const baseMovementTriggers=movementTriggers;
    movementTriggers=function r115MovementTriggers(player,...args){const result=baseMovementTriggers(player,...args);if(r307Recruit(host,player)){try{showToast("STRANDED MERCHANT","Escort me to a lit sanctuary. Follow the route marker and stay nearby. I will pay you 5 Gold.","gold",6500);updateQuests?.()}catch(_){}}const trial=host?.floorTrial;if(trial){introduceTrial(trial);noticeForRoom(player);lightBrazierAt(player);refreshTrial(host)}return result}
  }
  if(typeof updateTimed==="function"){
    const baseUpdateTimed=updateTimed;updateTimed=function r115UpdateTimed(...args){const result=baseUpdateTimed(...args);refreshTrial(host);const merchantResult=r307EscortTick(world,host,run,localPlayers(),args[0],{inSanctuary:SYS.inSanctuary,roomAt:W.roomAt,pathStep:SYS.pathStep,walkable:W.playerWalkable,goldBalance:PGR.merchantGoldBalance,motion:(m,a,b)=>{window.CCGRecordScoutMotion?.(m,a.x,a.y,b.x,b.y,performance.now())}});if(merchantResult==="rescued"){try{showToast("MERCHANT RESCUED","Safe at last. +5 Gold.","gold",6500);updateQuests?.()}catch(_){}}const state=r305VaultTick(host,args[0],run);if(state){try{showToast(state==="won"?"VAULT CLAIMED":"VAULT SEALED",state==="won"?"You reached the supplies in time."+(host.r305Vault.bonusAwarded?" Speed bonus: +"+host.r305Vault.bonusAwarded+" Gold.":""):"Time expired. Your main floor objective is unaffected.",state==="won"?"green":"cyan",5000);updateQuests?.()}catch(_){}}return result}
  }

  if(typeof drawShrinesSwitches==="function"){
    const baseDrawShrinesSwitches=drawShrinesSwitches;
    drawShrinesSwitches=function r115DrawShrinesSwitches(...args){
      const result=baseDrawShrinesSwitches(...args),trial=host?.floorTrial;
      for(const sw of host.switches||[])if(sw.r300Expedition&&visibleTo(focus,sw.x,sw.y)&&md(sw,focus)<=3){
        const p=ws(sw.x,sw.y);label(sw.toggled?"EXPEDITION NOTE — READ":"EXPEDITION NOTE — STEP ON",{x:p.x,y:p.y-9},sw.toggled?P.green:P.gold);
      }
      const sluice=host.r405Sluice;
      if(sluice)for(const sw of host.switches||[])if(sw.r405Sluice!=null&&visibleTo(focus,sw.x,sw.y)&&tileInRenderView(sw.x,sw.y,2)){
        const i=sw.r405Sluice,q=ws(sw.x,sw.y),t=C.tile,ready=sluice.phase==="ready";
        ctx.save();try{
          ctx.shadowBlur=0;ctx.fillStyle="#23212a";ctx.fillRect(q.x+t*.12,q.y+t*.14,t*.76,t*.74);
          ctx.strokeStyle="#927c56";ctx.lineWidth=2;ctx.strokeRect(q.x+t*.12,q.y+t*.14,t*.76,t*.74);
          if(i<3){
            ctx.fillStyle="#152c37";ctx.fillRect(q.x+t*.22,q.y+t*.23,t*.56,t*.55);
            const level=Math.max(0,Math.min(6,sluice.levels[i])),height=t*.55*level/6;
            ctx.fillStyle=level===2?"#7bd2ad":"#4ca5cf";ctx.fillRect(q.x+t*.22,q.y+t*.78-height,t*.56,height);
            ctx.fillStyle="#f5dba0";ctx.fillRect(q.x+t*.19,q.y+t*.78-t*.55/3,t*.62,2);
            ctx.font="bold "+Math.round(t*.28)+"px monospace";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#fff";ctx.fillText(String(level),q.x+t*.50,q.y+t*.44);
          }else{
            ctx.fillStyle=sluice.phase==="solved"?"#b99b5b":"#544756";ctx.fillRect(q.x+t*.24,q.y+t*.28,t*.52,t*.45);ctx.fillStyle="#e5c88c";ctx.fillRect(q.x+t*.44,q.y+t*.45,t*.12,t*.15);
          }
        }finally{ctx.restore()}
        if(md(sw,focus)<=2)label(i<3?(ready?"VALVE "+(i+1)+" → "+((i+1)%3+1)+" · "+sluice.levels[i]+"/2":"CISTERN BALANCED"):sluice.phase==="solved"?"CLAIM SLUICE SUPPLIES":sluice.phase==="claimed"?"CACHE CLAIMED":"BALANCE 2 / 2 / 2",{x:q.x,y:q.y-8},ready?P.gold:P.green);
      }
      const salvage=host.r403Salvage;
      if(salvage)for(const sw of host.switches||[])if(sw.r403Salvage&&visibleTo(focus,sw.x,sw.y)&&tileInRenderView(sw.x,sw.y,2)){
        const q=ws(sw.x,sw.y),t=C.tile,ready=salvage.phase==="ready",chosen=sw.toggled,def=PGR.portableSupply(sw.r403Salvage);
        ctx.save();try{ctx.shadowBlur=0;ctx.fillStyle="#211b2a";ctx.fillRect(q.x+t*.15,q.y+t*.20,t*.70,t*.65);ctx.fillStyle=ready?"#806d49":"#45414b";ctx.fillRect(q.x+t*.20,q.y+t*.24,t*.60,t*.50);ctx.strokeStyle=ready?"#e6bf78":"#746b79";ctx.lineWidth=2;ctx.strokeRect(q.x+t*.20,q.y+t*.24,t*.60,t*.50);ctx.fillStyle=ready?"#ffd28a":chosen?"#8fcba7":"#594b57";ctx.fillRect(q.x+t*.43,q.y+t*.43,t*.14,t*.16)}finally{ctx.restore()}
        if(md(sw,focus)<=2)label(ready?(def?.name||"SUPPLY").toUpperCase()+" — CHOOSE ONE":chosen?"SALVAGE CLAIMED":"LOCKER SEALED",{x:q.x,y:q.y-8},ready?P.gold:P.cyan);
      }
      const circuit=host.r309Runes;
      if(circuit)for(const sw of host.switches||[])if(sw.r309Rune&&visibleTo(focus,sw.x,sw.y)&&tileInRenderView(sw.x,sw.y,2)){
        const p=ws(sw.x,sw.y),t=C.tile,lit=Boolean(circuit.bits&(1<<sw.r309RuneIndex));
        ctx.save();try{ctx.shadowBlur=0;ctx.fillStyle=lit?"#295e56":"#292a32";ctx.strokeStyle=lit?"#9be1b8":"#76758a";ctx.lineWidth=2;ctx.fillRect(p.x+t*.14,p.y+t*.14,t*.72,t*.72);ctx.strokeRect(p.x+t*.14,p.y+t*.14,t*.72,t*.72);ctx.font=`bold ${Math.round(t*.43)}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=lit?"#bff7d4":"#a3a0ad";ctx.fillText(["I","II","III","IV"][sw.r309RuneIndex],p.x+t*.5,p.y+t*.5)}finally{ctx.restore()}
        if(md(sw,focus)<=2)label(lit?"RUNE — LIT":"RUNE — DARK",{x:p.x,y:p.y-8},lit?P.green:P.gold);
      }
      const merchant=host.r307Merchant;
      if(merchant&&merchant.phase!=="rescued"&&visibleTo(focus,merchant.x,merchant.y)&&tileInRenderView(merchant.x,merchant.y,2)){
        const p=ws(merchant.x,merchant.y);if(!drawR286NpcArtist(merchant,p,P.gold,"merchant",merchant.phase==="following"))drawMerchantNpc(merchant,p,P.gold);label(merchant.phase==="following"?"MERCHANT FOLLOWING":"STRANDED MERCHANT — APPROACH",p,P.gold);
      }
      const v=host.r305Vault;
      for(const sw of host.switches||[])if(sw.r305VaultPad&&sw.active&&visibleTo(focus,sw.x,sw.y)&&md(sw,focus)<=3)label("OPTIONAL SUPPLY VAULT — ACTIVATE",{...ws(sw.x,sw.y)},P.gold);
      if(v?.phase==="running"&&focus){
        const p=ws(focus.x,focus.y),direction=r305VaultGuidance(host,focus,world,performance.now());
        label("VAULT "+Math.ceil(v.remaining/1000)+"s — "+direction+(v.fastBonus&&v.remaining>=v.limit/2?" • +3G BONUS":""),{x:p.x,y:p.y+C.tile+18},P.gold);
      }
      const expedition=r308ExpeditionStatus(host);
      if(expedition?.unlocked&&!expedition.claimed&&focus&&v?.phase!=="running"){
        const p=ws(focus.x,focus.y),direction=r308RouteHint(world,host,focus,expedition.cache,performance.now());
        label("EXPEDITION CACHE — "+direction,{x:p.x,y:p.y+C.tile+18},P.gold);
      }
      if(merchant?.phase==="following"&&focus&&v?.phase!=="running"&&!(expedition?.unlocked&&!expedition.claimed)){
        const hint=r342EscortGuidance(world,host,focus,performance.now());if(hint){const p=ws(focus.x,focus.y);label(hint,{x:p.x,y:p.y+C.tile+18},P.gold)}
      }
      if(!trial)return result;
      for(const sw of host.switches||[])if(sw.r115Trial&&visibleTo(focus,sw.x,sw.y)&&md(sw,focus)<=3){
        const s=ws(sw.x,sw.y),text=trial.kind==="crt-sequence"?`MIRROR SEAL ${sw.r115TrialIndex+1} — ${sw.toggled?"SEALED":"SHOOT"}`:trial.kind==="coolant-valves"?`FORGE VALVE ${sw.r115TrialIndex+1} — ${sw.toggled?"OPEN":"SHOOT"}`:`ARCHIVE SEAL ${sw.r115TrialIndex+1} — ${sw.toggled?"ACTIVE":"WALK ON"}`;
        label(text,{x:s.x,y:s.y-9},sw.toggled?P.green:P.cyan)
      }
      return result
    }
  }
  function r297BrazierRoomState(trial,id){
    if(trial?.kind!=="crypt-braziers")return null;
    const nodes=(trial.nodes||[]).filter(n=>n.roomId===id);
    return nodes.length?{nodes,lit:nodes.some(n=>n.lit)}:null;
  }
  // Floor 7 dark-room mask is local to the generated room, not a
  // full-screen filter. Leave player torch and nearby navigation legible.
  function r297DrawCryptLighting(trial){
    if(trial?.kind!=="crypt-braziers")return;
    const ids=new Set((trial.nodes||[]).map(n=>n.roomId)),t=C.tile;
    for(const id of ids){
      const room=world.rooms?.[id],status=r297BrazierRoomState(trial,id);if(!room||!status)continue;
      const cells=[];
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
        if(world.map?.[y]?.[x]!==0||roomAt(world,x,y)!==id||!tileInRenderView(x,y,1)||!visibleTo(focus,x,y))continue;
        cells.push({x,y,s:ws(x,y)});
      }
      if(!cells.length)continue;
      ctx.save();try{
        ctx.shadowBlur=0;ctx.globalCompositeOperation="source-over";
        if(!status.lit){
          for(const c of cells){
            const d=Math.hypot(c.x-focus.x,c.y-focus.y),torch=Number(focus.torchMs||0)>0;
            const alpha=torch?Math.max(.12,.70-Math.max(0,1-d/Math.max(1,C.player.torchRadius))*.60):d<=1?.40:.72;
            ctx.fillStyle="rgba(5,4,10,"+alpha+")";ctx.fillRect(c.s.x,c.s.y,t,t);
          }
        }else{
          ctx.beginPath();for(const c of cells)ctx.rect(c.s.x,c.s.y,t,t);ctx.clip();
          ctx.globalCompositeOperation="lighter";
          const now=performance.now(),animate=dungeonRenderQuality()==="rich"&&!dungeonReducedMotion();
          for(const n of status.nodes.filter(n=>n.lit)){
            const q=ws(n.x,n.y),pulse=r291FlamePulse(now,n.index||0,animate,"hearth");
            lightPool(q.x+t*.5,q.y+t*.44,t*Math.max(5,Math.hypot(room.w,room.h)),"255,162,74",.19*pulse,8);
          }
        }
      }finally{ctx.restore()}
    }
  }
  function r297DrawCryptBrazier(node){
    const t=C.tile,s=ws(node.x,node.y),cx=s.x+t*.5,lit=node.lit,animate=lit&&dungeonRenderQuality()==="rich"&&!dungeonReducedMotion();
    const phase=animate?Math.sin(performance.now()/145+(node.index||0))*.045:0;
    ctx.save();try{
      ctx.shadowBlur=0;
      // Monumental iron fire bowl on a carved stone pedestal; not a wall lantern.
      ctx.fillStyle="#29232a";ctx.fillRect(cx-t*.32,s.y+t*.76,t*.64,t*.15);
      ctx.fillStyle="#766c65";ctx.fillRect(cx-t*.19,s.y+t*.48,t*.38,t*.30);
      ctx.fillStyle="#aaa099";ctx.fillRect(cx-t*.15,s.y+t*.50,t*.08,t*.25);
      ctx.fillStyle="#473e42";ctx.beginPath();ctx.moveTo(cx-t*.36,s.y+t*.31);ctx.lineTo(cx+t*.36,s.y+t*.31);ctx.lineTo(cx+t*.23,s.y+t*.51);ctx.lineTo(cx-t*.23,s.y+t*.51);ctx.closePath();ctx.fill();
      ctx.fillStyle="#a79b85";ctx.fillRect(cx-t*.36,s.y+t*.29,t*.72,t*.055);
      ctx.fillStyle="#18151a";ctx.fillRect(cx-t*.28,s.y+t*.345,t*.56,t*.075);
      if(lit){
        ctx.fillStyle="#d16a32";ctx.beginPath();ctx.moveTo(cx-t*.22,s.y+t*.34);ctx.quadraticCurveTo(cx-t*.27,s.y+t*.13,cx+t*phase,s.y+t*.015);ctx.quadraticCurveTo(cx+t*.26,s.y+t*.15,cx+t*.22,s.y+t*.34);ctx.closePath();ctx.fill();
        ctx.fillStyle="#ffd283";ctx.beginPath();ctx.moveTo(cx-t*.09,s.y+t*.34);ctx.quadraticCurveTo(cx-t*.10,s.y+t*.18,cx+t*phase,s.y+t*.12);ctx.quadraticCurveTo(cx+t*.12,s.y+t*.23,cx+t*.09,s.y+t*.34);ctx.closePath();ctx.fill();
      }else{
        ctx.fillStyle="#655d61";for(const dx of [-.16,0,.16])ctx.fillRect(cx+t*dx-t*.035,s.y+t*.35,t*.07,t*.045);
        ctx.strokeStyle="#c4b894";ctx.lineWidth=Math.max(1,t*.035);ctx.beginPath();ctx.moveTo(cx,s.y+t*.56);ctx.lineTo(cx+t*.075,s.y+t*.65);ctx.lineTo(cx,s.y+t*.74);ctx.lineTo(cx-t*.075,s.y+t*.65);ctx.closePath();ctx.stroke();
      }
    }finally{ctx.restore()}
    if(!lit||md(node,focus)<=2)label(lit?"CRYPT BRAZIER — LIT":"UNLIT CRYPT BRAZIER — ACTIVE TORCH REQUIRED",{x:s.x,y:s.y-7},lit?P.gold:P.cyan);
  }
  if(typeof permanentLightVisibleTo==="function"){
    const basePermanentLightVisibleTo=permanentLightVisibleTo;
    permanentLightVisibleTo=function r297PermanentLightVisibleTo(p,x,y,blockers=null){
      const trial=host?.floorTrial;
      if(trial?.kind==="crypt-braziers"){
        const id=roomAt(world,x,y),status=r297BrazierRoomState(trial,id);
        if(status)return status.lit&&roomAt(world,p.x,p.y)===id;
      }
      return basePermanentLightVisibleTo(p,x,y,blockers);
    }
  }
  if(typeof drawDynamicLighting==="function"){
    const baseDrawDynamicLighting=drawDynamicLighting;
    drawDynamicLighting=function r297DrawDynamicLighting(...args){
      const result=baseDrawDynamicLighting(...args),trial=host?.floorTrial;
      if(trial?.kind==="crypt-braziers"){
        r297DrawCryptLighting(trial);
        for(const node of trial.nodes||[])if(tileInRenderView(node.x,node.y,1)&&visibleTo(focus,node.x,node.y))r297DrawCryptBrazier(node);
      }
      return result;
    }
  }

  state.installed=true;
  window.CCGLostSizzlerV142R115FloorTrials=Object.freeze({version:"V10.42-r115",state,PLAN,installTrial,trialProgress,trialText,refreshTrial,compassHint:r316CompassHint,pushStone:r321PushStone,resetStone:r321ResetStone,claimStation:r328ClaimStation,useBrake:r341UseBrake,claimSalvage:r403ClaimSalvage,useSluice:r405UseSluice,escortGuidance:r342EscortGuidance});
})();