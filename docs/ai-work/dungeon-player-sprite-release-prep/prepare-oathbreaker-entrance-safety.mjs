import assert from 'node:assert/strict';
export function patchOathbreakerEntranceSafety(source){
 const start=source.indexOf('  function installHighScoreHunt(hostState,runState){'),end=source.indexOf('  function seededOrder(',start);
 assert(start>=0&&end>start&&source.slice(start,end).includes('trial.enemyIds=pool.map(e=>e.id)'));
 const next=`  function installHighScoreHunt(worldState,hostState,runState){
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
`;
 source=source.slice(0,start)+next+source.slice(end);
 const old='case 13:trial=installHighScoreHunt(hostState,runState);break;';
 assert.equal(source.split(old).length,2);return source.replace(old,'case 13:trial=installHighScoreHunt(worldState,hostState,runState);break;');
}

export function patchOathbreakerNamedPriority(source){
 const a='    const occupied=new Set(),duplicates=[];\n    for(const enemy of hostState.enemies){';
 const b='    const occupied=new Set(),duplicates=[];\n    // Keep the one-named-per-room cap, but never downgrade a required\n    // Oathbreaker in preference to a disposable roaming named enemy.\n    const ordered=[...hostState.enemies].sort((a,b)=>Number(Boolean(b?.r115TrialTarget))-Number(Boolean(a?.r115TrialTarget)));\n    for(const enemy of ordered){';
 assert.equal(source.split(a).length,2);return source.replace(a,b);
}
