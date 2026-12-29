window.CCGAI=(()=>{
  "use strict";
  const C=window.CCG_CONFIG,W=window.CCGWorld,DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
  let activePlayers=[],enemyOccupancy=null,crowdStepSerial=0,lastSimulationDiagnostics={total:0,active:0,sleeping:0,throttled:0,crowdStride:1,crowded:false,activeRooms:[]};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),man=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  const kind=e=>e.follower?.kind||e.kind;
  const memory=e=>C.enemy.alertMemory[kind(e)]||C.enemy.alertMemory.scout;

  // A lit torch can cast over 1,600 exploration rays per update. Index only
  // this batch, so a door opening or a broken crate is visible on the next call.
  function explorationBlockers(host){
    const rows=[];
    for(const d of host?.doors||[]){
      if(!Number.isInteger(d?.x)||!Number.isInteger(d.y))continue;
      const row=rows[d.y]??=[];
      // Match doorAt, which uses the first door at each coordinate.
      if(row[d.x]===undefined)row[d.x]=!d.open||Boolean(d.locked);
    }
    for(const q of host?.blockingDecor||[]){
      if(Number.isInteger(q?.x)&&Number.isInteger(q.y))(rows[q.y]??=[])[q.x]=true;
    }
    return rows
  }
  function lineOfSight(map,a,b,maxRange=C.enemy.lineOfSightRange,host=null,blockers=null){
    if(!a||!b||dist(a,b)>maxRange)return false;
    let x0=Math.round(a.x),y0=Math.round(a.y),x1=Math.round(b.x),y1=Math.round(b.y);
    let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,err=dx+dy;
    while(true){
      if(!(x0===Math.round(a.x)&&y0===Math.round(a.y))&&!(x0===x1&&y0===y1)){
        if(map[y0]?.[x0]!==0)return false;
        if(blockers){
          if(blockers[y0]?.[x0])return false;
        }else{
          const door=W.doorAt(host,x0,y0);
          if((door&&(!door.open||door.locked))||host?.blockingDecor?.some(q=>q.x===x0&&q.y===y0))return false;
        }
      }
      if(x0===x1&&y0===y1)break;
      const e2=2*err;if(e2>=dy){err+=dy;x0+=sx}if(e2<=dx){err+=dx;y0+=sy}
    }
    return true;
  }

  function targetReason(e,p,map,host){
    if(W.sameRoom(host?.worldRef||host?.__world||window.__CCG_WORLD||{},e,p))return "room";
    const range=p.torchMs>0?C.enemy.torchSightRange:C.enemy.lineOfSightRange;
    return lineOfSight(map,e,p,range,host)?"sight":null;
  }

  function smokeConceals(e,p){
    if(!(Number(p?.r315SmokeMs)>0)||dist(e,p)<=2)return false;
    // Never suppress scripted hunters, ward fights, boss/guardian or sigil
    // encounters. Existing wind-ups/projectiles are not cancelled.
    return !(e.deathStalker||e.timedHunter||e.hunting||e.bridgeThief||e.follower||e.guardian||e.keyGuardian||e.exitWarden||e.sigilDefender||e.champion||e.championName||e.ccgBoss||e.arenaId||e.puzzleSpawn||/warden|boss|loadula|stalker/i.test(String(e.kind||"")));
  }
  function visibleTarget(e,map,players,host,world){
    let best=null,bestD=Infinity,bestReason=null;
    for(const p of players.filter(p=>p&&p.health>0)){
      if(smokeConceals(e,p))continue;
      const enemyRoom=W.roomAt(world,e.x,e.y),playerRoom=W.roomAt(world,p.x,p.y);
      if(enemyRoom>=0&&playerRoom<0&&!roomEntered(host,enemyRoom))continue;
      const same=W.sameRoom(world,e,p),range=p.torchMs>0?C.enemy.torchSightRange:C.enemy.lineOfSightRange;
      const seen=same||lineOfSight(map,e,p,range,host);
      if(!seen)continue;
      const d=dist(e,p);if(d<bestD){best=p;bestD=d;bestReason=same?"room":"sight"}
    }
    return best?[best,bestD,bestReason]:[null,Infinity,null];
  }

  const cellKey=(x,y)=>`${x},${y}`;
  function buildEnemyOccupancy(host){
    const cells=new Map();for(const e of host?.enemies||[])if(e?.alive){const key=cellKey(e.x,e.y),bucket=cells.get(key)||new Set();bucket.add(e);cells.set(key,bucket)}return cells;
  }
  function moveEnemyOccupancy(e,fromX,fromY){
    if(!enemyOccupancy||!e)return;const fromKey=cellKey(fromX,fromY),oldBucket=enemyOccupancy.get(fromKey);if(oldBucket){oldBucket.delete(e);if(!oldBucket.size)enemyOccupancy.delete(fromKey)}
    if(!e.alive)return;const toKey=cellKey(e.x,e.y),newBucket=enemyOccupancy.get(toKey)||new Set();newBucket.add(e);enemyOccupancy.set(toKey,newBucket);
  }
  function occupied(host,x,y,except){
    if(enemyOccupancy){const bucket=enemyOccupancy.get(cellKey(x,y));if(!bucket||!bucket.size)return false;if(!except)return true;return bucket.size>1||!bucket.has(except)}
    return host.enemies.some(o=>o!==except&&o.alive&&o.x===x&&o.y===y)
  }
  function simulationRoomsForPlayers(world,players){
    const rooms=new Set();for(const p of players||[]){const roomId=W.roomAt(world,p.x,p.y);if(roomId<0)continue;rooms.add(roomId);for(const neighbor of world.graph?.[roomId]||[]){const raw=typeof neighbor==="object"?(neighbor?.to??neighbor?.id??neighbor?.roomId):neighbor,id=Number(raw);if(Number.isInteger(id)&&id>=0)rooms.add(id)}}return rooms;
  }
  function simulationEligible(e,world,players,activeRooms){
    if(!e?.alive)return false;
    // The floor's roaming Death Stalker is intentionally global. Ordinary enemies
    // sleep outside the player's room neighbourhood and wake before they can interact.
    if(e.deathStalker||e.timedHunter||e.hunting||e.bridgeThief)return true;
    if(e.r484WindupMs>0||e.r484TrailMs>0||e.r483WindupMs>0||e.r482WakeMs>0||e.r482WindupMs>0||e.r481WindupMs>0||e.r481CloudMs>0||e.r480WindupMs>0||e.r335RallyMs>0||e.r337AimMs>0||e.r343HealMs>0||e.r402ChargeDir&&e.chargeTelegraphMs>0)return true;
    // A spotted Goblin's escape countdown remains live after the player leaves.
    if(e.treasureGoblin&&e.treasureGoblinSpotted||e.r306SweepMs>0||e.r303CastMs>0||e.r320FuseMs>0||e.r327BlinkMs>0||e.r334AlarmMs>0)return true;
    const roomId=W.roomAt(world,e.x,e.y);if(roomId>=0&&activeRooms.has(roomId))return true;
    let nearest=Infinity;for(const p of players||[])nearest=Math.min(nearest,dist(e,p));
    const wakeRange=Math.max(8,Number(C.enemy?.lineOfSightRange||14)+2);if(nearest<=wakeRange)return true;
    if((e.aiState==="chase"||e.aiState==="search")&&nearest<=Math.max(24,Number(C.enemy?.torchSightRange||20)+4))return true;
    return false;
  }
  function crowdPriority(e){
    if(!e?.alive)return true;
    if(e.r484WindupMs>0||e.r484TrailMs>0||e.r483WindupMs>0||e.r482WakeMs>0||e.r482WindupMs>0||e.r481WindupMs>0||e.r481CloudMs>0||e.r480WindupMs>0||e.r335RallyMs>0||e.r337AimMs>0||e.r343HealMs>0||e.r402ChargeDir&&e.chargeTelegraphMs>0)return true;
    if(e.treasureGoblin&&e.treasureGoblinSpotted||e.r303CastMs>0||e.r306SweepMs>0||e.r320FuseMs>0||e.r327BlinkMs>0||e.r334AlarmMs>0)return true;
    if(e.deathStalker||e.timedHunter||e.hunting||e.bridgeThief||e.follower||e.guardian||e.keyGuardian||e.exitWarden||e.sigilDefender||e.champion||e.championName||e.ccgBoss||e.arenaId)return true;
    let nearest=Infinity;for(const p of activePlayers)nearest=Math.min(nearest,dist(e,p));
    if(nearest<=7)return true;
    return e.aiState==="chase"&&nearest<=11;
  }
  function crowdHash(e){
    let h=2166136261;for(const ch of String(e?.id||e?.kind||"enemy")){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0;
  }
  function crowdPlan(eligible){
    const count=eligible.length,lowFps=Boolean(window.CCGLostSizzlerV141R37GlobalPerformance?.state?.lowFps||window.CCGLostSizzlerV142R70RenderPerformance?.state?.quality==="severe");
    const stride=count>=28||lowFps&&count>=18?3:count>=16?2:1;
    if(stride===1)return{stride,selected:eligible,throttled:0};
    const phase=crowdStepSerial++%stride,selected=eligible.filter(e=>crowdPriority(e)||((crowdHash(e)+phase)%stride===0));
    return{stride,selected,throttled:Math.max(0,count-selected.length)};
  }
  function occupiedByPlayer(x,y){return activePlayers.some(player=>player&&Number(player.health||0)>0&&player.x===x&&player.y===y)}
  function roomEntered(host,roomId){return roomId<0||(host?.enteredRoomIds||[]).includes(roomId)}
  function roomDoors(host,roomId){return (host?.doors||[]).filter(door=>door.roomId===roomId)}
  function clearOfUnenteredDoor(host,roomId,x,y){return roomEntered(host,roomId)||roomDoors(host,roomId).every(door=>man({x,y},door)>3)}
  function stalkerDoor(e,host,x,y){const door=W.doorAt(host,x,y);return (e?.deathStalker||e?.bridgeThief)&&door?.type==="room"&&!door.locked?door:null}
  function passable(e,host,map,x,y,world,allowPlayerGoal=false){
    // Ordinary floor collision does not know about the Trickster Bridge's
    // permanent pit or its temporarily broken span. A stolen-stash thief
    // must never escape onto tiles its pursuer cannot physically traverse.
    if(e?.bridgeThief&&host?.weightBridge){
      const b=host.weightBridge;
      if((b.pitTiles||[]).some(q=>q.x===x&&q.y===y)||
        (b.collapsed&&!b.rebuilt&&(b.bridgeTiles||[]).some(q=>q.x===x&&q.y===y)))return false;
    }
    if((!W.walkable(map,x,y,host)&&!stalkerDoor(e,host,x,y))||occupied(host,x,y,e)||(!allowPlayerGoal&&occupiedByPlayer(x,y)))return false;
    /* Sanctuary is an unconditional safe-zone boundary. This deliberately
     * includes roaming Stalkers: no monster may enter or spawn inside it. */
    if(window.CCGSystems?.inSanctuary(world,x,y)&&!window.CCGSystems.inSanctuary(world,e.x,e.y))return false;
    const sourceRoom=W.roomAt(world,e.x,e.y),targetRoom=W.roomAt(world,x,y);
    // The unique Death Stalker cannot join a living authored boss fight.
    // Check the room boundary before scanning the enemy roster: pathfinding
    // calls this for thousands of candidate tiles in crowded boss floors.
    const bossFight=host?.r114BossFight,bossRoomId=Number(bossFight?.roomId);
    if(e?.deathStalker&&bossFight&&!bossFight.cleared&&bossFight.roomId!=null&&Number.isInteger(bossRoomId)&&bossRoomId>=0&&
      sourceRoom!==bossRoomId&&targetRoom===bossRoomId&&
      (host.enemies||[]).some(actor=>actor?.id===bossFight.bossId&&actor.alive===true))return false;
    if(!e.bridgeThief&&sourceRoom>=0&&!roomEntered(host,sourceRoom)&&(targetRoom!==sourceRoom||!clearOfUnenteredDoor(host,sourceRoom,x,y)))return false;
    return true;
  }
  function stageUnenteredEnemies(host,world){
    if(!host?.enemies||!world?.rooms)return;
    for(const e of host.enemies){
      if(!e?.alive||e.bridgeThief)continue;const roomId=W.roomAt(world,e.x,e.y);if(roomId<0||roomEntered(host,roomId)||clearOfUnenteredDoor(host,roomId,e.x,e.y))continue;
      const room=world.rooms[roomId],doors=roomDoors(host,roomId),cells=[];
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(W.walkable(world.map,x,y,host)&&!occupied(host,x,y,e)&&clearOfUnenteredDoor(host,roomId,x,y))cells.push({x,y,score:doors.length?Math.min(...doors.map(d=>man({x,y},d))):99});
      cells.sort((a,b)=>b.score-a.score);if(cells[0]){e.x=cells[0].x;e.y=cells[0].y;e.facing={x:0,y:1}}
    }
  }
  function randomStep(e,host,map,world){
    const a=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,dx,dy})).filter(p=>passable(e,host,map,p.x,p.y,world));
    if(!a.length||Math.random()<.24)return false;
    a.sort((a,b)=>((a.dx===e.facing?.x&&a.dy===e.facing?.y)?-1:0)-((b.dx===e.facing?.x&&b.dy===e.facing?.y)?-1:0)+(Math.random()-.5)*1.2);
    const p=a[0];e.x=p.x;e.y=p.y;e.facing={x:p.dx,y:p.dy};return true;
  }

  function nextStep(e,host,map,target,world=window.__CCG_WORLD){
    if(!target)return null;const startKey=`${e.x},${e.y}`,goal=`${target.x},${target.y}`;if(startKey===goal)return null;
    // R70 severe-performance recovery: most enemies in an open room/corridor do
    // not need a full A* search. Prefer a legal one-tile step that reduces
    // Manhattan distance and reserve A* for actual obstacles/detours.
    const startDistance=man(e,target),direct=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,score:Math.abs(e.x+dx-target.x)+Math.abs(e.y+dy-target.y)})).filter(q=>q.score<startDistance&&passable(e,host,map,q.x,q.y,world,q.x===target.x&&q.y===target.y&&occupiedByPlayer(q.x,q.y))).sort((a,b)=>a.score-b.score);
    if(direct[0])return{x:direct[0].x,y:direct[0].y};
    const heap=[];
    const push=n=>{heap.push(n);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p].f<=n.f)break;heap[i]=heap[p];i=p}heap[i]=n};
    const pop=()=>{if(!heap.length)return null;const root=heap[0],last=heap.pop();if(heap.length){let i=0;while(true){let l=i*2+1,r=l+1;if(l>=heap.length)break;let c=r<heap.length&&heap[r].f<heap[l].f?r:l;if(heap[c].f>=last.f)break;heap[i]=heap[c];i=c}heap[i]=last}return root};
    const best=new Map([[startKey,0]]),came=new Map();push({x:e.x,y:e.y,g:0,f:man(e,target)});let guard=0;
    while(heap.length&&guard++<7000){
      const cur=pop(),ck=`${cur.x},${cur.y}`;if(cur.g!==best.get(ck))continue;
      if(ck===goal){let c=goal,pkey=came.get(c);while(pkey&&pkey!==startKey){c=pkey;pkey=came.get(c)}const [x,y]=c.split(',').map(Number);return{x,y}}
      for(const [dx,dy] of DIRS){
        const x=cur.x+dx,y=cur.y+dy,nk=`${x},${y}`;
        if(!passable(e,host,map,x,y,world,nk===goal&&occupiedByPlayer(x,y)))continue;
        const ng=cur.g+1;if(ng>=(best.get(nk)??Infinity))continue;best.set(nk,ng);came.set(nk,ck);push({x,y,g:ng,f:ng+Math.abs(x-target.x)+Math.abs(y-target.y)})
      }
    }
    return null;
  }
  function moveToward(e,host,map,target,world=window.__CCG_WORLD,axis=null){
    const p=nextStep(e,host,map,target,world);if(!p||(axis==="x"&&p.y!==e.y)||(axis==="y"&&p.x!==e.x))return false;e.facing={x:Math.sign(p.x-e.x),y:Math.sign(p.y-e.y)};
    if(p.x===target.x&&p.y===target.y&&occupiedByPlayer(p.x,p.y))return false;
    const door=stalkerDoor(e,host,p.x,p.y);
    if(door&&!door.open){const leaves=door.groupId?(host.doors||[]).filter(d=>d.groupId===door.groupId):[door];for(const leaf of leaves){leaf.open=true;leaf.opening=false;leaf.openingStart=0;leaf.openAt=0;leaf.openSoundDone=true}host.revision=(host.revision||0)+1;return true}
    e.x=p.x;e.y=p.y;return true
  }
  function moveBurst(e,host,map,target,world,steps=1){
    const cardinal=Boolean(W.mobileCardinalOnly?.());let moved=false,axis=null;
    for(let i=0;i<steps;i++){
      const x=e.x,y=e.y;if(!moveToward(e,host,map,target,world,axis))break;
      moved=true;if(cardinal&&!axis)axis=e.x!==x?"x":e.y!==y?"y":null;
      if(e.x===target.x&&e.y===target.y)break;
    }
    return moved;
  }
  function coverPoint(e,p,host,map,world){
    const options=[];for(const d of host?.blockingDecor||[]){if(man(e,d)>8||man(p,d)<2)continue;for(const [dx,dy] of DIRS){const q={x:d.x+dx,y:d.y+dy};if(!passable(e,host,map,q.x,q.y,world)||man(p,q)<3||man(e,q)>9)continue;if(lineOfSight(map,p,q,C.enemy.torchSightRange,host))continue;options.push({...q,score:man(e,q)+Math.abs(6-man(p,q))*.35})}}
    options.sort((a,b)=>a.score-b.score);return options[0]||null
  }
  function tacticalSkill(e){
    const k=kind(e);let skill=.16;
    if(k==="spider")skill=.12;else if(k==="skeleton")skill=.18;else if(k==="knight")skill=.58;
    if(k==="hunter")skill=.28;else if(k==="ambusher")skill=.46;else if(["ranger","root","cook","firebreather"].includes(k))skill=.42;else if(k==="charger")skill=.24;else if(k==="ghost")skill=.34;
    if(e.champion)skill=Math.max(skill,.64);if(e.guardian||e.exitWarden)skill=Math.max(skill,.74);if(e.follower)skill=Math.max(skill,.82);if(e.ccgBoss)skill=.92;if(e.deathStalker)skill=.88;
    const durability=Math.max(0,Number(e.maxHp||e.hp||0)-4)+Math.max(0,Number(e.maxArmor||e.armor||0));
    return Math.max(.12,Math.min(.95,skill+Math.min(.1,durability*.008)))
  }
  function flankPoint(e,p,host,map,world){
    const vx=Math.sign(p.x-e.x),vy=Math.sign(p.y-e.y),sideA={x:p.x-vy*3-vx*2,y:p.y+vx*3-vy*2},sideB={x:p.x+vy*3-vx*2,y:p.y-vx*3-vy*2};
    const options=[sideA,sideB,...DIRS.map(([dx,dy])=>({x:p.x+dx*3,y:p.y+dy*3}))].filter(q=>passable(e,host,map,q.x,q.y,world));
    options.sort((a,b)=>man(e,a)-man(e,b)+(Math.random()-.5)*2);return options[0]||p
  }
  function predicted(p,map,steps=3){const d=p?.dir||{x:0,y:0};let x=p.x,y=p.y;for(let i=0;i<steps;i++){const nx=x+d.x,ny=y+d.y;if(map[ny]?.[nx]!==0)break;x=nx;y=ny}return{x,y}}
  const idleInterval=()=>C.enemy.idleStepMin+Math.random()*(C.enemy.idleStepMax-C.enemy.idleStepMin);
  const chaseInterval=e=>C.enemy.chaseStep[kind(e)]||650;
  // R335: temporary movement-only rally, never an attack-speed or damage buff.
  const r335RallyInterval=e=>e.r335RallyMs>0?.8:1;

  function shotDirection(e,p){
    const ax=p.x-e.x,ay=p.y-e.y,dx=Math.sign(ax),dy=Math.sign(ay);
    if(Math.abs(ax)>.5&&Math.abs(ay)>.5)return{x:dx,y:dy};
    return Math.abs(ax)>=Math.abs(ay)?{x:dx,y:0}:{x:0,y:dy};
  }
  function markAttackAnimation(e,kind="attack",ms=360){if(!e)return;e._attackAnimAt=performance.now();e._attackAnimKind=kind;e._attackAnimMs=Math.max(180,Number(ms)||360)}
  function shootAt(e,p,style,power,ttl,hooks){const d=shotDirection(e,p);e.facing=d;markAttackAnimation(e,style==="fire"?"breath":"ranged",style==="fire"?560:360);hooks.shoot?.({x:e.x,y:e.y,dx:d.x,dy:d.y,power,style,ttl,source:e.follower?.name||e.kind,enemyId:e.id,damageScale:e.namedDamageScale||1})}

  function executeCharge(e,p,host,map,hooks){
    const target=e.chargeTarget||p,cardinal=Boolean(W.mobileCardinalOnly?.());let moved=false,axis=null;
    for(let i=0;i<3;i++){
      if(man(e,p)<=1){markAttackAnimation(e,"charge-melee",420);hooks.melee?.(e,p,2);break}
      const x=e.x,y=e.y;
      if(!moveToward(e,host,map,target,window.__CCG_WORLD,axis)&&!moveToward(e,host,map,p,window.__CCG_WORLD,axis))break;
      moved=true;if(cardinal&&!axis)axis=e.x!==x?"x":e.y!==y?"y":null;
      if(man(e,p)<=1){markAttackAnimation(e,"charge-melee",420);hooks.melee?.(e,p,2);break}
    }
    e.chargeTarget=null;return moved;
  }
  function charge(e,p,host,map,hooks){
    if(e.chargeCooldown>0||e.chargeTelegraphMs>0)return false;const d=dist(e,p);if(d>8||d<2)return false;
    e.chargeCooldown=e.follower?.name==="Swanh8ter"?2300:2000;e.chargeTelegraphMs=e.follower?.name==="Swanh8ter"?520:360;e.chargeTarget={x:p.x,y:p.y};
    hooks.notice?.(e.follower?.name==="Swanh8ter"?"<strong>SWANH8TER LINES UP A CHARGE!</strong> You have half a second to get behind something.":"<strong>CHARGE INCOMING!</strong> Move before it commits.","alert",e);
    return true;
  }

  function attackDelay(e,base){const named=e.follower?(C.enemy.namedAttackMultiplier||.7)*(e.namedCadenceScale||1):1;return Math.max(240,Math.round(base*named))}
  function attack(e,map,p,range,host,hooks){
    if(!p||e.attackCooldown>0)return false;const world=host?.worldRef||window.__CCG_WORLD,enemyRoom=W.roomAt(world,e.x,e.y),playerRoom=W.roomAt(world,p.x,p.y);if(enemyRoom>=0&&playerRoom<0&&!roomEntered(host,enemyRoom))return false;const k=kind(e),hasLOS=lineOfSight(map,e,p,p.torchMs>0?C.enemy.torchSightRange:C.enemy.lineOfSightRange,host);
    if(["spider","skeleton","knight","scout","hunter","ambusher","charger","ghost","guardian","champion","bombardier"].includes(k)&&range<=1.5){e.attackCooldown=attackDelay(e,k==="guardian"?520:k==="hunter"?700:k==="charger"?850:k==="spider"?820:k==="skeleton"?930:k==="knight"?1080:950);e.meleeSwingMs=k==="knight"?420:k==="hunter"||k==="charger"?360:300;markAttackAnimation(e,"melee",e.meleeSwingMs);hooks.melee?.(e,p,k==="guardian"?3:(k==="knight"||k==="hunter"||k==="charger"||e.champion)?2:1);return true}
    if(!hasLOS)return false;
    if(k==="ranger"&&range<=10){shootAt(e,p,"normal",1,13,hooks);e.attackCooldown=attackDelay(e,1000);return true}
    if(k==="root"&&range<=9){shootAt(e,p,"root",1,11,hooks);e.attackCooldown=attackDelay(e,1220);return true}
    if(k==="cook"&&range<=9){shootAt(e,p,"food",2,10,hooks);e.attackCooldown=attackDelay(e,1440);return true}
    if(k==="guard"&&range<=10){shootAt(e,p,"normal",1,12,hooks);e.attackCooldown=attackDelay(e,1110);return true}
    if(k==="firebreather"&&range<=10){shootAt(e,p,"fire",2,10,hooks);e.attackCooldown=attackDelay(e,1660);hooks.notice?.("<strong>YOSHI YOSHI BREATHES FIRE.</strong> Ten-tile flame range. Find cover or get out of the line.","flame",e);return true}
    if(k==="guardian"&&range<=8){shootAt(e,p,"shock",2,9,hooks);e.attackCooldown=attackDelay(e,910);return true}
    return false;
  }

  function support(e,host,dt,hooks){
    if(kind(e)!=="cook"||r299Ordinary(e))return false;e.healCooldown-=dt;if(e.healCooldown>0)return false;let n=0;
    for(const a of host.enemies){if(a===e||!a.alive||a.hp>=a.maxHp||man(a,e)>4)continue;a.hp=Math.min(a.maxHp,a.hp+1);a.flash=120;a.hpBarMs=2600;n++}
    e.healCooldown=6500;if(n){markAttackAnimation(e,"cast",520);hooks.notice?.("<strong>CPU SERVES DINNER.</strong> Nearby enemies regain health. Stop the chef.","heal",e);return true}return false;
  }
  // R343: ordinary CPU Cooks telegraph a bounded heal. Authored cooks retain
  // their existing support owner and no special actor receives the new heal.
  function r343CookStep(e,p,dt,host,map,hooks,world){
    if(kind(e)!=="cook"||!r299Ordinary(e))return false;
    const room=W.roomAt(world,e.x,e.y);
    const candidates=()=>room<0?[]:(host.enemies||[]).filter(a=>a!==e&&r299Ordinary(a)&&a.hp>0&&a.hp<a.maxHp&&W.roomAt(world,a.x,a.y)===room&&man(e,a)<=4&&!window.CCGSystems?.inSanctuary?.(world,a.x,a.y)&&lineOfSight(map,e,a,4,host)).sort((a,b)=>(a.hp/a.maxHp)-(b.hp/b.maxHp)||man(e,a)-man(e,b)||String(a.id).localeCompare(String(b.id))).slice(0,3);
    if(e.r343HealMs>0){
      e.r343HealMs=Math.max(0,e.r343HealMs-dt);if(e.r343HealMs>0)return true;
      const ids=Array.isArray(e.r343HealIds)?e.r343HealIds:[];e.r343HealIds=null;e.healCooldown=6500;e.moveCooldown=Math.max(e.moveCooldown,450);
      let healed=0;
      for(const a of candidates().filter(a=>ids.includes(a.id))){const amount=Math.min(2,a.maxHp-a.hp);if(amount>0){a.hp+=amount;a.flash=120;a.hpBarMs=2600;healed+=amount}}
      if(healed){markAttackAnimation(e,"cast",420);hooks.notice?.("<strong>CPU COOK — SUPPLIES DELIVERED.</strong> Nearby wounded enemies recover health.","heal",e)}
      return true;
    }
    e.healCooldown=Math.max(0,(Number(e.healCooldown)||0)-dt);
    if(e.healCooldown>0||!p||p.health<=0||room<0||!roomEntered(host,room)||W.roomAt(world,p.x,p.y)!==room||window.CCGSystems?.inSanctuary?.(world,e.x,e.y)||window.CCGSystems?.inSanctuary?.(world,p.x,p.y))return false;
    const group=candidates();if(!group.length)return false;
    e.r343HealIds=group.map(a=>a.id);e.r343HealMs=1050;e.moveCooldown=Math.max(e.moveCooldown,1050);
    e.attackCooldown=Math.max(e.attackCooldown,1050);e.coverTarget=null;e.flankTarget=null;
    markAttackAnimation(e,"cast",1050);hooks.notice?.("<strong>CPU COOK PREPARING SUPPLIES.</strong> Interrupt the cook before it heals wounded enemies.","heal",e);return true;
  }
  function retreatAndRestore(e,seen,host,map,hooks,world){
    if(!e.follower||e.restoreUsed||!e.restorePotion||e.hp<=0||e.hp>e.maxHp*.32)return false;
    if(seen){const opts=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,dx,dy,d:man({x:e.x+dx,y:e.y+dy},seen)})).filter(q=>passable(e,host,map,q.x,q.y,world)).sort((a,b)=>b.d-a.d);if(opts[0]){e.x=opts[0].x;e.y=opts[0].y;e.facing={x:opts[0].dx,y:opts[0].dy}}}
    const heal=Math.max(2,Math.round(e.namedPotionHeal||4));e.hp=Math.min(e.maxHp,e.hp+heal);e.restoreUsed=true;e.retreating=true;e.attackCooldown=Math.max(e.attackCooldown,900);e.moveCooldown=Math.max(e.moveCooldown,620);e.aiState="search";e.searchMs=900;e.hpBarMs=3000;
    hooks.notice?.(`<strong>${String(e.follower.name).toUpperCase()} RETREATS AND USES A RESTORE POTION.</strong> +${heal} HP.`,"heal",e);return true;
  }

  function bridgeThiefEscapeRoute(e,host,map,players,world){
    const player=(players||[]).filter(p=>p&&Number(p.health)>0).sort((a,b)=>man(a,e)-man(b,e))[0];
    if(!player)return [];
    const originRoom=W.roomAt(world,e.x,e.y),startKey=cellKey(e.x,e.y);
    const queue=[{x:e.x,y:e.y,steps:0}],seen=new Set([startKey]),previous=new Map();
    let best=null,bestScore=-Infinity;
    // Bounded reachable survey, followed by a normal one-cell AI move. Keep
    // corridor bends on the route to avoid single-step greedy oscillation.
    for(let i=0;i<queue.length&&i<1400;i++){
      const current=queue[i],room=W.roomAt(world,current.x,current.y);
      if(current.steps>=3&&room>=0&&!window.CCGSystems?.inSanctuary?.(world,current.x,current.y)){
        const score=man(current,player)+Math.min(7,current.steps*.16)+(room!==originRoom?7:0);
        if(score>bestScore){bestScore=score;best=cellKey(current.x,current.y)}
      }
      for(const [dx,dy] of DIRS){
        const x=current.x+dx,y=current.y+dy,key=cellKey(x,y);
        if(seen.has(key)||!passable(e,host,map,x,y,world))continue;
        seen.add(key);previous.set(key,cellKey(current.x,current.y));
        queue.push({x,y,steps:current.steps+1});
      }
    }
    const route=[];
    for(let current=best;current&&current!==startKey;current=previous.get(current)){
      const [x,y]=current.split(",").map(Number);route.push({x,y});
      if(route.length>=1400)break;
    }
    route.reverse();return route;
  }
  function stepBridgeThief(e,host,map,players,world){
    // The stolen-stash target remains in the authoritative enemy simulation.
    e.aiState="flee";e.attackCooldown=Math.max(900,Number(e.attackCooldown)||0);
    if(e.moveCooldown>0)return false;
    if(!Array.isArray(e.bridgeFleeRoute)||!e.bridgeFleeRoute.length)
      e.bridgeFleeRoute=bridgeThiefEscapeRoute(e,host,map,players,world);
    let next=e.bridgeFleeRoute?.[0]||null;
    if(next&&!passable(e,host,map,next.x,next.y,world)){
      e.bridgeFleeRoute=bridgeThiefEscapeRoute(e,host,map,players,world);
      next=e.bridgeFleeRoute[0]||null;
    }
    let moved=false;
    if(next){
      const oldX=e.x,oldY=e.y;
      // Uses existing passability, unlocked-room-door opening, occupancy and
      // enemy-revision tracking; never overrides locked/sanctuary doors.
      moved=moveToward(e,host,map,next,world);
      if(moved&&(e.x!==oldX||e.y!==oldY))e.bridgeFleeRoute.shift();
    }
    if(!moved)moved=randomStep(e,host,map,world);
    e.moveCooldown=Math.max(350,Math.round(560*(e.moveSpeedScale||1)));
    return moved;
  }

  // R299: additional ordinary-enemy tactics. Preserve authored actor owners.
  function r299Ordinary(e){
    return Boolean(e?.alive&&/^e\d+$/.test(String(e.id||""))&&!e.follower&&!e.guardian&&!e.keyGuardian&&!e.exitWarden&&!e.sigilDefender&&!e.champion&&!e.championName&&!e.ccgBoss&&!e.deathStalker&&!e.voidStalker&&!e.bridgeThief&&!e.timedHunter&&!e.arenaId&&!e.r115Trial&&!e.treasureGoblin);
  }
  // R402: a Vanguard commits to a cardinal lane, not a homing chase.
  // Movement uses the same collision owner; the player is never occupied.
  function r402VanguardCharge(e,host,map,players,hooks,world){
    const d=e.r402ChargeDir;
    e.r402ChargeDir=null;e.chargeTarget=null;e.chargeTelegraphMs=0;
    e.moveCooldown=Math.max(Number(e.moveCooldown)||0,chaseInterval(e));
    e.attackCooldown=Math.max(Number(e.attackCooldown)||0,850);
    if(!d||!Number.isInteger(d.x)||!Number.isInteger(d.y)||Math.abs(d.x)+Math.abs(d.y)!==1)return false;
    e.facing={...d};
    for(let i=0;i<3;i++){
      const x=e.x+d.x,y=e.y+d.y;
      if(!passable(e,host,map,x,y,world,true)||window.CCGSystems?.inSanctuary?.(world,x,y))break;
      const target=(players||[]).find(p=>p?.health>0&&p.x===x&&p.y===y);
      if(target){markAttackAnimation(e,"charge-melee",420);hooks.melee?.(e,target,2);return true}
      e.x=x;e.y=y;
    }
    return true;
  }
  function r299RoleStep(e,p,range,host,map,hooks,world){
    if(!r299Ordinary(e)||!e.r299Role||!p||window.CCGSystems?.inSanctuary?.(world,p.x,p.y))return false;
    if(e.r299Role==="vanguard"&&kind(e)==="hunter"&&e.moveCooldown<=0&&range>=2&&range<=8&&lineOfSight(map,e,p,8,host)){
      const dx=p.x-e.x,dy=p.y-e.y;
      if((dx===0||dy===0)&&range>=2&&range<=4&&charge(e,p,host,map,hooks)){
        e.r402ChargeDir={x:Math.sign(dx),y:Math.sign(dy)};e.facing={...e.r402ChargeDir};
        e.chargeTelegraphMs=650;e.chargeTarget={x:e.x+e.r402ChargeDir.x*3,y:e.y+e.r402ChargeDir.y*3};
        e.moveCooldown=Math.max(chaseInterval(e),650);e.coverTarget=null;e.flankTarget=null;return true;
      }
    }
    if(e.r299Role==="skirmisher"&&kind(e)==="ranger"&&range<4&&e.moveCooldown<=0){
      const options=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,dx,dy,d:dist({x:e.x+dx,y:e.y+dy},p)})).filter(q=>q.d>range&&passable(e,host,map,q.x,q.y,world)).sort((a,b)=>b.d-a.d);
      if(options[0]){
        attack(e,map,p,range,host,hooks);
        const q=options[0];e.x=q.x;e.y=q.y;e.facing={x:q.dx,y:q.dy};e.moveCooldown=Math.max(420,chaseInterval(e)*.72);e.tacticalMode="skirmish";e.coverTarget=null;e.flankTarget=null;return true;
      }
    }
    return false;
  }

  // R334: an alarm is a visible, interruptible action, not instant aggro.
  function r334AlarmStep(e,p,dt,host,map,hooks,world){
    if(!r299Ordinary(e)||e.r299Role!=="alarm"||kind(e)!=="scout"||e.r299AlarmSpent)return false;
    const room=W.roomAt(world,e.x,e.y);
    const allies=()=>host.enemies.filter(a=>a!==e&&r299Ordinary(a)&&W.roomAt(world,a.x,a.y)===room&&man(a,e)<=7).sort((a,b)=>man(a,e)-man(b,e)).slice(0,3);
    const valid=()=>p&&p.health>0&&room>=0&&roomEntered(host,room)&&W.roomAt(world,p.x,p.y)===room&&man(e,p)<=8&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y)&&lineOfSight(map,e,p,8,host);
    if(e.r334AlarmMs>0){
      if(!valid()){e.r334AlarmMs=0;e.r334AlarmCooldown=2400;return true}
      e.r334AlarmMs=Math.max(0,e.r334AlarmMs-dt);if(e.r334AlarmMs>0)return true;
      const group=allies();if(!group.length){e.r334AlarmCooldown=2400;return true}
      e.r299AlarmSpent=true;
      for(const a of group){alertEnemy(a,p.x,p.y);a.moveCooldown=Math.min(Number(a.moveCooldown)||0,180);a.r335RallyMs=Math.max(Number(a.r335RallyMs)||0,4000)}
      e.moveCooldown=Math.max(e.moveCooldown,450);e.attackCooldown=Math.max(e.attackCooldown,600);
      hooks.notice?.("<strong>ALARM SOUNDED!</strong> Nearby enemies rally and pursue faster for a short time.","alert",e);return true;
    }
    e.r334AlarmCooldown=Math.max(0,(Number(e.r334AlarmCooldown)||0)-dt);
    if(e.r334AlarmCooldown>0||!valid()||!allies().length)return false;
    e.r334AlarmMs=1000;e.moveCooldown=Math.max(e.moveCooldown,1000);
    markAttackAnimation(e,"cast",1000);
    hooks.notice?.("<strong>ALARM SCOUT!</strong> Interrupt its call before nearby enemies rally.","alert",e);return true;
  }
  // R337: ordinary skirmishers can commit to a visible precision shot.
  // The direction is fixed at the start; dodging never retargets the arrow.
  function r337SkirmisherAim(e,p,dt,host,map,hooks,world){
    if(!r299Ordinary(e)||kind(e)!=="ranger"||e.r299Role!=="skirmisher")return false;
    if(e.r337AimMs>0){
      e.r337AimMs=Math.max(0,e.r337AimMs-dt);if(e.r337AimMs>0)return true;
      const d=e.r337AimDir;e.r337AimDir=null;e.attackCooldown=2200;e.moveCooldown=Math.max(e.moveCooldown,500);
      if(!d||Math.abs(d.x)+Math.abs(d.y)!==1||!Number.isInteger(d.x)||!Number.isInteger(d.y))return true;
      const q={x:e.x+d.x,y:e.y+d.y};
      if(map[q.y]?.[q.x]!==0||window.CCGSystems?.inSanctuary?.(world,q.x,q.y))return true;
      const door=W.doorAt(host,q.x,q.y);
      if(door&&(!door.open||door.locked)||host.blockingDecor?.some(o=>o.x===q.x&&o.y===q.y))return true;
      markAttackAnimation(e,"ranged",420);
      hooks.shoot?.({x:e.x,y:e.y,dx:d.x,dy:d.y,power:2,style:"normal",ttl:8,source:"Skirmisher",enemyId:e.id,damageScale:1});
      return true;
    }
    if(!p||p.health<=0||e.attackCooldown>0||window.CCGSystems?.inSanctuary?.(world,p.x,p.y))return false;
    const dx=p.x-e.x,dy=p.y-e.y,range=Math.abs(dx)+Math.abs(dy);
    if((dx!==0&&dy!==0)||range<4||range>8||!lineOfSight(map,e,p,8,host))return false;
    e.r337AimDir={x:Math.sign(dx),y:Math.sign(dy)};e.facing={...e.r337AimDir};e.r337AimMs=850;
    e.coverTarget=null;e.flankTarget=null;e.moveCooldown=Math.max(e.moveCooldown,850);
    markAttackAnimation(e,"ranged",850);hooks.notice?.("<strong>SKIRMISHER TAKING AIM.</strong> Step out of the firing line or interrupt the shot.","alert",e);return true;
  }
  // R303: a distinct ordinary caster. A visible, interruptible cast locks
  // its cardinal heading; the three bolts never follow a moving target.
  function r303MageStep(e,p,dt,host,map,hooks,world){
    if(kind(e)!=="hexMage"||!r299Ordinary(e))return false;
    const valid=p&&p.health>0&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y);
    if(e.r303CastMs>0){
      if(!valid){e.r303CastMs=0;e.r303CastDir=null;e.attackCooldown=Math.max(e.attackCooldown,650);return false}
      e.r303CastMs=Math.max(0,e.r303CastMs-dt);
      if(e.r303CastMs>0)return true;
      const d=e.r303CastDir;e.r303CastDir=null;e.attackCooldown=3000;e.moveCooldown=Math.max(e.moveCooldown,650);
      if(!d||!Number.isInteger(d.x)||!Number.isInteger(d.y)||Math.abs(d.x)+Math.abs(d.y)!==1)return true;
      const side={x:-d.y,y:d.x};
      markAttackAnimation(e,"ranged",460);
      for(const off of [-1,0,1])hooks.shoot?.({x:e.x,y:e.y,dx:d.x+side.x*off,dy:d.y+side.y*off,power:off===0?2:1,style:"shock",ttl:7,source:"Hex Mage",enemyId:e.id,damageScale:1});
      return true;
    }
    if(!valid||e.attackCooldown>0||!lineOfSight(map,e,p,7,host))return false;
    const dx=p.x-e.x,dy=p.y-e.y;
    if((dx!==0&&dy!==0)||Math.abs(dx)+Math.abs(dy)<2)return false;
    e.r303CastDir={x:Math.sign(dx),y:Math.sign(dy)};e.facing={...e.r303CastDir};e.r303CastMs=950;
    e.coverTarget=null;e.flankTarget=null;e.moveCooldown=Math.max(e.moveCooldown,950);
    markAttackAnimation(e,"cast",950);
    hooks.notice?.("<strong>HEX MAGE CHARGING.</strong> Break the spell or step away from its firing arc.","alert",e);
    return true;
  }
  // R306: heavy melee sweeps commit to three fixed cells. Wounded
  // berserkers wind up faster, but always leave a recoverable opening.
  function r306SweepCells(e,d){
    if(!d||!Number.isInteger(d.x)||!Number.isInteger(d.y)||Math.abs(d.x)+Math.abs(d.y)!==1)return [];
    const side={x:-d.y,y:d.x};
    return [-1,0,1].map(n=>({x:e.x+d.x+n*side.x,y:e.y+d.y+n*side.y}));
  }
  function r306BerserkerStep(e,seen,players,dt,host,map,hooks,world){
    if(kind(e)!=="berserker"||!r299Ordinary(e))return false;
    const valid=p=>p&&p.health>0&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y);
    if(e.r306SweepMs>0){
      e.r306SweepMs=Math.max(0,e.r306SweepMs-dt);
      if(e.r306SweepMs>0)return true;
      const d=e.r306SweepDir,cells=r306SweepCells(e,d);e.r306SweepDir=null;
      const rage=e.hp<=e.maxHp/2;
      e.attackCooldown=rage?1450:2100;e.moveCooldown=Math.max(e.moveCooldown,700);
      e.meleeSwingMs=400;markAttackAnimation(e,"melee",400);
      for(const p of players||[])if(valid(p)&&cells.some(q=>q.x===p.x&&q.y===p.y)&&lineOfSight(map,e,p,1.5,host)){
        // Prevent diagonal blows through blocked corner tiles.
        if(p.x!==e.x&&p.y!==e.y&&(!W.walkable(map,p.x,e.y,host)||!W.walkable(map,e.x,p.y,host)))continue;
        hooks.melee?.(e,p,rage?3:2);
      }
      return true;
    }
    if(!valid(seen)||e.attackCooldown>0||man(e,seen)!==1||!lineOfSight(map,e,seen,1.5,host))return false;
    e.r306SweepDir={x:seen.x-e.x,y:seen.y-e.y};e.facing={...e.r306SweepDir};
    e.r306SweepDuration=e.hp<=e.maxHp/2?560:900;e.r306SweepMs=e.r306SweepDuration;
    e.coverTarget=null;e.flankTarget=null;e.moveCooldown=Math.max(e.moveCooldown,e.r306SweepMs);
    markAttackAnimation(e,"melee",e.r306SweepMs);
    hooks.notice?.("<strong>BERSERKER WIND-UP.</strong> Move behind it or interrupt the swing.","alert",e);
    return true;
  }
  // R320: a fixed five-cell blast, with 1.2s visible fuse.
  // Its marked area does not follow the player or extend through walls.
  function r320BombardierCells(map,host,world,target){
    if(!target||!W.walkable(map,target.x,target.y,host)||window.CCGSystems?.inSanctuary?.(world,target.x,target.y))return [];
    return [[0,0],[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:target.x+dx,y:target.y+dy})).filter(q=>W.walkable(map,q.x,q.y,host)&&!window.CCGSystems?.inSanctuary?.(world,q.x,q.y));
  }
  function r320BombardierStep(e,seen,players,dt,host,map,hooks,world){
    if(kind(e)!=="bombardier"||!r299Ordinary(e))return false;
    if(e.r320FuseMs>0){
      e.r320FuseMs=Math.max(0,e.r320FuseMs-dt);if(e.r320FuseMs>0)return true;
      const target=e.r320Target,marked=e.r320Cells||[];e.r320Target=null;e.r320Cells=null;e.attackCooldown=3400;e.moveCooldown=Math.max(e.moveCooldown,850);
      const cells=r320BombardierCells(map,host,world,target).filter(q=>marked.some(v=>v.x===q.x&&v.y===q.y));
      markAttackAnimation(e,"ranged",400);
      for(const p of players||[])if(p?.health>0&&cells.some(q=>q.x===p.x&&q.y===p.y))hooks.melee?.(e,p,p.x===target.x&&p.y===target.y?3:1);
      return true;
    }
    if(!seen||seen.health<=0||e.attackCooldown>0||man(e,seen)<3||!lineOfSight(map,e,seen,6,host)||window.CCGSystems?.inSanctuary?.(world,seen.x,seen.y))return false;
    const target={x:seen.x,y:seen.y},cells=r320BombardierCells(map,host,world,target);if(!cells.length)return false;
    e.r320Target=target;e.r320Cells=cells;e.r320FuseMs=1200;e.facing=shotDirection(e,seen);e.coverTarget=null;e.flankTarget=null;e.moveCooldown=Math.max(e.moveCooldown,1200);
    markAttackAnimation(e,"cast",1200);hooks.notice?.("<strong>BOMBARDIER — INCOMING!</strong> Leave the marked blast area or interrupt the throw.","alert",e);return true;
  }
  // R327: a marked, interruptible same-room blink, not a damage teleport.
  function r327WraithStep(e,seen,players,dt,host,map,world,hooks){
    if(kind(e)!=="ghost"||e.r299Role!=="wraith"||!r299Ordinary(e))return false;
    const room=W.roomAt(world,e.x,e.y);
    const safe=q=>q&&room>=0&&W.roomAt(world,q.x,q.y)===room&&man(e,q)>=2&&man(e,q)<=8&&passable(e,host,map,q.x,q.y,world)&&!window.CCGSystems?.inSanctuary?.(world,q.x,q.y)&&!players.some(p=>p?.health>0&&p.x===q.x&&p.y===q.y)&&lineOfSight(map,e,q,8,host);
    if(e.r327BlinkMs>0){
      e.r327BlinkMs=Math.max(0,e.r327BlinkMs-dt);if(e.r327BlinkMs>0||e.r334AlarmMs>0)return true;
      const q=e.r327BlinkTarget;e.r327BlinkTarget=null;e.attackCooldown=1600;e.r327BlinkCooldown=5500;e.moveCooldown=Math.max(e.moveCooldown,650);
      if(safe(q)){e.facing=shotDirection(e,q);e.x=q.x;e.y=q.y;markAttackAnimation(e,"cast",350)}
      return true;
    }
    e.r327BlinkCooldown=Math.max(0,(Number(e.r327BlinkCooldown)||0)-dt);
    if(!seen||seen.health<=0||e.r327BlinkCooldown>0||e.attackCooldown>0||man(e,seen)<3||man(e,seen)>7||W.roomAt(world,seen.x,seen.y)!==room||window.CCGSystems?.inSanctuary?.(world,seen.x,seen.y)||!lineOfSight(map,e,seen,7,host))return false;
    const choices=DIRS.map(([dx,dy])=>({x:seen.x+dx,y:seen.y+dy})).filter(safe).sort((a,b)=>man(b,e)-man(a,e));
    if(!choices.length)return false;
    e.r327BlinkTarget=choices[0];e.r327BlinkMs=1100;e.moveCooldown=Math.max(e.moveCooldown,1100);e.coverTarget=null;e.flankTarget=null;
    markAttackAnimation(e,"cast",1100);hooks.notice?.("<strong>WRAITH — PHASE SHIFT!</strong> Watch the marked destination or interrupt its cast.","alert",e);return true;
  }
  // R480: two new ordinary species use the real attack and movement owner.
  // Keep a persistent origin/marked footprint during the warning. Never
  // expand it at resolution, hit through doors, or attack inside sanctuary.
  function r480GolemCells(e,host,map,world){
    const room=W.roomAt(world,e.x,e.y),cells=[];
    if(room<0)return cells;
    for(const [dx,dy] of DIRS)for(let n=1;n<=2;n++){
      const q={x:e.x+dx*n,y:e.y+dy*n};
      if(W.roomAt(world,q.x,q.y)!==room||!W.walkable(map,q.x,q.y,host)||window.CCGSystems?.inSanctuary?.(world,q.x,q.y))break;
      cells.push(q);
    }
    return cells;
  }
  function r480ClearWindup(e){
    e.r480WindupMs=0;e.r480Origin=null;e.r480Cells=null;
  }
  function r480SpeciesStep(e,seen,players,dt,host,map,hooks,world){
    const k=kind(e);
    if(!r299Ordinary(e)||!["stoneGolem","graveMoth"].includes(k))return false;
    const room=W.roomAt(world,e.x,e.y);
    const valid=p=>p?.health>0&&room>=0&&W.roomAt(world,p.x,p.y)===room&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y);
    const light=k==="graveMoth"?(players||[]).filter(p=>valid(p)&&p.torchMs>0&&lineOfSight(map,e,p,4,host)).sort((a,b)=>man(e,a)-man(e,b))[0]:null;
    if(light){
      // Bright torchlight breaks a dust cast before it resolves. Retreat
      // only to a legal cardinal square, never through a wall or player.
      if(e.r480WindupMs>0)e.moveCooldown=0;
      r480ClearWindup(e);e.attackCooldown=Math.max(e.attackCooldown,900);
      e.aiState="search";e.coverTarget=null;e.flankTarget=null;
      if(e.moveCooldown<=0){
        const choices=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,dx,dy})).filter(q=>passable(e,host,map,q.x,q.y,world)&&man(q,light)>man(e,light)).sort((a,b)=>man(b,light)-man(a,light));
        const q=choices[0];if(q){e.x=q.x;e.y=q.y;e.facing={x:q.dx,y:q.dy}}
        e.moveCooldown=560;
      }
      return true;
    }
    if(e.r480WindupMs>0){
      e.r480WindupMs=Math.max(0,e.r480WindupMs-dt);if(e.r480WindupMs>0)return true;
      const origin=e.r480Origin,marked=e.r480Cells||[];r480ClearWindup(e);
      e.attackCooldown=k==="stoneGolem"?3300:2400;e.moveCooldown=Math.max(e.moveCooldown,k==="stoneGolem"?1050:600);
      if(!origin||origin.x!==e.x||origin.y!==e.y||window.CCGSystems?.inSanctuary?.(world,e.x,e.y))return true;
      const cells=k==="stoneGolem"?r480GolemCells(e,host,map,world).filter(q=>marked.some(v=>v.x===q.x&&v.y===q.y)):marked.filter(q=>W.roomAt(world,q.x,q.y)===room&&W.walkable(map,q.x,q.y,host)&&!window.CCGSystems?.inSanctuary?.(world,q.x,q.y)&&lineOfSight(map,e,q,3,host));
      markAttackAnimation(e,k==="stoneGolem"?"melee":"cast",480);
      for(const p of players||[])if(valid(p)&&cells.some(q=>q.x===p.x&&q.y===p.y))hooks.melee?.(e,p,k==="stoneGolem"?(man(e,p)===1?3:1):2);
      return true;
    }
    if(!valid(seen)||e.attackCooldown>0||window.CCGSystems?.inSanctuary?.(world,e.x,e.y))return false;
    let cells;
    if(k==="stoneGolem"){
      cells=r480GolemCells(e,host,map,world);if(!cells.some(q=>q.x===seen.x&&q.y===seen.y))return false;
    }else{
      if(seen.torchMs>0||man(e,seen)>3||!W.walkable(map,seen.x,seen.y,host)||!lineOfSight(map,e,seen,3,host))return false;
      cells=[{x:seen.x,y:seen.y}];
    }
    e.r480Origin={x:e.x,y:e.y};e.r480Cells=cells;e.r480WindupDuration=k==="stoneGolem"?1500:1250;e.r480WindupMs=e.r480WindupDuration;
    e.aiState="chase";e.facing=shotDirection(e,seen);e.coverTarget=null;e.flankTarget=null;e.moveCooldown=Math.max(e.moveCooldown,e.r480WindupMs);
    markAttackAnimation(e,k==="stoneGolem"?"melee":"cast",e.r480WindupMs);
    hooks.notice?.(k==="stoneGolem"?"<strong>STONE GOLEM — TREMOR!</strong> Step off the marked fissures or interrupt the slam.":"<strong>GRAVE MOTH — DUST CLOUD!</strong> Leave the marked tile or light a torch.","alert",e);
    return true;
  }
  // R481: distinct leap, health-drain bite and persistent spore cloud.
  // All use the same collision/damage owner, fixed saved warning cells,
  // and bounded, same-room attacks. No additional actors or trap state.
  function r481SafeCell(q,room,host,map,world,forbidden){
    return q&&Number.isInteger(q.x)&&Number.isInteger(q.y)&&map[q.y]?.[q.x]===0&&W.roomAt(world,q.x,q.y)===room&&W.playerWalkable(map,q.x,q.y,host)&&!forbidden.has(cellKey(q.x,q.y))&&!window.CCGSystems?.inSanctuary?.(world,q.x,q.y);
  }
  function r481SafeNeighbours(q,room,host,map,world,forbidden,diagonal=false){
    const out=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if((!dx&&!dy)||(!diagonal&&dx&&dy))continue;
      const t={x:q.x+dx,y:q.y+dy};
      if(!r481SafeCell(t,room,host,map,world,forbidden))continue;
      if(dx&&dy&&(!r481SafeCell({x:q.x+dx,y:q.y},room,host,map,world,forbidden)||!r481SafeCell({x:q.x,y:q.y+dy},room,host,map,world,forbidden)))continue;
      out.push(t);
    }
    return out;
  }
  function r481ClearWarning(e){
    e.r481WindupMs=0;e.r481Origin=null;e.r481Landing=null;e.r481Cells=null;
  }
  function r481ClearCloud(e){
    e.r481CloudMs=0;e.r481CloudOrigin=null;e.r481CloudCells=null;e.r481HitIds=null;
  }
  function r481LeapClear(e,q,room,host,map,world,forbidden){
    const dx=q.x-e.x,dy=q.y-e.y,n=Math.abs(dx)+Math.abs(dy);
    if(!Number.isInteger(n)||n>3||(dx&&dy))return false;
    if(n===0)return r481SafeCell(q,room,host,map,world,forbidden);
    for(let i=1;i<=n;i++){
      const t={x:e.x+Math.sign(dx)*i,y:e.y+Math.sign(dy)*i};
      if(!r481SafeCell(t,room,host,map,world,forbidden)||!passable(e,host,map,t.x,t.y,world))return false;
    }
    return true;
  }
  function r481ToadLanding(e,p,room,host,map,world,forbidden){
    const options=[];
    if(man(e,p)===1)options.push({x:e.x,y:e.y});
    else for(const [dx,dy] of DIRS)for(let n=1;n<=3;n++){
      const q={x:e.x+dx*n,y:e.y+dy*n};
      if(man(q,p)===1&&r481LeapClear(e,q,room,host,map,world,forbidden))options.push(q);
    }
    return options.sort((a,b)=>man(e,b)-man(e,a))[0]||null;
  }
  function r481CloudTick(e,players,dt,host,map,hooks,world){
    if(!(e.r481CloudMs>0))return;
    const origin=e.r481CloudOrigin,room=W.roomAt(world,e.x,e.y);
    e.r481CloudMs=Math.max(0,e.r481CloudMs-dt);
    if(!r299Ordinary(e)||kind(e)!=="sporecap"||!origin||origin.x!==e.x||origin.y!==e.y||!e.r481CloudMs||window.CCGSystems?.inSanctuary?.(world,e.x,e.y)){r481ClearCloud(e);return}
    const forbidden=window.CCGSystems?.lootForbiddenCells?.(host)||new Set();
    const legal=r481SafeNeighbours(e,room,host,map,world,forbidden,true);
    const cells=(e.r481CloudCells||[]).filter(q=>legal.some(t=>t.x===q.x&&t.y===q.y));
    e.r481CloudCells=cells;
    e.r481HitIds=Array.isArray(e.r481HitIds)?e.r481HitIds:[];
    for(const p of players||[]){
      const id=String(p?.id||"");if(!id||p.health<=0||e.r481HitIds.includes(id)||!cells.some(q=>q.x===p.x&&q.y===p.y))continue;
      // At most one exposure per player per cloud, even if armour absorbs it.
      e.r481HitIds.push(id);hooks.melee?.(e,p,1);
    }
  }
  function r481SpeciesStep(e,seen,players,dt,host,map,hooks,world){
    const k=kind(e);
    if(!r299Ordinary(e)||!["caveToad","bloodLeech","sporecap"].includes(k))return false;
    const room=W.roomAt(world,e.x,e.y);
    const valid=p=>p?.health>0&&room>=0&&W.roomAt(world,p.x,p.y)===room&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y);
    if(e.r481WindupMs>0){
      e.r481WindupMs=Math.max(0,e.r481WindupMs-dt);if(e.r481WindupMs>0)return true;
      const origin=e.r481Origin,marked=e.r481Cells||[],landing=e.r481Landing;r481ClearWarning(e);
      e.attackCooldown=k==="bloodLeech"?3300:k==="sporecap"?4200:2700;e.moveCooldown=Math.max(e.moveCooldown,k==="sporecap"?2400:650);
      if(!origin||origin.x!==e.x||origin.y!==e.y||window.CCGSystems?.inSanctuary?.(world,e.x,e.y))return true;
      const forbidden=window.CCGSystems?.lootForbiddenCells?.(host)||new Set();
      if(k==="caveToad"){
        if(!landing||!r481LeapClear(e,landing,room,host,map,world,forbidden))return true;
        e.x=landing.x;e.y=landing.y;
        const cells=r481SafeNeighbours(e,room,host,map,world,forbidden).filter(q=>marked.some(t=>t.x===q.x&&t.y===q.y));
        markAttackAnimation(e,"melee",500);
        for(const p of players||[])if(valid(p)&&cells.some(q=>q.x===p.x&&q.y===p.y))hooks.melee?.(e,p,2);
      }else if(k==="bloodLeech"){
        const p=(players||[]).find(p=>valid(p)&&man(e,p)===1&&marked.some(q=>q.x===p.x&&q.y===p.y)&&r481SafeCell(p,room,host,map,world,forbidden));
        markAttackAnimation(e,"melee",400);
        if(p){const damage=Number(hooks.drainBite?.(e,p,2)||0);if(damage>0&&e.hp<e.maxHp){e.hp=Math.min(e.maxHp,e.hp+Math.min(2,damage));e.hpBarMs=2800;e.flash=120;hooks.notice?.("<strong>BLOOD LEECH — FEEDING.</strong> The leech recovers health from a successful bite.","heal",e)}}
      }else{
        const cells=r481SafeNeighbours(e,room,host,map,world,forbidden,true).filter(q=>marked.some(t=>t.x===q.x&&t.y===q.y));
        if(cells.length){e.r481CloudOrigin={x:e.x,y:e.y};e.r481CloudCells=cells;e.r481CloudDuration=2100;e.r481CloudMs=e.r481CloudDuration;e.r481HitIds=[];markAttackAnimation(e,"cast",550);r481CloudTick(e,players,0,host,map,hooks,world)}
      }
      return true;
    }
    if(!valid(seen)||e.attackCooldown>0||window.CCGSystems?.inSanctuary?.(world,e.x,e.y))return false;
    const forbidden=window.CCGSystems?.lootForbiddenCells?.(host)||new Set();
    let cells,landing=null;
    if(k==="caveToad"){
      if(man(e,seen)>4)return false;
      landing=r481ToadLanding(e,seen,room,host,map,world,forbidden);if(!landing)return false;
      cells=r481SafeNeighbours(landing,room,host,map,world,forbidden);
    }else if(k==="bloodLeech"){
      if(man(e,seen)!==1||!r481SafeCell(seen,room,host,map,world,forbidden))return false;cells=[{x:seen.x,y:seen.y}];
    }else cells=r481SafeNeighbours(e,room,host,map,world,forbidden,true);
    if(!cells.some(q=>q.x===seen.x&&q.y===seen.y))return false;
    e.r481Origin={x:e.x,y:e.y};e.r481Landing=landing;e.r481Cells=cells;e.r481WindupDuration=k==="caveToad"?1350:k==="bloodLeech"?1050:1450;e.r481WindupMs=e.r481WindupDuration;
    e.aiState="chase";e.facing=shotDirection(e,seen);e.coverTarget=null;e.flankTarget=null;e.moveCooldown=Math.max(e.moveCooldown,e.r481WindupMs);
    markAttackAnimation(e,k==="sporecap"?"cast":"melee",e.r481WindupMs);
    hooks.notice?.(k==="caveToad"?"<strong>CAVE TOAD — LEAP!</strong> Leave the marked landing and impact tiles.":k==="bloodLeech"?"<strong>BLOOD LEECH — BITE!</strong> Dodge or interrupt its feeding strike.":"<strong>SPORECAP — SPORE CLOUD!</strong> Leave the marked tiles until the spores disperse.","alert",e);
    return true;
  }
  // R482: proximity-awakened mimic, bounded wounded-track hound, and
  // a shellback that exposes its carapace when firing a real short shot.
  function r482ClearWindup(e){e.r482WindupMs=0;e.r482Origin=null;e.r482Cells=null;e.r482Dir=null}
  function r482SafeSquare(q,host,map,world,forbidden){
    return q&&Number.isInteger(q.x)&&Number.isInteger(q.y)&&map[q.y]?.[q.x]===0&&W.playerWalkable(map,q.x,q.y,host)&&!forbidden.has(cellKey(q.x,q.y))&&!window.CCGSystems?.inSanctuary?.(world,q.x,q.y);
  }
  function r482Lane(e,d,room,host,map,world,forbidden,max=5){
    const cells=[];
    if(!d||Math.abs(d.x)+Math.abs(d.y)!==1||!Number.isInteger(d.x)||!Number.isInteger(d.y)||room<0)return cells;
    for(let n=1;n<=max;n++){
      const q={x:e.x+d.x*n,y:e.y+d.y*n};if(!r481SafeCell(q,room,host,map,world,forbidden))break;cells.push(q);
    }
    return cells;
  }
  function r482HoundPath(e,p,host,map,world,forbidden){
    if(!p||p.health<=0||man(e,p)>8||window.CCGSystems?.inSanctuary?.(world,p.x,p.y))return null;
    const targetRoom=W.roomAt(world,p.x,p.y);if(targetRoom>=0&&!roomEntered(host,targetRoom))return null;
    const start=cellKey(e.x,e.y),visited=new Set([start]),queue=[{x:e.x,y:e.y,n:0,first:null}];
    for(let i=0;i<queue.length;i++){
      const cur=queue[i];if(cur.n>=9)continue;
      for(const [dx,dy] of DIRS){
        const q={x:cur.x+dx,y:cur.y+dy},key=cellKey(q.x,q.y);if(visited.has(key))continue;visited.add(key);
        const r=W.roomAt(world,q.x,q.y),goal=q.x===p.x&&q.y===p.y;
        if((r>=0&&!roomEntered(host,r))||!r482SafeSquare(q,host,map,world,forbidden)||!passable(e,host,map,q.x,q.y,world,goal))continue;
        const first=cur.first||q;if(goal)return {first,length:cur.n+1};queue.push({...q,n:cur.n+1,first});
      }
    }
    return null;
  }
  function r482HoundTarget(e,seen,players,host,map,world,forbidden){
    const wounded=(players||[]).filter(p=>p?.health>0&&Number.isFinite(p.maxHealth)&&p.maxHealth>0&&p.health/p.maxHealth<=.6&&man(e,p)<=7&&!smokeConceals(e,p)&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y)).sort((a,b)=>man(e,a)-man(e,b)||String(a.id).localeCompare(String(b.id)));
    for(const p of wounded){const route=r482HoundPath(e,p,host,map,world,forbidden);if(route)return {p,route,scent:true}}
    return {p:seen,route:seen?r482HoundPath(e,seen,host,map,world,forbidden):null,scent:false};
  }
  function r482SpeciesStep(e,seen,players,dt,host,map,hooks,world){
    const k=kind(e);if(!r299Ordinary(e)||!["cofferMimic","boneHound","shellbackBeetle"].includes(k))return false;
    const room=W.roomAt(world,e.x,e.y),valid=p=>p?.health>0&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y);
    if(k==="cofferMimic"&&!e.r482MimicAwake){
      if(e.r482WakeMs>0){
        e.r482WakeMs=Math.max(0,e.r482WakeMs-dt);if(e.r482WakeMs===0){e.r482MimicAwake=true;e.attackCooldown=Math.max(e.attackCooldown,250);e.moveCooldown=Math.max(e.moveCooldown,350);e.aiState="chase"}
        return true;
      }
      e.aiState="idle";
      if(valid(seen)&&room>=0&&W.roomAt(world,seen.x,seen.y)===room&&man(e,seen)<=2&&lineOfSight(map,e,seen,2,host)){
        e.r482WakeMs=1100;e.r482WakeDuration=1100;e.facing=shotDirection(e,seen);e.moveCooldown=1100;markAttackAnimation(e,"cast",1100);
        hooks.notice?.("<strong>COFFER MIMIC — AWAKENING!</strong> That is a monster, not a treasure chest.","alert",e);
      }
      return true;
    }
    if(e.r482WindupMs>0){
      e.r482WindupMs=Math.max(0,e.r482WindupMs-dt);if(e.r482WindupMs>0)return true;
      const origin=e.r482Origin,marked=e.r482Cells||[],d=e.r482Dir;r482ClearWindup(e);
      e.attackCooldown=k==="shellbackBeetle"?2500:k==="cofferMimic"?2200:1500;e.moveCooldown=Math.max(e.moveCooldown,k==="shellbackBeetle"?950:500);
      if(k==="shellbackBeetle")e.r482ShellOpenMs=1500;
      if(!origin||origin.x!==e.x||origin.y!==e.y||window.CCGSystems?.inSanctuary?.(world,e.x,e.y))return true;
      const forbidden=window.CCGSystems?.lootForbiddenCells?.(host,host?.weightBridge,k!=="boneHound")||new Set();
      if(k==="shellbackBeetle"){
        // Revalidate the original, contiguous shot lane. The live projectile
        // uses its regular collision lifecycle and cannot home or extend.
        const lane=r482Lane(e,d,room,host,map,world,forbidden,Math.min(5,marked.length));
        let n=0;while(n<lane.length&&lane[n].x===marked[n]?.x&&lane[n].y===marked[n]?.y)n++;
        if(n>0){markAttackAnimation(e,"ranged",420);hooks.shoot?.({x:e.x,y:e.y,dx:d.x,dy:d.y,power:2,style:"root",ttl:n,source:"Shellback Beetle",enemyId:e.id,damageScale:1})}
      }else{
        const range=k==="cofferMimic"?2:1;
        const cells=k==="cofferMimic"?r482Lane(e,d,room,host,map,world,forbidden,range).filter(q=>marked.some(v=>v.x===q.x&&v.y===q.y)):marked.filter(q=>man(e,q)<=range&&r482SafeSquare(q,host,map,world,forbidden)&&lineOfSight(map,e,q,range,host));
        markAttackAnimation(e,"melee",440);
        for(const p of players||[])if(valid(p)&&cells.some(q=>q.x===p.x&&q.y===p.y))hooks.melee?.(e,p,k==="cofferMimic"?2:1);
      }
      return true;
    }
    if(k==="boneHound"){
      e.r482ScentProbeMs=Math.max(0,(Number(e.r482ScentProbeMs)||0)-dt);
      // Probe scent at most every 450 simulation ms, and on a movement
      // decision. This is bounded local BFS, not global omniscient pursuit.
      let target=(players||[]).find(p=>String(p.id)===e.r482ScentTarget&&valid(p)&&p.maxHealth>0&&p.health/p.maxHealth<=.6&&man(e,p)<=7&&!smokeConceals(e,p));
      let route=null;
      const forbidden=window.CCGSystems?.lootForbiddenCells?.(host,host?.weightBridge,false)||new Set();
      if(e.r482ScentProbeMs<=0||e.moveCooldown<=0){
        const pick=r482HoundTarget(e,seen,players,host,map,world,forbidden);target=pick.p;route=pick.route;e.r482ScentTarget=pick.scent?String(target.id):null;e.r482ScentProbeMs=450;
        if(pick.scent&&!e.r482ScentWarned){e.r482ScentWarned=true;hooks.notice?.("<strong>BONE HOUND — ON THE SCENT!</strong> It follows wounded adventurers through explored passages.","alert",e)}
      }else if(!target){e.r482ScentTarget=null;target=seen}
      if(!valid(target)||(!e.r482ScentTarget&&man(e,target)>8))return false;
      if(man(e,target)===1&&e.attackCooldown<=0&&r482SafeSquare(target,host,map,world,forbidden)&&lineOfSight(map,e,target,1,host)){
        e.r482Origin={x:e.x,y:e.y};e.r482Cells=[{x:target.x,y:target.y}];e.r482WindupDuration=950;e.r482WindupMs=950;e.facing=shotDirection(e,target);e.aiState="chase";e.moveCooldown=950;
        markAttackAnimation(e,"melee",950);hooks.notice?.("<strong>BONE HOUND — BITE!</strong> Dodge its marked strike.","alert",e);return true;
      }
      if(e.moveCooldown>0)return true;
      if(!route)route=r482HoundPath(e,target,host,map,world,forbidden);
      if(route&&man(e,route.first)===1&&!occupiedByPlayer(route.first.x,route.first.y)){
        const q=route.first;e.facing={x:q.x-e.x,y:q.y-e.y};e.x=q.x;e.y=q.y;e.aiState="chase";e.moveCooldown=e.r482ScentTarget?480:620;return true;
      }
      e.moveCooldown=620;return true;
    }
    if(!valid(seen)||room<0||W.roomAt(world,seen.x,seen.y)!==room||e.attackCooldown>0)return false;
    const forbidden=window.CCGSystems?.lootForbiddenCells?.(host)||new Set(),dx=seen.x-e.x,dy=seen.y-e.y;
    if((dx&&dy)||(!dx&&!dy))return false;
    const d={x:Math.sign(dx),y:Math.sign(dy)},range=k==="cofferMimic"?2:5;
    if(man(e,seen)>range)return false;
    const lane=r482Lane(e,d,room,host,map,world,forbidden,range);if(!lane.some(q=>q.x===seen.x&&q.y===seen.y))return false;
    const cells=k==="cofferMimic"?[{x:seen.x,y:seen.y}]:lane;
    e.r482Origin={x:e.x,y:e.y};e.r482Cells=cells;e.r482Dir=d;e.r482WindupDuration=k==="cofferMimic"?1250:1200;e.r482WindupMs=e.r482WindupDuration;
    if(k==="shellbackBeetle")e.r482ShellOpenMs=e.r482WindupMs+1500;
    e.aiState="chase";e.facing=d;e.coverTarget=null;e.flankTarget=null;e.moveCooldown=e.r482WindupMs;
    markAttackAnimation(e,k==="cofferMimic"?"melee":"ranged",e.r482WindupMs);
    hooks.notice?.(k==="cofferMimic"?"<strong>COFFER MIMIC — SNAP!</strong> Move off the marked tile.":"<strong>SHELLBACK — SHELL OPEN!</strong> Dodge its acid shot or strike while exposed. Melee and fire bypass its shell.","alert",e);return true;
  }
  // R483: original standard species. Feeding is a single, interruptible
  // recovery from an already defeated ordinary creature, never a loot action.
  // The idol's cross and the scorpion's sting commit to safe marked squares.
  function r483Clear(e){
    e.r483WindupMs=0;e.r483Origin=null;e.r483Cells=null;e.r483FeedId=null;e.r483Dir=null;
  }
  function r483Same(q,v){return q&&v&&q.x===v.x&&q.y===v.y}
  function r483Corpse(e,c,room,host,map,world,forbidden){
    return c&&c!==e&&c.alive===false&&c.hp===0&&!c.r483FedOn&&
      r299Ordinary({...c,alive:true})&&!c.r115TrialTarget&&
      ["spider","hunter","scout","ambusher","ranger","cook","charger","caveToad","bloodLeech","boneHound","carrionRat","copperScorpion","graveMoth"].includes(c.kind)&&
      r481SafeCell(c,room,host,map,world,forbidden)&&man(e,c)===1&&lineOfSight(map,e,c,1,host);
  }
  function r483Cross(e,room,host,map,world,forbidden){
    return DIRS.flatMap(([x,y])=>r482Lane(e,{x,y},room,host,map,world,forbidden,3));
  }
  function r483SpeciesStep(e,seen,players,dt,host,map,hooks,world){
    const k=kind(e);if(!r299Ordinary(e)||e.r115TrialTarget||!["carrionRat","stormIdol","copperScorpion"].includes(k))return false;
    const room=W.roomAt(world,e.x,e.y);
    const valid=p=>p?.health>0&&room>=0&&W.roomAt(world,p.x,p.y)===room&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y);
    if(room<0||window.CCGSystems?.inSanctuary?.(world,e.x,e.y)){r483Clear(e);return false}
    const forbiddenCells=()=>window.CCGSystems?.lootForbiddenCells?.(host,host?.weightBridge,true)||new Set();
    if(e.r483WindupMs>0){
      e.r483WindupMs=Math.max(0,e.r483WindupMs-dt);if(e.r483WindupMs>0)return true;
      const origin=e.r483Origin,marked=e.r483Cells||[],feedId=e.r483FeedId,d=e.r483Dir;r483Clear(e);
      e.attackCooldown=k==="stormIdol"?3400:k==="copperScorpion"?2350:1500;e.moveCooldown=k==="copperScorpion"?800:600;
      if(!r483Same(e,origin))return true;
      const forbidden=forbiddenCells();
      if(k==="carrionRat"&&feedId){
        const c=(host.enemies||[]).find(v=>v.id===feedId);
        if(!e.r483Fed&&e.hp<e.maxHp&&r483Corpse(e,c,room,host,map,world,forbidden)&&marked.some(q=>r483Same(q,c))){
          c.r483FedOn=true;e.r483Fed=true;e.hp=Math.min(e.maxHp,e.hp+2);e.hpBarMs=2200;
          hooks.notice?.("<strong>CARRION RAT — RECOVERED!</strong> The rat recovered up to 2 health from a fallen creature.","search",e);
        }
        return true;
      }
      const legal=k==="stormIdol"?r483Cross(e,room,host,map,world,forbidden):k==="copperScorpion"?r482Lane(e,d,room,host,map,world,forbidden,2):r481SafeNeighbours(e,room,host,map,world,forbidden);
      const cells=legal.filter(q=>marked.some(v=>r483Same(q,v)));
      markAttackAnimation(e,k==="stormIdol"?"cast":"melee",450);
      for(const p of players||[])if(valid(p)&&cells.some(q=>r483Same(q,p)))hooks.melee?.(e,p,k==="stormIdol"?2:k==="copperScorpion"?2:1);
      // Retreat exactly one cardinal tile *away from* the original sting,
      // only if the destination is still safe and not occupied.
      if(k==="copperScorpion"&&d&&Number.isInteger(d.x)&&Number.isInteger(d.y)&&Math.abs(d.x)+Math.abs(d.y)===1){
        const q={x:e.x-d.x,y:e.y-d.y};
        if(r481SafeCell(q,room,host,map,world,forbidden)&&passable(e,host,map,q.x,q.y,world)){e.x=q.x;e.y=q.y}
      }
      return true;
    }
    if(e.attackCooldown>0||(!valid(seen)&&k!=="carrionRat"))return false;
    const forbidden=forbiddenCells();
    let cells=[],feedId=null,d=null,ms=0,notice="";
    if(k==="carrionRat"){
      if(!e.r483Fed&&e.hp>0&&e.maxHp-e.hp>=2&&roomEntered(host,room)){
        const corpse=(host.enemies||[]).filter(c=>r483Corpse(e,c,room,host,map,world,forbidden)).sort((a,b)=>String(a.id).localeCompare(String(b.id)))[0];
        if(corpse){feedId=corpse.id;cells=[{x:corpse.x,y:corpse.y}];ms=1500;notice="CARRION RAT — FEEDING!";d=shotDirection(e,corpse)}
      }
      if(!feedId){
        if(!valid(seen)||man(e,seen)!==1||!r481SafeCell(seen,room,host,map,world,forbidden))return false;
        cells=[{x:seen.x,y:seen.y}];ms=900;notice="CARRION RAT — BITE!";d=shotDirection(e,seen);
      }
    }else if(k==="stormIdol"){
      if(!valid(seen))return false;
      cells=r483Cross(e,room,host,map,world,forbidden);
      const target=(players||[]).filter(p=>valid(p)&&!smokeConceals(e,p)&&cells.some(q=>r483Same(q,p))).sort((a,b)=>man(e,a)-man(e,b)||String(a.id).localeCompare(String(b.id)))[0];
      if(!target)return false;
      ms=1650;notice="STORM IDOL — LIGHTNING CROSS!";d=shotDirection(e,target);
    }else{
      if(!valid(seen))return false;
      d=shotDirection(e,seen);cells=r482Lane(e,d,room,host,map,world,forbidden,2);if(!cells.some(q=>r483Same(q,seen)))return false;
      ms=1150;notice="COPPER SCORPION — STING!";
    }
    e.r483Origin={x:e.x,y:e.y};e.r483Cells=cells;e.r483FeedId=feedId;e.r483Dir=d;
    e.r483WindupMs=ms;e.r483WindupDuration=ms;e.moveCooldown=ms;e.aiState="chase";e.facing=d;e.coverTarget=null;e.flankTarget=null;
    markAttackAnimation(e,k==="stormIdol"?"cast":"melee",ms);
    hooks.notice?.("<strong>"+notice+"</strong> "+(feedId?"Interrupt its recovery before it finishes.":"Leave the marked tiles or interrupt the attack."),"alert",e);
    return true;
  }
  // R484: finite support, bounded energy loss, and a cardinal dash that
  // leaves fire only on its actually vacated cells. All damage remains in the
  // authoritative hooks; no new entities, trap budget, or reward accounting.
  function r484ClearWindup(e){
    e.r484WindupMs=0;e.r484Origin=null;e.r484Cells=null;e.r484WardTargets=null;e.r484Dir=null;e.r492FrostCenter=null;e.r492FrostPhase=null;e.r492LanternTarget=null;
  }
  function r484ClearTrail(e){e.r484TrailMs=0;e.r484TrailCells=null;e.r484TrailRoom=null;e.r484HitIds=null}
  function r484WardEligible(e,a,room,host,map,world,forbidden){
    return a&&a!==e&&r299Ordinary(a)&&!a.r115TrialTarget&&!a.r484WardGranted&&a.kind!=="wardingAcolyte"&&a.hp>0&&!(Number(a.armor)>0)&&man(e,a)<=4&&
      r481SafeCell(a,room,host,map,world,forbidden)&&lineOfSight(map,e,a,4,host);
  }
  function r484TrailTick(e,players,dt,host,map,hooks,world){
    if(!(e.r484TrailMs>0))return;
    e.r484TrailMs=Math.max(0,e.r484TrailMs-dt);
    if(!r299Ordinary(e)||e.kind!=="ashSalamander"||e.r115TrialTarget||!e.r484TrailMs||window.CCGSystems?.inSanctuary?.(world,e.x,e.y)){r484ClearTrail(e);return}
    const forbidden=window.CCGSystems?.lootForbiddenCells?.(host,host?.weightBridge,true)||new Set();
    e.r484TrailCells=(e.r484TrailCells||[]).filter(q=>r481SafeCell(q,e.r484TrailRoom,host,map,world,forbidden));
    e.r484HitIds=Array.isArray(e.r484HitIds)?e.r484HitIds:[];
    for(const p of players||[]){
      const id=String(p?.id||"");
      if(!id||p.health<=0||e.r484HitIds.includes(id)||!e.r484TrailCells.some(q=>r483Same(q,p)))continue;
      e.r484HitIds.push(id);hooks.melee?.(e,p,1);
    }
  }
  // Fixed two-stage frost cage: spokes first, then a separately marked centre.
  function r492FrostCells(e,center,phase,room,host,map,world,forbidden){
    if(!center||r483Same(e,center)||man(e,center)>4||!r481SafeCell(center,room,host,map,world,forbidden)||!lineOfSight(map,e,center,4,host))return [];
    const cells=phase==="core"?[center]:DIRS.map(([dx,dy])=>({x:center.x+dx,y:center.y+dy}));
    return cells.filter(q=>!r483Same(e,q)&&r481SafeCell(q,room,host,map,world,forbidden)&&lineOfSight(map,e,q,5,host));
  }
  function r484SpeciesStep(e,seen,players,dt,host,map,hooks,world){
    const k=kind(e);if(!r299Ordinary(e)||e.r115TrialTarget||!["runeSiphon","wardingAcolyte","ashSalamander","frostWeaver","lanternRevenant"].includes(k))return false;
    const room=W.roomAt(world,e.x,e.y),valid=p=>p?.health>0&&room>=0&&W.roomAt(world,p.x,p.y)===room&&!window.CCGSystems?.inSanctuary?.(world,p.x,p.y);
    if(room<0||window.CCGSystems?.inSanctuary?.(world,e.x,e.y)){r484ClearWindup(e);return false}
    const forbiddenCells=()=>window.CCGSystems?.lootForbiddenCells?.(host,host?.weightBridge,true)||new Set();
    if(e.r484WindupMs>0){
      e.r484WindupMs=Math.max(0,e.r484WindupMs-dt);if(e.r484WindupMs>0)return true;
      const origin=e.r484Origin,marked=e.r484Cells||[],wards=e.r484WardTargets,d=e.r484Dir,center=e.r492FrostCenter,phase=e.r492FrostPhase,lanternTarget=e.r492LanternTarget;r484ClearWindup(e);
      e.attackCooldown=k==="wardingAcolyte"?2600:k==="ashSalamander"||k==="frostWeaver"?3100:k==="lanternRevenant"?3500:2300;e.moveCooldown=650;
      if(!r483Same(e,origin))return true;
      const forbidden=forbiddenCells();
      if(k==="lanternRevenant"){
        // A lantern tether is bound to one warned player and one fixed tile.
        // It cannot transfer to a second player, track movement or fire through a new obstruction.
        const p=(players||[]).find(v=>String(v?.id||"")===lanternTarget);
        if(valid(p)&&Number.isFinite(p.torchMs)&&p.torchMs>5000&&marked.some(q=>r483Same(q,p))&&r482Lane(e,d,room,host,map,world,forbidden,4).some(q=>r483Same(q,p))){
          markAttackAnimation(e,"cast",500);hooks.lanternDrain?.(e,p,1);
        }
        return true;
      }
      if(k==="frostWeaver"){
        if(phase!=="ring"&&phase!=="core")return true;
        const legal=r492FrostCells(e,center,phase,room,host,map,world,forbidden),cells=legal.filter(q=>marked.some(v=>r483Same(v,q)));
        markAttackAnimation(e,"cast",400);
        for(const p of players||[])if(valid(p)&&cells.some(q=>r483Same(q,p)))hooks.melee?.(e,p,1);
        if(phase==="ring"&&r299Ordinary(e)&&!e.hitStunMs&&r492FrostCells(e,center,"core",room,host,map,world,forbidden).length===1){
          e.r484Origin={x:e.x,y:e.y};e.r484Cells=[{x:center.x,y:center.y}];e.r492FrostCenter=center;e.r492FrostPhase="core";
          e.r484WindupDuration=1200;e.r484WindupMs=1200;e.moveCooldown=1200;markAttackAnimation(e,"cast",1200);
          hooks.notice?.("<strong>FROST WEAVER — CENTRE FRACTURE!</strong> The outer ice has broken; leave the marked centre.","alert",e);
        }
        return true;
      }
      if(k==="wardingAcolyte"&&Array.isArray(wards)){
        let n=0;
        for(const target of wards.slice(0,2)){
          const a=(host.enemies||[]).find(v=>v.id===target.id);
          if(!r484WardEligible(e,a,room,host,map,world,forbidden)||!r483Same(a,target)||!marked.some(q=>r483Same(q,a)))continue;
          a.r484WardGranted=true;a.armor=1;a.maxArmor=Math.max(1,Number(a.maxArmor)||0);a.hpBarMs=2300;n++;
        }
        // One successful casting per acolyte and one shield per recipient.
        if(n){e.r484WardSpent=true;hooks.notice?.("<strong>WARDING ACOLYTE — PROTECTED!</strong> "+n+" nearby monster"+(n===1?" has":"s have")+" gained one armour point.","heal",e)}
        return true;
      }
      if(k==="ashSalamander"){
        const lane=r482Lane(e,d,room,host,map,world,forbidden,3),trail=[],hitIds=[];
        for(let i=0;i<lane.length;i++){
          const q=lane[i];if(!r483Same(q,marked[i+1]))break;
          if(!passable(e,host,map,q.x,q.y,world,true))break;
          const p=(players||[]).find(p=>valid(p)&&r483Same(p,q));
          if(p){hitIds.push(String(p.id));hooks.melee?.(e,p,2);break}
          if(!r481SafeCell(e,room,host,map,world,forbidden))break;
          trail.push({x:e.x,y:e.y});e.x=q.x;e.y=q.y;
        }
        // No fire where it didn't move, no damage beyond the original route.
        if(trail.length){e.r484TrailCells=trail;e.r484TrailRoom=room;e.r484TrailDuration=1700;e.r484TrailMs=1700;e.r484HitIds=hitIds;r484TrailTick(e,players,0,host,map,hooks,world)}
        markAttackAnimation(e,"charge-melee",450);return true;
      }
      const legal=k==="runeSiphon"?r482Lane(e,d,room,host,map,world,forbidden,3):r481SafeNeighbours(e,room,host,map,world,forbidden);
      const cells=legal.filter(q=>marked.some(v=>r483Same(q,v)));
      markAttackAnimation(e,k==="runeSiphon"?"cast":"melee",450);
      for(const p of players||[])if(valid(p)&&cells.some(q=>r483Same(q,p))){
        if(k==="runeSiphon")hooks.siphon?.(e,p,1);
        else hooks.melee?.(e,p,1);
      }
      return true;
    }
    if(e.attackCooldown>0||!valid(seen))return false;
    const forbidden=forbiddenCells();
    let cells=[],targets=null,d=shotDirection(e,seen),ms=0,notice="";
    if(k==="wardingAcolyte"){
      if(!e.r484WardSpent){
        targets=(host.enemies||[]).filter(a=>r484WardEligible(e,a,room,host,map,world,forbidden)).sort((a,b)=>man(e,a)-man(e,b)||String(a.id).localeCompare(String(b.id))).slice(0,2).map(a=>({id:a.id,x:a.x,y:a.y}));
        if(targets.length){cells=targets.map(({x,y})=>({x,y}));ms=1500;notice="WARDING ACOLYTE — WARD SPELL!"}
        else targets=null;
      }
      if(!targets){
        if(man(e,seen)!==1||!r481SafeCell(seen,room,host,map,world,forbidden))return false;
        cells=[{x:seen.x,y:seen.y}];ms=1100;notice="WARDING ACOLYTE — STAFF STRIKE!";
      }
    }else if(k==="lanternRevenant"){
      // Prefer a lit target in a legal cardinal lane, even when an unlit player is closer.
      const target=(players||[]).filter(p=>valid(p)&&String(p.id||"")&&Number.isFinite(p.torchMs)&&p.torchMs>5000&&!smokeConceals(e,p)&&r482Lane(e,shotDirection(e,p),room,host,map,world,forbidden,4).some(q=>r483Same(q,p))).sort((a,b)=>man(e,a)-man(e,b)||String(a.id).localeCompare(String(b.id)))[0];
      if(!target)return false;
      d=shotDirection(e,target);cells=[{x:target.x,y:target.y}];e.r492LanternTarget=String(target.id);
      ms=1600;notice="LANTERN REVENANT — LIGHT TETHER!";
    }else if(k==="frostWeaver"){
      const center={x:seen.x,y:seen.y};cells=r492FrostCells(e,center,"ring",room,host,map,world,forbidden);
      if(cells.length<2)return false;
      e.r492FrostCenter=center;e.r492FrostPhase="ring";ms=1500;notice="FROST WEAVER — ICE CAGE!";
    }else{
      const lane=r482Lane(e,d,room,host,map,world,forbidden,3);
      if(!lane.some(q=>r483Same(q,seen)))return false;
      if(k==="runeSiphon"){
        // Only the originally targeted tile conducts the discharge; earlier
        // lane cells are checked for obstruction, but never take damage.
        cells=[{x:seen.x,y:seen.y}];ms=1300;notice="RUNE SIPHON — ENERGY DRAIN!";
      }else{
        // The origin is marked too, because it can become a burning tile.
        if(!r481SafeCell(e,room,host,map,world,forbidden))return false;
        cells=[{x:e.x,y:e.y},...lane];ms=1450;notice="ASH SALAMANDER — BURNING DASH!";
      }
    }
    e.r484Origin={x:e.x,y:e.y};e.r484Cells=cells;e.r484WardTargets=targets;e.r484Dir=d;
    e.r484WindupDuration=ms;e.r484WindupMs=ms;e.moveCooldown=ms;e.aiState="chase";e.facing=d;e.coverTarget=null;e.flankTarget=null;
    markAttackAnimation(e,k==="ashSalamander"?"melee":"cast",ms);
    hooks.notice?.("<strong>"+notice+"</strong> "+(targets?"Interrupt the spell before the allies are protected.":k==="frostWeaver"?"The centre is safe until the outer ice breaks. Watch for the second warning.":k==="lanternRevenant"?"Break the tether by leaving the marked tile or interrupting the caster.":"Leave the marked tiles or interrupt the attack."),"alert",e);
    return true;
  }
  // Iron Bellkeeper: rooted optional miniboss with a frozen, alternating
  // cardinal/diagonal shockwave. Every marked tile remains dodgeable.
  function r492BellCells(e,pattern,host,map,world){
    const room=W.roomAt(world,e.x,e.y),forbidden=window.CCGSystems?.lootForbiddenCells?.(host)||new Set(),cells=[];
    if(room!==e.r492BellRoom||!r481SafeCell(e,room,host,map,world,forbidden))return cells;
    const dirs=pattern==="diagonal"?[[1,1],[-1,1],[1,-1],[-1,-1]]:DIRS;
    for(const [dx,dy] of dirs)for(let n=1;n<=3;n++){
      const q={x:e.x+dx*n,y:e.y+dy*n};
      if(!r481SafeCell(q,room,host,map,world,forbidden)||!lineOfSight(map,e,q,5,host))break;
      if(dx&&dy&&(!r481SafeCell({x:q.x-dx,y:q.y},room,host,map,world,forbidden)||!r481SafeCell({x:q.x,y:q.y-dy},room,host,map,world,forbidden)))break;
      cells.push(q);
    }
    return cells;
  }
  function r492BellkeeperStep(e,seen,players,dt,host,map,hooks,world){
    if(e.r484WindupMs>0){
      e.r484WindupMs=Math.max(0,e.r484WindupMs-dt);if(e.r484WindupMs>0)return true;
      const origin=e.r484Origin,marked=e.r484Cells||[],pattern=e.r492BellPattern;
      r484ClearWindup(e);e.attackCooldown=2700;
      if(!r483Same(e,origin))return true;
      const legal=r492BellCells(e,pattern,host,map,world);
      markAttackAnimation(e,"melee",450);
      for(const p of players||[])if(p.health>0&&marked.some(q=>r483Same(q,p))&&legal.some(q=>r483Same(q,p)))hooks.melee?.(e,p,2);
      return true;
    }
    if(e.attackCooldown>0||!seen||W.roomAt(world,seen.x,seen.y)!==e.r492BellRoom)return false;
    const next=e.r492BellPattern==="cardinal"?"diagonal":"cardinal",other=next==="cardinal"?"diagonal":"cardinal";
    let pattern=next,cells=r492BellCells(e,pattern,host,map,world);
    if(!cells.some(q=>r483Same(q,seen))){pattern=other;cells=r492BellCells(e,pattern,host,map,world);}
    if(!cells.some(q=>r483Same(q,seen)))return false;
    e.r492BellPattern=pattern;e.r484Origin={x:e.x,y:e.y};e.r484Cells=cells;e.r484WindupMs=e.r484WindupDuration=1800;
    e.aiState="chase";e.facing=shotDirection(e,seen);markAttackAnimation(e,"melee",1800);
    hooks.notice?.("<strong>IRON BELLKEEPER — "+(pattern==="cardinal"?"BELL CROSS":"DIAGONAL SHOCKWAVE")+"!</strong> Leave the marked tiles or interrupt the strike.","alert",e);
    return true;
  }
  // Ashen Duelist: room-bound pursuit, a warned three-tile thrust, then
  // a single safe retreat and recovery. No tracking a dodging player.
  function r492DuelistStep(e,seen,players,dt,host,map,hooks,world){
    const winding=e.r484WindupMs>0;
    if(winding){e.r484WindupMs=Math.max(0,e.r484WindupMs-dt);if(e.r484WindupMs>0)return true;}
    else if(!seen||seen.health<=0||(e.attackCooldown>0&&e.moveCooldown>0))return false;
    const room=e.r492DuelRoom,forbidden=window.CCGSystems?.lootForbiddenCells?.(host)||new Set();
    const safe=q=>r481SafeCell(q,room,host,map,world,forbidden);
    const move=q=>safe(q)&&passable(e,host,map,q.x,q.y,world);
    const lane=d=>{const cells=[];for(const q of r482Lane(e,d,room,host,map,world,forbidden,3)){if(occupied(host,q.x,q.y,e))break;cells.push(q)}return cells};
    if(winding){
      const origin=e.r484Origin,marked=e.r484Cells||[],d=e.r484Dir;r484ClearWindup(e);
      e.attackCooldown=2200;e.moveCooldown=2200;
      if(!r483Same(e,origin)||!safe(e)||!d)return true;
      for(const q of lane(d)){
        if(!marked.some(v=>r483Same(v,q)))break;
        const p=(players||[]).find(p=>p.health>0&&r483Same(p,q));
        if(p){hooks.melee?.(e,p,2);break;}
      }
      markAttackAnimation(e,"melee",450);
      const back={x:e.x-d.x,y:e.y-d.y};
      if(move(back)){e.x=back.x;e.y=back.y}
      return true;
    }
    if(!safe(e)||!seen||seen.health<=0||!safe(seen))return false;
    if(e.attackCooldown<=0&&(e.x===seen.x||e.y===seen.y)){
      const d={x:Math.sign(seen.x-e.x),y:Math.sign(seen.y-e.y)},cells=lane(d);
      if(cells.some(q=>r483Same(q,seen))){
        e.r484Origin={x:e.x,y:e.y};e.r484Dir=d;e.r484Cells=cells;e.r484WindupMs=e.r484WindupDuration=1450;
        e.aiState="chase";e.facing=d;markAttackAnimation(e,"melee",1450);
        hooks.notice?.("<strong>ASHEN DUELIST — PIERCING THRUST!</strong> Sidestep the marked line, then strike during recovery.","alert",e);
        return true;
      }
    }
    if(e.moveCooldown>0)return false;
    const options=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,dx,dy})).filter(q=>move(q)&&man(q,seen)<man(e,seen)).sort((a,b)=>man(a,seen)-man(b,seen));
    if(!options.length){e.moveCooldown=650;return false}
    const q=options[0];e.x=q.x;e.y=q.y;e.facing={x:q.dx,y:q.dy};e.aiState="chase";e.moveCooldown=650;return true;
  }
  // All five encounters submit floor coordinates to the same warning,
  // escape and impact checks. A second pulse uses the original cast only.
  function r502Cast(type,e,seen,d,radius,mark){
    const at=(forward,side)=>({x:e.x+d.x*forward-d.y*side,y:e.y+d.y*forward+d.x*side});
    const cells=[];
    if(type==="emberback"&&radius<=2){
      cells.push({x:seen.x,y:seen.y});
      for(const x of [-1,1])for(const y of [-1,1])cells.push({x:seen.x+x,y:seen.y+y});
      return mark(cells,d,2050,false,"Hot cracks! Take one straight step.");
    }
    if(type==="glasswing"&&radius<=3){
      // Two curtains at equal distances on opposite sides of the moth.
      for(const n of [-radius,radius])for(let k=-3;k<=3;k++)cells.push(at(n,k));
      return mark(cells,d,1850,false,"Mirror wings! Step out of the two bright bands.");
    }
    if(type==="marshal"&&radius<=4&&(seen.x===e.x||seen.y===e.y)){
      for(let i=1;i<=4;i++)cells.push(at(i,0));
      return mark(cells,d,1750,false,"Chain cast! Sidestep, then watch the sides.");
    }
    if(type==="oracle"&&radius<=2){
      const parity=(seen.x+seen.y)%2;
      for(let y=e.y-2;y<=e.y+2;y++)for(let x=e.x-2;x<=e.x+2;x++){
        if((x+y)%2===parity)cells.push({x,y});
      }
      return mark(cells,d,1900,false,"Marsh hex! Step onto an unmarked square.");
    }
    if(type==="stormhart"&&radius<=3){
      for(const k of [-2,0,2])cells.push({x:seen.x-d.y*k,y:seen.y+d.x*k});
      return mark(cells,d,1700,false,"Forked lightning! Watch for a second flash.");
    }
    return false;
  }
  function r502Aftershock(type,marked,dir,mark){
    const cells=[];
    for(const q of marked){
      // Flanks of the chain, or the four neighbours of each lightning strike.
      const offsets=type==="marshal"?[[dir.y,-dir.x],[-dir.y,dir.x]]:DIRS;
      for(const [dx,dy] of offsets){
        const cell={x:q.x+dx,y:q.y+dy};
        if(!cells.some(other=>r483Same(other,cell)))cells.push(cell);
      }
    }
    mark(cells,dir,1550,true,type==="marshal"?"Chains snap back! The centre lane is clear.":"Lightning spreads! The first tiles are clear.");
  }
  // A cast owns a fixed set of tiles. Recheck its path at impact so a new
  // obstacle can cancel damage but cannot cause a cast to follow a player.
  function r500ChampionStep(e,seen,players,dt,host,map,hooks,world){
    const winding=e.r484WindupMs>0;
    if(winding){
      e.r484WindupMs=Math.max(0,e.r484WindupMs-dt);
      if(e.r484WindupMs>0)return true;
    }else if(!seen||(e.attackCooldown>0&&e.moveCooldown>0))return false;
    const type=e.r500Miniboss,room=e.r500Room;
    const forbidden=window.CCGSystems.lootForbiddenCells(host);
    const safe=q=>r481SafeCell(q,room,host,map,world,forbidden);
    const open=q=>safe(q)&&!occupied(host,q.x,q.y,e)&&!r483Same(e,q);
    const clear=q=>{
      const dx=q.x-e.x,dy=q.y-e.y,n=Math.max(Math.abs(dx),Math.abs(dy));
      if(n<1||n>5)return false;
      let prev=e;
      for(let i=1;i<=n;i++){
        const t={x:e.x+Math.round(dx*i/n),y:e.y+Math.round(dy*i/n)};
        if(!open(t))return false;
        if(prev.x!==t.x&&prev.y!==t.y&&(!open({x:t.x,y:prev.y})||!open({x:prev.x,y:t.y})))return false;
        prev=t;
      }
      return true;
    };
    const fan=(d,reach=2)=>{
      const tiles=[];
      for(let i=1;i<=reach;i++)for(let side=-i;side<=i;side++){
        tiles.push({x:e.x+d.x*i-d.y*side,y:e.y+d.y*i+d.x*side});
      }
      return tiles;
    };
    const mark=(tiles,d,ms,part,tip)=>{
      const cells=tiles.filter(clear);
      const covers=p=>cells.some(q=>r483Same(p,q));
      if(!cells.length||(!part&&!covers(seen)))return false;
      // Never require a diagonal dodge or a step into a trap or door.
      for(const p of players)if(p.health>0&&covers(p)){
        if(!DIRS.some(([dx,dy])=>{
          const q={x:p.x+dx,y:p.y+dy};
          return open(q)&&!covers(q)&&!occupiedByPlayer(q.x,q.y);
        }))return false;
      }
      e.r484Origin={x:e.x,y:e.y};e.r484Cells=cells;e.r484Dir=d;e.r500Return=part;
      e.r484WindupMs=e.r484WindupDuration=ms;e.aiState="chase";e.facing=d;
      markAttackAnimation(e,type==="reaper"?"melee":"cast",ms);
      hooks.notice?.("<strong>"+e.championName.toUpperCase()+"</strong> "+tip,"alert",e);
      return true;
    };
    if(winding){
      const origin=e.r484Origin,marked=e.r484Cells||[],dir=e.r484Dir,second=e.r500Return;
      r484ClearWindup(e);
      e.moveCooldown=e.attackCooldown=type==="briar"?2100:2600;
      if(!r483Same(e,origin)||!safe(e)||!dir)return true;
      for(const p of players)if(p.health>0&&marked.some(q=>r483Same(q,p))&&clear(p))hooks.melee?.(e,p,type==="briar"||type==="emberback"||type==="glasswing"?1:2);
      if((type==="reaper"||type==="marshal"||type==="stormhart")&&!second&&e.alive&&players.some(p=>p.health>0&&W.roomAt(world,p.x,p.y)===room)){
        if(type==="reaper"){
          const next={x:-dir.y,y:dir.x};
          mark(fan(next),next,1350,true,"Second sweep! Get clear of the new arc.");
        }else r502Aftershock(type,marked,dir,mark);
      }
      return true;
    }
    if(!safe(e)||!safe(seen))return false;
    const dx=seen.x-e.x,dy=seen.y-e.y,radius=Math.max(Math.abs(dx),Math.abs(dy));
    const d=Math.abs(dx)>=Math.abs(dy)?{x:Math.sign(dx),y:0}:{x:0,y:Math.sign(dy)};
    if(e.attackCooldown<=0&&clear(seen)){
      if(r502Cast(type,e,seen,d,radius,mark))return true;
      if(type==="briar"&&radius<=4){
        const row=[-1,0,1].map(i=>({x:seen.x+d.y*i,y:seen.y-d.x*i}));
        if(mark(row,d,1800,false,"Thorns! Step off the marked row."))return true;
      }else if(type==="tide"&&radius<=3){
        const ring=[];
        for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
          if(Math.max(Math.abs(i),Math.abs(j))===radius)ring.push({x:e.x+i,y:e.y+j});
        }
        if(mark(ring,d,1950,false,"The tide rises! Move inside or outside the ring."))return true;
      }else if(type==="reaper"&&radius<=2){
        // A close sweep leaves a one-step retreat after pursuit.
        if(mark(fan(d,radius),d,1650,false,"Two sweeps! Dodge the first arc and watch for the turn."))return true;
      }
    }
    if(e.moveCooldown>0)return false;
    // Ranged casters hold their distance. The marshal closes until the
    // target is lined up, while the tortoise advances slowly between cracks.
    e.moveCooldown=type==="reaper"?520:type==="emberback"?1100:type==="marshal"?660:810;
    if((type==="glasswing"||type==="stormhart")&&radius<=3&&e.attackCooldown>0)return false;
    if(type==="oracle"&&radius<=2&&e.attackCooldown>0)return false;
    const step=DIRS.map(([x,y])=>({x:e.x+x,y:e.y+y})).filter(q=>open(q)&&passable(e,host,map,q.x,q.y,world)&&man(q,seen)<man(e,seen))
      .sort((a,b)=>dist(a,seen)-dist(b,seen))[0];
    if(!step)return false;
    e.facing={x:step.x-e.x,y:step.y-e.y};e.x=step.x;e.y=step.y;e.aiState="chase";return true;
  }
  function stepOne(e,host,map,players,dt,hooks,world){
    if(!e.alive)return false;if(e.kind==="shellbackBeetle")e.r482ShellOpenMs=Math.max(0,(Number(e.r482ShellOpenMs)||0)-dt);e.r335RallyMs=Math.max(0,(Number(e.r335RallyMs)||0)-dt);e.attackCooldown-=dt;e.chargeCooldown=(e.chargeCooldown||0)-dt;e.moveCooldown-=dt;e.tacticalDecisionMs=(e.tacticalDecisionMs||0)-dt;e.tacticalHoldMs=Math.max(0,(e.tacticalHoldMs||0)-dt);e.meleeSwingMs=Math.max(0,(e.meleeSwingMs||0)-dt);if(e.flash>0)e.flash=Math.max(0,e.flash-dt);
    const r484TrailWasActive=e.r484TrailMs>0;if(r484TrailWasActive)r484TrailTick(e,players,dt,host,map,hooks,world);
    const r481CloudWasActive=e.r481CloudMs>0;if(r481CloudWasActive)r481CloudTick(e,players,dt,host,map,hooks,world);
    if((e.hitStunMs||0)>0){if(e.r484WindupMs>0){r484ClearWindup(e);e.attackCooldown=Math.max(e.attackCooldown,1400)}if(e.r483WindupMs>0){r483Clear(e);e.attackCooldown=Math.max(e.attackCooldown,1300)}if(r299Ordinary(e)&&e.kind==="cofferMimic"){e.r482MimicAwake=true;e.r482WakeMs=0}if(e.r482WindupMs>0){r482ClearWindup(e);e.attackCooldown=Math.max(e.attackCooldown,1200);if(e.kind==="shellbackBeetle")e.r482ShellOpenMs=Math.max(e.r482ShellOpenMs||0,1500)}if(e.r481WindupMs>0){r481ClearWarning(e);e.attackCooldown=Math.max(e.attackCooldown,1200)}if(e.r480WindupMs>0){r480ClearWindup(e);e.attackCooldown=Math.max(e.attackCooldown,1200)}if(e.r402ChargeDir){e.r402ChargeDir=null;e.chargeTarget=null;e.chargeTelegraphMs=0;e.chargeCooldown=Math.max(Number(e.chargeCooldown)||0,1100)}if(e.r343HealMs>0){e.r343HealMs=0;e.r343HealIds=null;e.healCooldown=2600}if(e.r337AimMs>0){e.r337AimMs=0;e.r337AimDir=null;e.attackCooldown=Math.max(e.attackCooldown,1100)}if(e.r334AlarmMs>0){e.r334AlarmMs=0;e.r334AlarmCooldown=2400}if(e.r327BlinkMs>0){e.r327BlinkMs=0;e.r327BlinkTarget=null;e.r327BlinkCooldown=2600}if(e.r320FuseMs>0){e.r320FuseMs=0;e.r320Target=null;e.r320Cells=null;e.attackCooldown=Math.max(e.attackCooldown,1100)}if(e.r306SweepMs>0){e.r306SweepMs=0;e.r306SweepDir=null;e.attackCooldown=Math.max(e.attackCooldown,1100)}if(e.r303CastMs>0){e.r303CastMs=0;e.r303CastDir=null;e.attackCooldown=Math.max(e.attackCooldown,1100)}e.hitStunMs=Math.max(0,e.hitStunMs-dt);e.attackCooldown=Math.max(e.attackCooldown,e.hitStunMs);return false}
    if(r481CloudWasActive||r484TrailWasActive)return true;
    if(e.bridgeThief)return stepBridgeThief(e,host,map,players,world);
    if(e.deathStalker){const lit=players.filter(p=>p&&p.health>0&&p.torchMs>0&&(W.sameRoom(world,e,p)||dist(e,p)<=Math.max(6,C.player?.torchRadius||6))).sort((a,b)=>dist(e,a)-dist(e,b))[0];if(lit){e.hunting=false;e.aiState="idle";e.lastSeen=null;e.targetId=null;e.memoryMs=0;e.searchMs=0;e.attackCooldown=Math.max(e.attackCooldown,900);if(e.moveCooldown<=0){const opts=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,dx,dy,d:dist({x:e.x+dx,y:e.y+dy},lit)})).filter(q=>passable(e,host,map,q.x,q.y,world)).sort((a,b)=>b.d-a.d);if(opts[0]){e.x=opts[0].x;e.y=opts[0].y;e.facing={x:opts[0].dx,y:opts[0].dy};e.moveCooldown=760;return true}}return false}}
    // Optional room-bound minibosses must not be distracted by a closer player outside their room.
    const r492OwnedRoom=e.r492Bellkeeper?e.r492BellRoom:e.r492AshenDuelist?e.r492DuelRoom:e.r500Miniboss?e.r500Room:null;
    const sightPlayers=r492OwnedRoom==null?players:players.filter(p=>W.roomAt(world,p.x,p.y)===r492OwnedRoom);
    let [seen,range,reason]=visibleTarget(e,map,sightPlayers,host,world);if(e.deathStalker&&seen)e.hunting=true;if(e.deathStalker&&e.hunting&&!seen){seen=players.filter(p=>p&&p.health>0).sort((a,b)=>dist(e,a)-dist(e,b))[0]||null;if(seen){range=dist(e,seen);reason="hunt"}}
    if(e.r402ChargeDir&&e.chargeTelegraphMs>0){e.chargeTelegraphMs=Math.max(0,e.chargeTelegraphMs-dt);if(e.chargeTelegraphMs===0)r402VanguardCharge(e,host,map,players,hooks,world);return true}
    if((e.chargeTelegraphMs||0)>0){e.chargeTelegraphMs-=dt;if(e.chargeTelegraphMs<=0&&seen){const moved=executeCharge(e,seen,host,map,hooks);e.moveCooldown=chaseInterval(e);return moved||true}return true}
    if(e.r500Miniboss)return r500ChampionStep(e,seen,players,dt,host,map,hooks,world);
    if(e.r492Bellkeeper)return r492BellkeeperStep(e,seen,players,dt,host,map,hooks,world);
    if(e.r492AshenDuelist)return r492DuelistStep(e,seen,players,dt,host,map,hooks,world);
    if(r484SpeciesStep(e,seen,players,dt,host,map,hooks,world))return true;
    if(r483SpeciesStep(e,seen,players,dt,host,map,hooks,world))return true;
    if(r299Ordinary(e)&&!e.r115TrialTarget&&kind(e)==="stormIdol")return false; // rooted; do not churn host revisions while idle
    if(r482SpeciesStep(e,seen,players,dt,host,map,hooks,world))return true;
    if(r481SpeciesStep(e,seen,players,dt,host,map,hooks,world))return true;
    if(r480SpeciesStep(e,seen,players,dt,host,map,hooks,world))return true;
    if(r343CookStep(e,seen,dt,host,map,hooks,world))return true;
    if(r337SkirmisherAim(e,seen,dt,host,map,hooks,world))return true;
    if(r334AlarmStep(e,seen,dt,host,map,hooks,world))return true;
    if(r327WraithStep(e,seen,players,dt,host,map,world,hooks))return true;
    if(r320BombardierStep(e,seen,players,dt,host,map,hooks,world))return true;
    if(r303MageStep(e,seen,dt,host,map,hooks,world))return true;
    if(r306BerserkerStep(e,seen,players,dt,host,map,hooks,world))return true;
    if(retreatAndRestore(e,seen,host,map,hooks,world))return true;
    let changed=support(e,host,dt,hooks);
    if(kind(e)==="treasure"){
      if(seen&&!e.treasureGoblinSpotted){
        e.treasureGoblinSpotted=true;
        hooks.notice?.("<strong>TREASURE GOBLIN SPOTTED.</strong> Catch it before it escapes!","alert",e);
      }
      if(e.treasureGoblinSpotted){
        e.escapeMs=(Number.isFinite(e.escapeMs)?e.escapeMs:22000)-dt;
        if(e.escapeMs<=0){e.alive=false;e.treasureGoblinEscaped=true;hooks.notice?.("<strong>TREASURE GOBLIN ESCAPED.</strong> The loot is gone.","search",e);return true}
      }
      if(seen&&e.moveCooldown<=0){const opts=DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy,dx,dy,d:Math.hypot(e.x+dx-seen.x,e.y+dy-seen.y)})).filter(q=>passable(e,host,map,q.x,q.y,world)).sort((a,b)=>b.d-a.d);if(opts[0]){e.x=opts[0].x;e.y=opts[0].y;e.facing={x:opts[0].dx,y:opts[0].dy};e.moveCooldown=C.enemy.chaseStep.treasure;return true}}
      if(e.moveCooldown<=0){const moved=randomStep(e,host,map,world);e.moveCooldown=700;return moved}return false;
    }
    if(seen){
      const was=e.aiState;e.aiState="chase";e.lastSeen={x:seen.x,y:seen.y};e.memoryMs=memory(e);e.searchMs=0;e.targetId=seen.id;
      if(was!=="chase")hooks.alert?.(e,"alert",reason);
      if(e.deathStalker){
        // A Death Stalker is relentless unless a lit torch is actively
        // frightening it. Ordinary cover and flank choices can send tactical
        // enemies away from the player, which is the opposite of this role.
        e.coverTarget=null;e.flankTarget=null;e.tacticalMode="pursuit";
      }else if(e.tacticalDecisionMs<=0){
        const skill=tacticalSkill(e),wounded=Number(e.hp||0)<Number(e.maxHp||1)*.48,cover=range>=3&&skill>=.2?coverPoint(e,seen,host,map,world):null,coverChance=.12+skill*.66+(wounded?.12:0),flankChance=.12+skill*.58;
        e.coverTarget=null;e.flankTarget=null;
        if(cover&&Math.random()<coverChance){e.coverTarget=cover;e.tacticalHoldMs=420+skill*1050+Math.random()*520;e.tacticalMode="cover"}
        else if(range>2&&Math.random()<flankChance){e.flankTarget=flankPoint(e,seen,host,map,world);e.tacticalMode="flank"}
        else e.tacticalMode="pressure";
        e.tacticalSkill=skill;e.tacticalDecisionMs=1650-skill*900+Math.random()*(900-skill*420);
      }
    }else if(e.aiState==="chase"){
      e.memoryMs-=dt;if(e.memoryMs<=0){e.aiState="search";e.searchMs=C.enemy.searchTime;hooks.alert?.(e,"search")}
    }else if(e.aiState==="search"){
      e.searchMs-=dt;if(e.searchMs<=0){e.aiState="idle";e.lastSeen=null;e.targetId=null;e.moveCooldown=Math.max(e.moveCooldown,idleInterval());hooks.alert?.(e,"idle")}
    }

    if(seen){
      if(r299RoleStep(e,seen,range,host,map,hooks,world))return true;
      changed=attack(e,map,seen,range,host,hooks)||changed;
      if(kind(e)==="charger"&&e.moveCooldown<=0&&charge(e,seen,host,map,hooks)){e.moveCooldown=chaseInterval(e);return true}
    }
    if(kind(e)==="guard"||e.moveCooldown>0)return changed;

    let moved=false,k=kind(e);
    if(seen){
      const skill=tacticalSkill(e),burstSteps=e.deathStalker?1:(!e.follower&&skill<.3&&Math.random()<.1?2:1);
      if(e.deathStalker)moved=moveToward(e,host,map,seen,world);
      if(!e.deathStalker&&e.coverTarget){
        if(e.x!==e.coverTarget.x||e.y!==e.coverTarget.y)moved=moveBurst(e,host,map,e.coverTarget,world,Math.min(2,burstSteps));
        else if(e.tacticalHoldMs>0){e.facing=shotDirection(e,seen);e.moveCooldown=180+Math.random()*180;return changed}
        else{e.coverTarget=null;e.flankTarget=flankPoint(e,seen,host,map,world);e.tacticalMode="flank"}
      }
      if(!e.deathStalker&&!moved&&e.flankTarget){moved=moveBurst(e,host,map,e.flankTarget,world,burstSteps);if(e.x===e.flankTarget.x&&e.y===e.flankTarget.y)e.flankTarget=null}
      if(!e.deathStalker&&!moved&&["ranger","root","cook","hexMage","bombardier"].includes(k)){
        if(range<4){const away={x:e.x+Math.sign(e.x-seen.x)*2,y:e.y+Math.sign(e.y-seen.y)*2};moved=passable(e,host,map,away.x,away.y,world)?moveToward(e,host,map,away,world):randomStep(e,host,map,world)}
        else if(range>7)moved=moveBurst(e,host,map,seen,world,Math.min(2,burstSteps));
        else moved=Math.random()<.65?randomStep(e,host,map,world):moveToward(e,host,map,flankPoint(e,seen,host,map,world),world);
      }else if(!e.deathStalker&&!moved&&k==="firebreather"){
        if(range>4)moved=moveBurst(e,host,map,flankPoint(e,seen,host,map,world),world,Math.min(2,burstSteps));else moved=randomStep(e,host,map,world);
      }else if(!e.deathStalker&&!moved&&k==="ambusher")moved=moveBurst(e,host,map,predicted(seen,map,3),world,burstSteps);
      else if(!e.deathStalker&&!moved){const flankChance=.18+skill*.58;moved=moveBurst(e,host,map,Math.random()<flankChance?flankPoint(e,seen,host,map,world):seen,world,burstSteps)}
      if(moved&&man(e,seen)<=1)changed=attack(e,map,seen,dist(e,seen),host,hooks)||changed;
    }else if(e.aiState==="chase"&&e.lastSeen){
      moved=moveToward(e,host,map,e.lastSeen,world);if(e.x===e.lastSeen.x&&e.y===e.lastSeen.y){e.aiState="search";e.searchMs=C.enemy.searchTime;hooks.alert?.(e,"search")}
    }else if(e.aiState==="search")moved=randomStep(e,host,map,world);
    else moved=randomStep(e,host,map,world);

    e.moveCooldown=e.aiState==="chase"?Math.max(210,chaseInterval(e)*(e.follower?1.12:1)*(e.moveSpeedScale||1)*r335RallyInterval(e)):e.aiState==="search"?(1050+Math.random()*800)*(e.moveSpeedScale||1):idleInterval()*(e.moveSpeedScale||1);
    return moved||changed;
  }

  function stepEnemies(host,map,players,dt,hooks={},world=window.__CCG_WORLD){
    if(!host?.enemies||!world)return;activePlayers=(players||[]).filter(player=>player&&Number(player.health||0)>0);host.enteredRoomIds=host.enteredRoomIds||[];for(const p of activePlayers){const roomId=W.roomAt(world,p.x,p.y);if(roomId>=0&&!host.enteredRoomIds.includes(roomId))host.enteredRoomIds.push(roomId)}
    const activeRooms=simulationRoomsForPlayers(world,activePlayers),eligible=host.enemies.filter(e=>simulationEligible(e,world,activePlayers,activeRooms)),plan=crowdPlan(eligible),simulationSet=plan.selected;let changed=false;
    const aliveCount=host.enemies.filter(e=>e?.alive).length;
    lastSimulationDiagnostics={total:aliveCount,active:eligible.length,sleeping:Math.max(0,aliveCount-eligible.length),throttled:plan.throttled,crowdStride:plan.stride,crowded:plan.stride>1,activeRooms:[...activeRooms]};
    enemyOccupancy=buildEnemyOccupancy(host);
    try{
      for(const e of simulationSet){
        const before={x:e.x,y:e.y,alive:e.alive},effectiveDt=crowdPriority(e)?dt:dt*plan.stride,didChange=stepOne(e,host,map,activePlayers,effectiveDt,hooks,world);changed=didChange||changed;
        if(e?.alive&&occupiedByPlayer(e.x,e.y)){
          const fallback=!occupiedByPlayer(before.x,before.y)&&!occupied(host,before.x,before.y,e)&&W.walkable(map,before.x,before.y,host)?before:DIRS.map(([dx,dy])=>({x:e.x+dx,y:e.y+dy})).find(cell=>W.walkable(map,cell.x,cell.y,host)&&!occupied(host,cell.x,cell.y,e)&&!occupiedByPlayer(cell.x,cell.y));
          if(fallback){e.x=fallback.x;e.y=fallback.y}changed=true;
        }
        if(before.x!==e.x||before.y!==e.y||before.alive!==e.alive)moveEnemyOccupancy(e,before.x,before.y);
      }
    }finally{enemyOccupancy=null}
    if(changed)host.revision++;
  }
  function alertEnemy(e,x,y){if(!e?.alive)return;e.aiState="chase";e.lastSeen={x,y};e.memoryMs=memory(e);e.searchMs=0;e.moveCooldown=Math.min(e.moveCooldown,180)}
  return{lineOfSight,explorationBlockers,visibleTarget,nextStepAStar:nextStep,tacticalCoverForTest:coverPoint,tacticalSkillForTest:tacticalSkill,stepEnemies,stageUnenteredEnemies,roomEnteredForTest:roomEntered,stalkerDoorForTest:stalkerDoor,occupiedByPlayerForTest:occupiedByPlayer,simulationEligibleForTest:simulationEligible,simulationRoomsForPlayersForTest:simulationRoomsForPlayers,getSimulationDiagnostics:()=>({...lastSimulationDiagnostics,activeRooms:[...lastSimulationDiagnostics.activeRooms]}),alertEnemy,kindOf:kind};
})();
