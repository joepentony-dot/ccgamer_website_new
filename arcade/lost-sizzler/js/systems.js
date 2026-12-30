window.CCGSystems=(()=>{
  "use strict";
  const C=window.CCG_CONFIG,W=window.CCGWorld,PGR=window.CCGProgression;
  const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
  const cell=(x,y)=>`${x},${y}`;
  const centre=r=>({x:Math.floor(r.x+r.w/2),y:Math.floor(r.y+r.h/2)});
  const inside=(r,p)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;
  const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);

  // R429: one bounded footprint used by generation and live loot placement.
  // Positions of inactive/cleared mechanisms remain reserved; a repaired
  // bridge is ordinary walkable ground, but the pit never is.
  function lootForbiddenCells(host,bridge=host?.weightBridge,includeDoors=true){
    const forbidden=new Set();
    const add=q=>{if(q&&Number.isInteger(Number(q.x))&&Number.isInteger(Number(q.y))&&q.x!=null&&q.y!=null)forbidden.add(cell(Number(q.x),Number(q.y)))};
    for(const rows of [includeDoors?host?.doors:[],host?.traps,bridge?.pitTiles,host?.rareVortexPit?.cells,host?.spiderNest?.corridorCells])for(const q of rows||[])add(q);
    for(const h of host?.hazardRooms||[])for(const q of h.cells||[])add(q);
    if(bridge&&!bridge.rebuilt&&!bridge.stabilized)for(const q of bridge.bridgeTiles||[])add(q);
    const b=host?.boulderTrap,a=b?.start,z=b?.end;
    if(b){
      add(b);add(a);add(z);
      if(a&&z&&[a.x,a.y,z.x,z.y].every(Number.isInteger)&&(a.x===z.x||a.y===z.y)){
        const length=Math.abs(z.x-a.x)+Math.abs(z.y-a.y);
        // Reject malformed saved endpoints rather than running an unbounded loop.
        if(length<=256)for(let n=0;n<=length;n++)add({x:a.x+n*Math.sign(z.x-a.x),y:a.y+n*Math.sign(z.y-a.y)});
      }
    }
    return forbidden;
  }

  function uniquePush(arr,obj,keyFn=o=>`${o.x},${o.y}`){const k=keyFn(obj);if(!arr.some(x=>keyFn(x)===k))arr.push(obj)}
  function edgeDoorForRoom(edge,room){
    const path=edge.a===room.id?edge.path:[...edge.path].reverse();
    let lastInside=null;
    for(const point of path){
      if(inside(room,point)){lastInside=point;continue}
      if(lastInside){
        const dx=point.x-lastInside.x,dy=point.y-lastInside.y;
        const side=dx>0?"east":dx<0?"west":dy>0?"south":"north";
        const orientation=dx!==0?"vertical":"horizontal";
        // Place the doorway on the first corridor cell outside the room rather than
        // on the room's own floor tile. This keeps doors embedded in the separating
        // wall line instead of floating one tile inside generated chambers.
        return{...point,roomId:room.id,side,orientation};
      }
    }
    return null;
  }
  function thresholdCells(world,room,d){
    const outward=d.side==="east"?{x:1,y:0}:d.side==="west"?{x:-1,y:0}:d.side==="south"?{x:0,y:1}:{x:0,y:-1};
    const offsets=d.orientation==="vertical"?[[0,-1],[0,0],[0,1]]:[[-1,0],[0,0],[1,0]];
    const valid=offsets.map(([dx,dy])=>({x:d.x+dx,y:d.y+dy})).filter(q=>inside(room,q)&&world.map[q.y]?.[q.x]===0&&world.map[q.y+outward.y]?.[q.x+outward.x]===0);
    const centreIndex=valid.findIndex(q=>q.x===d.x&&q.y===d.y);if(centreIndex<0)return[d];
    let lo=centreIndex,hi=centreIndex;while(lo>0&&md(valid[lo-1],valid[lo])===1)lo--;while(hi+1<valid.length&&md(valid[hi],valid[hi+1])===1)hi++;
    return valid.slice(lo,hi+1).slice(0,2).map(q=>({...d,...q}));
  }
  function inferDoorGeometry(world,d){
    if(d.orientation)return d;
    const left=world.map[d.y]?.[d.x-1]===0,right=world.map[d.y]?.[d.x+1]===0,up=world.map[d.y-1]?.[d.x]===0,down=world.map[d.y+1]?.[d.x]===0;
    if(left&&right&&!up&&!down){d.orientation="vertical";d.side="wall"}
    else if(up&&down&&!left&&!right){d.orientation="horizontal";d.side="wall"}
    else if(left&&right){d.orientation="vertical";d.side="wall"}
    else{d.orientation="horizontal";d.side="wall"}
    return d;
  }
  function doorwayTopologyValid(world,d){
    if(!d||world.map[d.y]?.[d.x]!==0)return false;
    const vertical=d.orientation==="vertical";
    const through=vertical?[[ -1,0],[1,0]]:[[0,-1],[0,1]];
    const jambs=vertical?[[0,-1],[0,1]]:[[-1,0],[1,0]];
    return through.every(([dx,dy])=>world.map[d.y+dy]?.[d.x+dx]===0)
      &&jambs.every(([dx,dy])=>world.map[d.y+dy]?.[d.x+dx]===1);
  }
  function roomDoorSet(world){
    const doors=[];
    for(const room of world.rooms.filter(r=>!r.optional)){
      const edges=world.edges.filter(e=>e.a===room.id||e.b===room.id);
      for(const e of edges){
        const d=edgeDoorForRoom(e,room);
        if(!d||!doorwayTopologyValid(world,d))continue;
        // Generated dungeon thresholds are intentionally single doors. Multi-leaf
        // doors looked like detached props and made narrow procedural corridors
        // harder to read.
        const group=`room-${room.id}-${e.a}-${e.b}-${d.side}`;
        uniquePush(doors,{id:`${group}-0`,groupId:group,leaf:0,span:1,x:d.x,y:d.y,roomId:room.id,locked:false,type:"room",hidden:false,orientation:d.orientation,side:d.side,open:false,opening:false,openingStart:0,openAt:0});
      }
    }
    return doors;
  }
  function openRooms(world){return world.rooms.filter(r=>!r.optional&&r.id!==world.startRoomId)}
  function deepRooms(world){return [...openRooms(world)].sort((a,b)=>(b.depth||0)-(a.depth||0))}
  // Keep the two unique ward-dependent hunters out of the authored boss and
  // Sigil chambers at initial generation. Both remain on the floor and retain
  // their normal AI, ward/payment and defeat ownership.
  function selectWardenSpawnRooms(world,host,rooms,run){
    const guardianRoomId=host.guardian?W.roomAt(world,host.guardian.x,host.guardian.y):null;
    const protectedRooms=new Set([world.startRoomId,world.exitRoomId,host.sigilRoomId,guardianRoomId].filter(id=>id!=null&&id>=0));
    const eligible=rooms.filter(r=>r&&!protectedRooms.has(r.id)&&!r.sanctuary);
    const countRoom=eligible[0]||rooms.find(r=>r&&!protectedRooms.has(r.id))||rooms[0]||world.rooms[world.exitRoomId];
    const separate=eligible.filter(r=>r.id!==countRoom?.id);
    const floor=Math.max(1,Number(run?.floor)||1);
    const deathRoom=separate.length?separate[(floor*7+3)%separate.length]:countRoom;
    return{countRoom,deathRoom};
  }
  function freeInRoom(world,room,used){
    const a=[];for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){if(world.map[y]?.[x]!==0)continue;if(used.has(cell(x,y)))continue;a.push({x,y})}
    if(!a.length)return centre(room);const q=a[Math.floor(world.random()*a.length)];used.add(cell(q.x,q.y));return q;
  }
  function freeNear(world,room,origin,used,minDist=2,maxDist=5){
    const a=[];for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){const q={x,y},d=md(q,origin);if(world.map[y]?.[x]!==0||used.has(cell(x,y))||d<minDist||d>maxDist)continue;a.push(q)}
    a.sort((u,v)=>md(u,origin)-md(v,origin));const q=a[0]||freeInRoom(world,room,used);if(q)used.add(cell(q.x,q.y));return q
  }
  function freeWallSwitchPosition(world,room,used){
    const candidates=[];
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
      if(world.map[y]?.[x]!==0||used.has(cell(x,y)))continue;
      const walls=[
        ["north",world.map[y-1]?.[x]!==0],
        ["south",world.map[y+1]?.[x]!==0],
        ["west",world.map[y]?.[x-1]!==0],
        ["east",world.map[y]?.[x+1]!==0]
      ].filter(([,blocked])=>blocked);
      if(!walls.length)continue;
      const side=walls[(x+y+room.id)%walls.length][0],centreBias=Math.abs(x-(room.x+room.w/2))+Math.abs(y-(room.y+room.h/2));
      candidates.push({x,y,wallSide:side,centreBias});
    }
    candidates.sort((a,b)=>a.centreBias-b.centreBias||a.y-b.y||a.x-b.x);
    const q=candidates[0]||{...freeInRoom(world,room,used),wallSide:"north"};
    used.add(cell(q.x,q.y));return q;
  }
  function wallTorchPositions(room){
    const c=centre(room);return[{x:room.x+1,y:c.y},{x:room.x+room.w-1,y:c.y}].filter(p=>p.x>0&&p.y>0);
  }
  function carveSecretPassages(world,host,used,run){
    const secretRoomIds=new Set((host.doors||[]).filter(d=>d.type==="secret").map(d=>d.roomId));
    const deep=deepRooms(world).filter(r=>!r.sanctuary&&r.id!==world.startRoomId&&r.id!==world.exitRoomId),secretRooms=world.rooms.filter(r=>secretRoomIds.has(r.id)&&r.id!==world.startRoomId&&r.id!==world.exitRoomId),nested=secretRooms.filter(()=>world.random()<.05);
    const desired=Math.max(0,C.dungeon.secretPassages||0)+nested.length,made=[];if(!desired)return made;
    const candidates=[...nested,...deep];
    const allWalls=(cells)=>cells.every(q=>q.x>2&&q.y>2&&q.x<C.worldWidth-3&&q.y<C.worldHeight-3&&world.map[q.y]?.[q.x]===1);
    for(const room of candidates){
      if(made.length>=desired)break;
      const insetX=room.x+2+((room.id*7+(run?.floor||1)*3)%Math.max(1,room.w-3));
      const insetY=room.y+2+((room.id*5+(run?.floor||1)*7)%Math.max(1,room.h-3));
      const sides=[
        {name:"east",dx:1,dy:0,door:{x:room.x+room.w+1,y:insetY},orientation:"vertical"},
        {name:"west",dx:-1,dy:0,door:{x:room.x-1,y:insetY},orientation:"vertical"},
        {name:"south",dx:0,dy:1,door:{x:insetX,y:room.y+room.h+1},orientation:"horizontal"},
        {name:"north",dx:0,dy:-1,door:{x:insetX,y:room.y-1},orientation:"horizontal"}
      ];
      let built=false;
      for(const side of sides){
        const path=[];for(let step=0;step<=4;step++)path.push({x:side.door.x+side.dx*step,y:side.door.y+side.dy*step});
        const end=path[path.length-1],pocket=[];
        if(side.dx){for(let yy=end.y-1;yy<=end.y+1;yy++)for(let xx=end.x;xx<=end.x+side.dx*2;xx+=side.dx)pocket.push({x:xx,y:yy})}
        else{for(let xx=end.x-1;xx<=end.x+1;xx++)for(let yy=end.y;yy<=end.y+side.dy*2;yy+=side.dy)pocket.push({x:xx,y:yy})}
        const carve=[...path,...pocket].filter((q,i,a)=>a.findIndex(z=>z.x===q.x&&z.y===q.y)===i);if(!allWalls(carve))continue;
        for(const q of carve)world.map[q.y][q.x]=0;
        const id=`secret-passage-${made.length}`,door={id,x:side.door.x,y:side.door.y,roomId:room.id,locked:true,type:"secret",hidden:true,cracked:true,open:false,opening:false,openingStart:0,openAt:0,orientation:side.orientation,side:side.name,secretPassage:true,nestedSecret:secretRoomIds.has(room.id)};
        // Hidden passages must occupy a real wall boundary too. If later topology
        // assumptions ever produce a floating secret tile, roll the attempted
        // pocket back to solid masonry instead of publishing an impossible wall.
        if(!doorwayTopologyValid(world,door)){for(const q of carve)world.map[q.y][q.x]=1;continue}
        host.doors.push(door);used.add(cell(door.x,door.y));
        const chestPos={x:end.x+side.dx,y:end.y+side.dy};host.chests.push({id:`${id}-chest`,...chestPos,locked:false,active:true,depth:(room.depth||0)+5,roomId:room.id,secretPassage:true});used.add(cell(chestPos.x,chestPos.y));made.push(door);built=true;break;
      }
      if(built&&made.length>=desired)break;
    }
    world.secretPassages=made.map(d=>d.id);return made;
  }
  const furnitureByTheme={
    C64_ARCHIVE:["bookcase","readingDesk","cabinet","crate","roundChair"],
    "1541_WORKSHOP":["anvil","rack","crate","bench","barrel"],
    BUDGET_BIN:["bin","barrel","display","bookcase","roundChair"],
    DEMO_LOUNGE:["statue","pedestal","bench","roundChair","table"],
    ARMOURY:["rack","crate","bench","shield","pillar"],
    CPU_KITCHEN:["table","counter","pot","barrel","roundChair"],
    SID_REACTOR:["pot","anvil","rack","barrel","pool"],
    WARP_GALLERY:["arch","obelisk","pedestal","bench","pool"],
    ZZAP_LIBRARY:["bookcase","readingDesk","display","cabinet","roundChair"],
    TAPE_STORE:["bookcase","cabinet","counter","crate","roundChair"],
    CARTRIDGE_BAY:["pedestal","statue","crate","bench","barrel"],
    CRACKED_INTRO:["statue","bookcase","pedestal","bench","pool"],
    PIXEL_FOUNDRY:["pot","rack","barrel","anvil","crate"],
    MODEM_EXCHANGE:["bookcase","readingDesk","crate","cabinet","roundChair"],
    HIGH_SCORE_CRYPT:["statue","pedestal","cabinet","pillar","candleSconce"],
    CRT_MAZE:["statue","pedestal","cabinet","barrel","roundChair"],
    IRON_KEEP:["shield","rack","bench","pillar","candleSconce"],
    MOSS_CRYPT:["statue","pot","pillar","bench","candleSconce"],
    EMBER_DUNGEON:["anvil","rack","barrel","pillar","candleSconce"],
    BLOOD_CITADEL:["shield","rack","barrel","pillar","candleSconce"],
    SPIDER_NEST:["bookcase","cabinet","crate","candleSconce"],
    TREASURE_VAULT:["pedestal","barrel","statue","chestPile","pillar"]
  };
  const nonBlockingDecor=new Set(["cable","pipe","lightBar","candleSconce"]);
  function decorBlocking(type){return !nonBlockingDecor.has(type)}
  function chooseGrandHall(world,host,run){
    const busy=new Set();
    for(const x of host.generators||[])busy.add(x.roomId);if(host.rescue)busy.add(host.rescue.roomId);if(host.trader)busy.add(host.trader.roomId);if(host.sigilRoomId!=null)busy.add(host.sigilRoomId);
    for(const a of host.arenas||[])busy.add(a.roomId);for(const t of host.timedRooms||[])busy.add(t.roomId);
    const candidates=world.rooms.filter(r=>!r.optional&&!r.sanctuary&&r.id!==world.startRoomId&&r.id!==world.exitRoomId&&!busy.has(r.id)&&!r.memoryPuzzleRoom&&!r.sequenceTorchRoom&&!r.weightBridgeRoom).sort((a,b)=>(b.w*b.h)-(a.w*a.h));
    const room=candidates.find(r=>r.w>=11&&r.h>=8)||candidates[0]||null;if(!room)return null;
    room.grandHall=true;room.grandHallAxis=room.w>=room.h?"horizontal":"vertical";room.grandHallTitle=(run?.floor||1)>=5?"ZZAP! GRAND HALL":"COMMODORE GRAND HALL";return room
  }
  function decorateFurniture(world,host,rooms,used,run){
    world.decor=[];world.fireplaces=[];host.blockingDecor=[];const reserved=new Set((world.wallLights||[]).map(x=>cell(x.x,x.y))),doors=host.doors||[],grand=chooseGrandHall(world,host,run);
    const tooCloseToDoor=q=>doors.some(d=>md(d,q)<=2);
    const tooCloseToUsed=q=>used.has(cell(q.x,q.y))||used.has(cell(q.x-1,q.y))||used.has(cell(q.x+1,q.y))||used.has(cell(q.x,q.y-1))||used.has(cell(q.x,q.y+1));
    let monumentCount=0;
    const addDecor=(room,q,type,variant=0,blocking=decorBlocking(type))=>{
      if(!q||world.map[q.y]?.[q.x]!==0||used.has(cell(q.x,q.y))||reserved.has(cell(q.x,q.y)))return false;
      if(blocking&&(tooCloseToDoor(q)||tooCloseToUsed(q)))return false;
      // R430: perimeter furniture must not occupy a corridor threshold or
      // narrow passage, even when no explicit door was generated there.
      if(blocking&&[[0,-1],[0,1],[-1,0],[1,0]].some(([dx,dy])=>{
        const x=q.x+dx,y=q.y+dy;
        return world.map[y]?.[x]===0&&(x<room.x||x>room.x+room.w||y<room.y||y>room.y+room.h);
      }))return false;
      if(type==="statue"&&(monumentCount>=4||world.decor.some(d=>d.roomId===room.id&&d.type==="statue")))return false;
      if(type==="candleSconce"&&(room.sanctuary||room.sigilRoom||room.voidRoom||room.dedicatedHazard||room.w<8||room.h<6||tooCloseToDoor(q)||world.wallLights?.some(l=>l.roomId===room.id)||world.fireplaces.some(l=>l.roomId===room.id)||world.decor.some(d=>d.roomId===room.id&&d.type==="candleSconce")))return false;
      const id=`decor-${room.id}-${world.decor.length}`,structural=type==="fireplace"||type==="pillar",hp=structural?999:type==="pot"?1:2;
      if(blocking){used.add(cell(q.x,q.y));host.blockingDecor.push({id,x:q.x,y:q.y,type,roomId:room.id,hp,maxHp:hp,structural})}
      reserved.add(cell(q.x,q.y));world.decor.push({id,x:q.x,y:q.y,roomId:room.id,type,variant,blocking,structural,hp,maxHp:hp});if(type==="statue")monumentCount++;return true
    };
    // Two occupied rooms on every floor receive a wall-backed hearth. They are
    // installed before loose furniture so the fire never blocks a door or a
    // critical object and always has enough space to read as a landmark.
    const hearthRooms=rooms.filter(room=>!room.optional&&!room.sigilRoom&&!room.spiderNest&&!room.dedicatedHazard&&room.id!==world.startRoomId&&room.id!==world.exitRoomId);
    for(const room of hearthRooms){
      if(world.fireplaces.length>=2)break;const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),spots=[{x:cx,y:room.y+1,side:"north"},{x:cx,y:room.y+room.h-1,side:"south"},{x:room.x+1,y:cy,side:"west"},{x:room.x+room.w-1,y:cy,side:"east"}];
      for(let x=room.x+2;x<=room.x+room.w-2;x++){spots.push({x,y:room.y+1,side:"north"},{x,y:room.y+room.h-1,side:"south"})}for(let y=room.y+2;y<=room.y+room.h-2;y++){spots.push({x:room.x+1,y,side:"west"},{x:room.x+room.w-1,y,side:"east"})}
      for(const q of spots)if(addDecor(room,q,"fireplace",room.id%4,true)){const hearth=world.decor[world.decor.length-1];hearth.side=q.side;room.fireplace=true;world.fireplaces.push({id:hearth.id,x:q.x,y:q.y,roomId:room.id,side:q.side});break}
    }
    for(const room of world.rooms){
      room.variant=(room.id*5+(run?.floor||1)*3+(room.depth||0))%7;room.signature=(room.id*37+(run?.floor||1)*53+(room.depth||0)*11)%256;
      const list=furnitureByTheme[room.theme]||["crate","bench","bookcase","roundChair"],target=room.dedicatedHazard?2:C.dungeon.furnitureMin+((room.id+room.variant)%Math.max(1,C.dungeon.furnitureMax-C.dungeon.furnitureMin+1)),spots=[];
      for(let x=room.x+2;x<=room.x+room.w-2;x++){spots.push({x,y:room.y+1},{x,y:room.y+room.h-1})}
      for(let y=room.y+2;y<=room.y+room.h-2;y++){spots.push({x:room.x+1,y},{x:room.x+room.w-1,y})}
      let placed=0;
      // Select by furnishing purpose, not by a repeated sequence of coordinates.
      const wallAdjacent=q=>[[0,-1],[0,1],[-1,0],[1,0]].some(([dx,dy])=>world.map[q.y+dy]?.[q.x+dx]===1);
      const perimeter=[];
      for(let x=room.x;x<=room.x+room.w;x++){perimeter.push({x,y:room.y},{x,y:room.y+room.h})}
      for(let y=room.y+1;y<room.y+room.h;y++){perimeter.push({x:room.x,y},{x:room.x+room.w,y})}
      const wallSpots=perimeter.filter(q=>wallAdjacent(q)&&world.map[q.y]?.[q.x]===0&&[[0,-1],[0,1],[-1,0],[1,0]].filter(([dx,dy])=>world.map[q.y+dy]?.[q.x+dx]===0).length>=2);
      const corner=q=>Math.min(q.x-room.x,room.x+room.w-q.x)+Math.min(q.y-room.y,room.y+room.h-q.y);
      const wallType=new Set(["bookcase","cabinet","rack","shield","readingDesk","counter","oven"]),container=new Set(["crate","barrel","bin","chestPile","pot"]);
      for(let tries=0;tries<list.length*3&&placed<target;tries++){
        const type=list[(room.variant+tries)%list.length];if(type==="candleSconce")continue;
        const candidates=wallType.has(type)?wallSpots:container.has(type)?[...wallSpots,...spots]:spots;
        const score=q=>(container.has(type)?corner(q)*3:0)+(wallType.has(type)?(q.y===room.y?0:2):0)+(W.hashString(String(run?.seed)+"|"+room.id+"|"+type+"|"+q.x+","+q.y)%29)/10;
        for(const q of [...candidates].sort((a,b)=>score(a)-score(b)||a.y-b.y||a.x-b.x)){
          if(addDecor(room,q,type,(placed+room.id)%4)){placed++;break}
        }
      }
      // A few recognisable interior objects make rooms read as places rather than empty boxes.
      if(!room.optional&&!room.sigilRoom&&!room.dedicatedHazard&&room.w>=9&&room.h>=7){
        const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),interiors=[
          {x:cx-2,y:cy+2,type:"roundChair"},{x:cx+2,y:cy+2,type:"roundChair"},
          {x:cx,y:cy+2,type:(room.id+room.variant)%5===0?"pool":"table"}
        ];
        for(const q of interiors)if((room.id+q.x+q.y)%3===0)addDecor(room,q,q.type,(room.id+q.x)%4,true)
      }
      // One deliberate wall-backed lantern, near a doorway or central wall
      // bay; never add a second fixture to an already-lit room.
      if(room.w>=8&&room.h>=6){
        const localDoors=doors.filter(d=>d.roomId===room.id||d.x>=room.x&&d.x<=room.x+room.w&&d.y>=room.y&&d.y<=room.y+room.h);
        const distance=q=>localDoors.length?Math.min(...localDoors.map(d=>md(d,q))):4;
        const cx=room.x+room.w/2,cy=room.y+room.h/2;
        const score=q=>Math.abs(distance(q)-4)*4+Math.min(Math.abs(q.x-cx),Math.abs(q.y-cy));
        for(const q of spots.filter(q=>[[0,-1],[0,1],[-1,0],[1,0]].some(([dx,dy])=>world.map[q.y+dy]?.[q.x+dx]===1)).sort((a,b)=>score(a)-score(b))){
          if(addDecor(room,q,"candleSconce",room.id%3,false))break;
        }
      }
    }
    if(grand){
      const cx=Math.floor(grand.x+grand.w/2),cy=Math.floor(grand.y+grand.h/2),pillars=[];
      if(grand.grandHallAxis==="horizontal")for(const x of [grand.x+3,grand.x+grand.w-3])for(const y of [grand.y+2,grand.y+grand.h-2])pillars.push({x,y});
      else for(const y of [grand.y+3,grand.y+grand.h-3])for(const x of [grand.x+2,grand.x+grand.w-2])pillars.push({x,y});
      for(const q of pillars)addDecor(grand,q,"pillar",1,true);
      addDecor(grand,{x:cx,y:grand.y+2},"table",2,true);addDecor(grand,{x:cx-1,y:grand.y+2},"roundChair",1,true);addDecor(grand,{x:cx+1,y:grand.y+2},"roundChair",3,true);
      grand.grandHallDecor=true
    }
  }
  function installBoulderTrap(world,host,run){
    host.boulderTrap=null;const floor=Number(run?.floor||1);if(!new Set([C.dungeon.boulderFloor||4,6,8,9,11,12,13,14,15]).has(floor))return null;
    const busy=new Set([world.startRoomId,world.exitRoomId,host.sigilRoomId,host.trader?.roomId,host.startShop?.roomId].filter(x=>x!=null));
    for(const g of host.generators||[])busy.add(g.roomId);for(const a of host.arenas||[])busy.add(a.roomId);for(const t of host.timedRooms||[])busy.add(t.roomId);if(host.rescue)busy.add(host.rescue.roomId);if(host.guardian)busy.add(W.roomAt(world,host.guardian.x,host.guardian.y));
    if(host.bloodClue)busy.add(host.bloodClue.roomId);if(host.memoryPuzzle)busy.add(host.memoryPuzzle.roomId);if(host.sequenceTorchPuzzle)busy.add(host.sequenceTorchPuzzle.roomId);if(host.weightBridge)busy.add(host.weightBridge.roomId);
    const reserved=lootForbiddenCells(host);
    const occupied=(x,y)=>reserved.has(cell(x,y))||world.map[y]?.[x]!==0||(host.blockingDecor||[]).some(d=>d.x===x&&d.y===y)||(host.doors||[]).some(d=>d.x===x&&d.y===y)||(host.items||[]).some(i=>i.active&&i.x===x&&i.y===y)||(host.chests||[]).some(c=>c.active&&c.x===x&&c.y===y)||(host.enemies||[]).some(e=>e.alive&&e.x===x&&e.y===y);
    if(floor!==(C.dungeon.boulderFloor||4)){for(const h of host.hazardRooms||[])busy.add(h.roomId);for(const h of [host.spiderNest,host.skeletonHorde,host.alchemist])if(h?.roomId!=null)busy.add(h.roomId)}
    const candidates=[...world.rooms].filter(r=>!busy.has(r.id)&&!r.sanctuary&&!r.sigilRoom&&(floor===(C.dungeon.boulderFloor||4)||!r.dedicatedHazard&&!r.spiderNest&&!r.voidRoom&&!r.dedicatedHazardReserved&&!r.dangerous&&!r.boulderRoom)).sort((a,b)=>Number(b.optional)-Number(a.optional)||(b.w*b.h-a.w*a.h));
    for(const room of candidates){
      const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),lanes=[];
      if(room.w>=10)for(const y of [cy,cy-1,cy+1])lanes.push({axis:'horizontal',start:{x:room.x+2,y},end:{x:room.x+room.w-2,y}});
      if(room.h>=10)for(const x of [cx,cx-1,cx+1])lanes.push({axis:'vertical',start:{x,y:room.y+2},end:{x,y:room.y+room.h-2}});
      for(const lane of lanes){const cells=[];if(lane.axis==='horizontal'){for(let x=lane.start.x;x<=lane.end.x;x++)cells.push({x,y:lane.start.y})}else{for(let y=lane.start.y;y<=lane.end.y;y++)cells.push({x:lane.start.x,y})}if(cells.length<7||cells.some(q=>occupied(q.x,q.y)))continue;
        if(!cells.every(q=>[1,-1].some(side=>!occupied(q.x+(lane.axis==='vertical'?side:0),q.y+(lane.axis==='horizontal'?side:0)))))continue;
        room.boulderRoom=true;host.boulderTrap={id:`boulder-floor-${run.floor}`,roomId:room.id,axis:lane.axis,start:{...lane.start},end:{...lane.end},x:lane.start.x,y:lane.start.y,dx:0,dy:0,target:{...lane.end},active:false,triggered:false,cleared:false,warningMs:0,moveMs:0,stepMs:155,damage:2};return host.boulderTrap
      }
    }
    return null
  }

  function torchSequenceFor(run){
    if(Array.isArray(run?.torchSequence)&&run.torchSequence.length===4)return [...run.torchSequence];
    const seq=["N","E","S","W"],r=PGR.seededRandom(`${run?.seed||"CCG"}-V10.1-TORCH-SEQUENCE`);
    for(let i=seq.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[seq[i],seq[j]]=[seq[j],seq[i]]}
    if(run)run.torchSequence=[...seq];return seq
  }
  function memorySequenceFor(run,count=5){
    const total=Math.max(3,Math.min(9,Math.floor(Number(count)||5))),r=PGR.seededRandom(`${run?.seed||"CCG"}-F${run?.floor||1}-V10.42-R114-MEMORY-${total}`),out=[];
    while(out.length<total){const n=Math.floor(r()*total);if(n!==out[out.length-1])out.push(n)}return out
  }
  function roomHasCoreFeature(host,roomId){
    return (host.generators||[]).some(x=>x.roomId===roomId)||host.rescue?.roomId===roomId||(host.guardian&&host.worldRef&&W.roomAt(host.worldRef,host.guardian.x,host.guardian.y)===roomId)||(host.arenas||[]).some(x=>x.roomId===roomId)||(host.timedRooms||[]).some(x=>x.roomId===roomId)
  }
  function puzzleRoomPool(world,host,rooms){
    return rooms.filter(r=>r.id!==world.startRoomId&&r.id!==world.exitRoomId&&!r.sanctuary&&!roomHasCoreFeature(host,r.id))
  }
  function memoryPadLayout(world,room,used,padCount=5){
    const free=q=>Boolean(q&&world.map[q.y]?.[q.x]===0&&!used.has(cell(q.x,q.y))),layouts=[],count=Math.max(3,Math.min(7,Math.floor(Number(padCount)||5)));
    if(count<=5){
      const offsets=Array.from({length:count},(_,i)=>i*2),span=offsets[offsets.length-1]||0;
      for(let y=room.y+2;y<=room.y+room.h-2;y++)for(let x=room.x+1;x+span<=room.x+room.w-1;x++)layouts.push({axis:"horizontal",pads:offsets.map(n=>({x:x+n,y}))});
      for(let x=room.x+2;x<=room.x+room.w-2;x++)for(let y=room.y+1;y+span<=room.y+room.h-1;y++)layouts.push({axis:"vertical",pads:offsets.map(n=>({x,y:y+n}))})
    }else{
      const offsets=[[-2,-2],[0,-2],[2,-2],[-2,0],[0,0],[2,0],[0,2]];
      for(let cy=room.y+3;cy<=room.y+room.h-3;cy++)for(let cx=room.x+3;cx<=room.x+room.w-3;cx++)layouts.push({axis:"grid",pads:offsets.map(([dx,dy])=>({x:cx+dx,y:cy+dy}))})
    }
    layouts.sort((a,b)=>{
      const ac=a.axis==="horizontal"?(a.pads[0].y-room.y):a.axis==="vertical"?(a.pads[0].x-room.x):(a.pads[0].x+a.pads[0].y);
      const bc=b.axis==="horizontal"?(b.pads[0].y-room.y):b.axis==="vertical"?(b.pads[0].x-room.x):(b.pads[0].x+b.pads[0].y);
      return ac-bc
    });
    for(const layout of layouts){
      if(layout.pads.some(q=>!free(q)))continue;
      const activator=firstFreeCell(world,room,used,q=>layout.pads.every(p=>md(p,q)>=3));
      if(!activator)continue;
      return{axis:layout.axis,pads:layout.pads,activator}
    }
    return null
  }
  function torchSetForRoom(world,room,used){
    const c=centre(room),pts=[{dir:"N",x:c.x,y:room.y+1},{dir:"E",x:room.x+room.w-1,y:c.y},{dir:"S",x:c.x,y:room.y+room.h-1},{dir:"W",x:room.x+1,y:c.y}];
    if(pts.some(q=>world.map[q.y]?.[q.x]!==0||used.has(cell(q.x,q.y))))return null;return pts
  }
  function firstFreeCell(world,room,used,pred=()=>true){
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){const q={x,y};if(world.map[y]?.[x]===0&&!used.has(cell(x,y))&&pred(q))return q}return null
  }
  function optionalEntranceSide(room,gate){if(gate.x<room.x)return"west";if(gate.x>room.x+room.w)return"east";if(gate.y<room.y)return"north";return"south"}
  function makeWeightBridge(world,host,room,gate,used,centreOnly=false){
    const side=optionalEntranceSide(room,gate),center={x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)},horizontal=side==="west"||side==="east";
    // Keep the authored centre first. Narrow or occupied annexes may need
    // the span moved one or more cells; test every legal interior approach
    // before rejecting an otherwise usable generated bridge chamber.
    const centers=[center];
    if(!centreOnly){
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
        if(x===center.x&&y===center.y)continue;
        if(horizontal?(x-2<room.x||x+2>room.x+room.w):(y-2<room.y||y+2>room.y+room.h))continue;
        centers.push({x,y});
      }
      centers.sort((a,b)=>md(a,center)-md(b,center));
    }
    for(const q of centers){const result=tryWeightBridgeLayout(world,host,room,gate,used,side,q.x,q.y);if(result)return result}
    return null;
  }
  function tryWeightBridgeLayout(world,host,room,gate,used,side,cx,cy){
    const pit=[],bridge=[];
    if(side==="west"||side==="east"){
      for(let x=cx-1;x<=cx+1;x++)for(let y=room.y;y<=room.y+room.h;y++){const q={x,y};if(y===cy)bridge.push(q);else pit.push(q)}
    }else{
      for(let y=cy-1;y<=cy+1;y++)for(let x=room.x;x<=room.x+room.w;x++){const q={x,y};if(x===cx)bridge.push(q);else pit.push(q)}
    }
    // Reject an optional puzzle room when its required crossing lane is
    // already occupied by a monster, chest, loot or another placed feature.
    // Floor terrain alone is insufficient: movePlayer checks live collision
    // and can stop before triggerWeightBridge sees the far-side crossing.
    // The entrance and landing tiles matter as much as the three bridge spans.
    const dx=side==="west"?1:side==="east"?-1:0,dy=side==="north"?1:side==="south"?-1:0;
    const sorted=[...bridge].sort((a,b)=>dx?(a.x-b.x)*dx:(a.y-b.y)*dy);
    const approach={x:sorted[0].x-dx,y:sorted[0].y-dy};
    const landing={x:sorted[sorted.length-1].x+dx,y:sorted[sorted.length-1].y+dy};
    const crossing=[approach,...bridge,landing];
    if([...pit,...crossing].some(q=>world.map[q.y]?.[q.x]!==0||q.x<room.x||q.x>room.x+room.w||q.y<room.y||q.y>room.y+room.h))return null;
    if(crossing.some(q=>used.has(cell(q.x,q.y))))return null;
    const reserved=new Set(used);for(const q of [...pit,...crossing])reserved.add(cell(q.x,q.y));
    const far=q=>side==="west"?q.x>cx+2:side==="east"?q.x<cx-2:side==="north"?q.y>cy+2:q.y<cy-2;
    const reward=firstFreeCell(world,room,reserved,far);if(!reward)return null;
    reserved.add(cell(reward.x,reward.y));
    const wallCandidate=q=>{
      if(!far(q)||reserved.has(cell(q.x,q.y))||world.map[q.y]?.[q.x]!==0)return false;
      return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>world.map[q.y+dy]?.[q.x+dx]!==0)
    };
    let bridgeSwitch=null;
    for(let y=room.y+1;y<room.y+room.h&&!bridgeSwitch;y++)for(let x=room.x+1;x<room.x+room.w;x++){const q={x,y};if(!wallCandidate(q)||md(q,reward)<2)continue;bridgeSwitch={x,y};break}
    if(!bridgeSwitch)bridgeSwitch=firstFreeCell(world,room,reserved,q=>far(q)&&md(q,reward)>=2);
    if(!bridgeSwitch)return null;
    for(const q of crossing)used.add(cell(q.x,q.y));used.add(cell(reward.x,reward.y));used.add(cell(bridgeSwitch.x,bridgeSwitch.y));
    gate.type="room";gate.locked=false;gate.hidden=false;gate.weightBridgeGate=true;
    let chest=(host.chests||[]).find(c=>c.roomId===room.id);if(!chest){chest={id:"weight-bridge-chest",...reward,locked:false,active:true,depth:(room.depth||0)+15,roomId:room.id};host.chests.push(chest)}else{chest.x=reward.x;chest.y=reward.y;chest.locked=false;chest.active=true;chest.depth=(room.depth||0)+15}chest.weightBridgeReward=true;chest.r114TrickTreatReward=true;
    const switchId="weight-bridge-rebuild-switch";
    host.switches=host.switches||[];
    host.switches.push({id:switchId,...bridgeSwitch,roomId:room.id,active:true,toggled:false,wallMounted:true,remote:false,shotOnly:true,weightBridgeSwitch:true});
    room.weightBridgeRoom=true;
    return{id:"weight-bridge",roomId:room.id,entranceSide:side,pitTiles:pit,bridgeTiles:bridge,stabilized:false,collapsed:false,rebuilt:false,crossed:false,crossingPlayer:null,rewardPos:{...reward},chestId:chest.id,switchId,switchPos:{...bridgeSwitch},entryPos:{x:gate.x,y:gate.y},stolenItems:[],thiefId:null,thiefDefeated:false,rewardClaimed:false}
  }
  // R366: native arrow-flight and boulder practice in a deliberately clear room.
  // Practice uses the same wind corridor owner and actual torch extinguishing.
  // Quest Hall: a genuine questgiver and shrine, using the campaign ledger.
  // R369: select a native generated cracked-wall passage and its original chest.
  // R371: relocate the actual generated campaign Guardian for repeatable combat.
  function prepareTrainingGuardian(world,host,run){
    if(!run?.tutorialSandbox||run.trainingChamber!=="guardian-basics")return null;
    const target=host.guardian;if(!target?.alive||!host.enemies.includes(target))return null;
    const busy=new Set();
    for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.switches,host.shrines,[host.stalker,host.rescue]])for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))busy.add(cell(q.x,q.y));
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])busy.add(cell(q.x,q.y));
    const rooms=(world.rooms||[]).filter(r=>!r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!(world.sanctuaryRooms||[]).includes(r.id)&&r.id!==world.exitRoomId).sort((a,b)=>Number(a.id!==world.startRoomId)-Number(b.id!==world.startRoomId)||a.depth-b.depth||a.id-b.id);
    for(const room of rooms){
      if((host.enemies||[]).some(e=>e.alive&&e!==target&&W.roomAt(world,e.x,e.y)===room.id))continue;
      const safe=q=>W.roomAt(world,q.x,q.y)===room.id&&W.playerWalkable(world.map,q.x,q.y,host)&&!busy.has(cell(q.x,q.y));
      for(let y=room.y+2;y<room.y+room.h-1;y++)for(let x=room.x+1;x+4<room.x+room.w;x++){
        const lane=Array.from({length:5},(_,i)=>({x:x+i,y}));
        if(!lane.every(safe)||!lane.slice(1,4).some(q=>safe({x:q.x,y:q.y-1})&&safe({x:q.x,y:q.y+1})))continue;
        const spawn=lane[0],q=lane[4];Object.assign(target,q,{x0:q.x,y0:q.y,rx:q.x,ry:q.y,aiState:"idle",lastSeen:null,facing:{x:-1,y:0}});
        room.dangerous=true;
        host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,enemyId:target.id,itemIds:[],collectedIds:[],defeated:false,complete:false};
        host.revision=(host.revision||0)+1;return spawn;
      }
    }
    return null;
  }
  function prepareTrainingSecret(world,host,run){
    if(!run?.tutorialSandbox||run.trainingChamber!=="secret-basics")return null;
    const blocked=new Set();
    for(const list of [host.enemies,host.items,host.generators,host.npcs,host.shops,host.blockingDecor,host.switches,host.shrines,host.traps])for(const q of list||[])if(q&&q.alive!==false&&q.active!==false)blocked.add(cell(q.x,q.y));
    for(const hazard of host.hazardRooms||[])for(const q of hazard.cells||[])blocked.add(cell(q.x,q.y));
    for(const d of host.doors||[]){
      if(d.type!=="secret"||!d.secretPassage||!d.hidden||!d.locked||d.open||d.opening)continue;
      const chest=(host.chests||[]).find(c=>c.id===d.id+"-chest"&&c.active&&!c.opened&&!c.locked),room=world.rooms.find(r=>r.id===d.roomId);
      if(!chest||!room||room.dangerous||room.dedicatedHazard)continue;
      const vec={east:[1,0],west:[-1,0],south:[0,1],north:[0,-1]}[d.side];if(!vec)continue;
      const [dx,dy]=vec,spawn={x:d.x-dx,y:d.y-dy};
      if(W.roomAt(world,spawn.x,spawn.y)!==room.id||!W.playerWalkable(world.map,spawn.x,spawn.y,host)||blocked.has(cell(spawn.x,spawn.y)))continue;
      const route=Array.from({length:5},(_,i)=>({x:d.x+dx*(i+1),y:d.y+dy*(i+1)}));
      if(!route.every(q=>W.playerWalkable(world.map,q.x,q.y,host)&&!blocked.has(cell(q.x,q.y)))||route[4].x!==chest.x||route[4].y!==chest.y)continue;
      host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,doorId:d.id,chestId:chest.id,itemIds:[],collectedIds:[],complete:false};
      if(world.r413Training){
        const id="training-bronze-key";
        host.items.push({id,...route[1],kind:"bronze",active:true,title:"Bronze Key"});
        host.trainingFixture.bronzeId=id;chest.locked=true;
      }
      host.revision=(host.revision||0)+1;return spawn;
    }
    return null;
  }
  function prepareTrainingQuest(world,host,run){
    if(!run?.tutorialSandbox||run.trainingChamber!=="quest-basics")return null;
    const used=new Set();
    for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.switches,host.shrines,host.traps]){
      for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))used.add(cell(q.x,q.y));
    }
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])used.add(cell(q.x,q.y));
    for(const room of world.rooms.filter(r=>r.id===world.startRoomId||r.sanctuary)){
      if(room.dangerous||room.dedicatedHazard)continue;
      const safe=q=>W.roomAt(world,q.x,q.y)===room.id&&W.playerWalkable(world.map,q.x,q.y,host)&&!used.has(cell(q.x,q.y));
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x+5<room.x+room.w;x++){
        const lane=Array.from({length:6},(_,i)=>({x:x+i,y}));if(!lane.every(safe))continue;
        const spawn=lane[0],npc={id:"training-questgiver",...lane[2],roomId:room.id,active:true},shrine={id:"training-quest-shrine",...lane[5],roomId:room.id,active:true};
        host.r349Questgiver=npc;host.shrines=host.shrines||[];host.shrines.push(shrine);
        host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,npcId:npc.id,shrineId:shrine.id,itemIds:[],collectedIds:[],complete:false};
        host.revision=(host.revision||0)+1;return spawn;
      }
    }
    return null;
  }
  function prepareTrainingWind(world,host,run){
    if(!run?.tutorialSandbox||run.trainingChamber!=="wind-basics")return null;
    const used=new Set();
    for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.switches]){
      for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))used.add(cell(q.x,q.y));
    }
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])used.add(cell(q.x,q.y));
    const rooms=world.rooms.filter(r=>!r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!(world.sanctuaryRooms||[]).includes(r.id)&&r.id!==world.exitRoomId&&!roomHasCoreFeature(host,r.id));
    rooms.sort((a,b)=>Number(a.id!==world.startRoomId)-Number(b.id!==world.startRoomId)||a.depth-b.depth||a.id-b.id);
    for(const room of rooms){
      if((host.enemies||[]).some(e=>e.alive&&W.roomAt(world,e.x,e.y)===room.id))continue;
      const safe=q=>W.roomAt(world,q.x,q.y)===room.id&&W.playerWalkable(world.map,q.x,q.y,host)&&!used.has(cell(q.x,q.y));
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x+5<room.x+room.w;x++){
        const lane=Array.from({length:6},(_,i)=>({x:x+i,y}));if(!lane.every(safe))continue;
        const spawn=lane[0],goal=lane[5],corridorCells=lane.slice(1,5);
        // Preserve an existing nest's gameplay fields; the practice lane is
        // its only wind source in this isolated run.
        host.spiderNest={...(host.spiderNest||{}),corridorCells,whistledPlayers:[],extinguishedPlayers:[]};
        const item={id:"training-wind-torch",...goal,kind:"torch",active:true};host.items.push(item);
        host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,goal,itemIds:[item.id],collectedIds:[],complete:false};
        host.revision=(host.revision||0)+1;return spawn;
      }
    }
    return null;
  }
  function prepareTrainingHazard(world,host,run){
    const arrows=run?.trainingChamber==="crossbow-basics";
    if(!run?.tutorialSandbox||(!arrows&&run.trainingChamber!=="boulder-basics"))return null;
    const used=new Set();
    for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.switches]){
      for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))used.add(cell(q.x,q.y));
    }
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])used.add(cell(q.x,q.y));
    const rooms=world.rooms.filter(r=>!r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!(world.sanctuaryRooms||[]).includes(r.id)&&r.id!==world.exitRoomId&&!roomHasCoreFeature(host,r.id));
    rooms.sort((a,b)=>Number(a.id!==world.startRoomId)-Number(b.id!==world.startRoomId)||a.depth-b.depth||a.id-b.id);
    for(const room of rooms){
      if((host.enemies||[]).some(e=>e.alive&&W.roomAt(world,e.x,e.y)===room.id))continue;
      const safe=q=>W.roomAt(world,q.x,q.y)===room.id&&W.playerWalkable(world.map,q.x,q.y,host)&&!used.has(cell(q.x,q.y));
      if(arrows){
        // Stagger both direction and phase. Keep safe stone between lanes.
        const lanes=world.r413Training?[[1,1,0],[3,-1,2],[5,-1,1],[7,1,3]]:[[1,1,0],[3,-1,2]];
        const depth=lanes.length*2;
        for(let y=room.y+1;y+depth<room.y+room.h;y++)for(let x=room.x+1;x+4<room.x+room.w;x++){
          const grid=Array.from({length:depth+1},(_,dy)=>Array.from({length:5},(_,dx)=>({x:x+dx,y:y+dy}))).flat();
          if(!grid.every(safe))continue;
          const cells=[];for(const [offset,direction,group] of lanes)for(let dx=0;dx<5;dx++)cells.push({x:x+dx,y:y+offset,group,laneStart:x,laneEnd:x+4,direction});
          const hazard={id:"training-crossbow-gallery",roomId:room.id,type:"arrows",r298ArrowMechanism:true,cells,groups:4,period:2050,warningMs:780,activeMs:560,phase:0,title:"TRAINING CROSSBOW GALLERY"};
          const spawn={x:x+2,y},goal={x:x+2,y:y+depth};
          // Accept safe crossings anywhere along the complete firing
          // lane for animation, but prevent going around any row's ends.
          if(world.r413Training)for(const row of lanes.map(([offset])=>y+offset)){
            for(let col=room.x;col<=room.x+room.w;col++)if(col<x||col>x+4)world.map[row][col]=1;
          }
          host.hazardRooms.push(hazard);room.dedicatedHazard=true;room.hazardType="arrows";room.dangerous=true;
          const item={id:"training-crossbow-torch",...goal,kind:"torch",active:true};host.items.push(item);
          host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,goal,hazardId:hazard.id,crossings:lanes.map(([offset])=>({x:x+2,y:y+offset})),crossedRows:[],itemIds:[item.id],collectedIds:[],failed:false,complete:false};
          host.revision=(host.revision||0)+1;return spawn;
        }
      }else{
        for(const [dx,dy] of [[1,0],[0,1]])for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
          const lane=Array.from({length:7},(_,i)=>({x:x+i*dx,y:y+i*dy}));if(!lane.every(safe))continue;
          const spawn=lane[0],end=lane[6],escape=[1,-1].map(side=>({x:spawn.x+dy*side,y:spawn.y+dx*side})).find(safe);
          if(!escape)continue;
          const b={id:"training-boulder",roomId:room.id,axis:dx?"horizontal":"vertical",start:{...spawn},end:{...end},x:spawn.x,y:spawn.y,dx:0,dy:0,target:{...end},active:false,triggered:false,cleared:false,warningMs:0,moveMs:0,stepMs:155,damage:2};
          host.boulderTrap=b;room.boulderRoom=true;
          host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,escape,boulderId:b.id,itemIds:[],collectedIds:[],failed:false,complete:false};
          host.revision=(host.revision||0)+1;return spawn;
        }
      }
    }
    return null;
  }
  // R365: use the campaign's weight bridge generator and real switch/thief owners.
  function prepareTrainingBridge(world,host,run){
    if(!run?.tutorialSandbox||run.trainingChamber!=="bridge-basics")return null;
    const used=new Set();
    for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.switches]){
      for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))used.add(cell(q.x,q.y));
    }
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])used.add(cell(q.x,q.y));
    const candidates=world.rooms.filter(r=>r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&r.id!==host.sigilRoomId&&r.id!==host.trader?.roomId&&!roomHasCoreFeature(host,r.id));
    for(const room of candidates){
      const gate=(host.doors||[]).find(d=>d.roomId===room.id&&!d.sigilGate);if(!gate)continue;
      const side=optionalEntranceSide(room,gate),dx=side==="west"?1:side==="east"?-1:0,dy=side==="north"?1:side==="south"?-1:0;
      const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),spawn={x:cx-2*dx,y:cy-2*dy},landing={x:cx+2*dx,y:cy+2*dy};
      if(![spawn,landing].every(q=>W.playerWalkable(world.map,q.x,q.y,host)&&!used.has(cell(q.x,q.y))))continue;
      const b=makeWeightBridge(world,host,room,gate,new Set(used),true);if(!b)continue;
      host.weightBridge=b;
      host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,landing,bridgeId:b.id,itemIds:[],collectedIds:[],complete:false};
      host.revision=(host.revision||0)+1;return spawn;
    }
    return null;
  }
  // R364: place native puzzle fixtures only within a connected, unoccupied room.
  function prepareTrainingPuzzle(world,host,run){
    const memory=run?.trainingChamber==="memory-basics";
    if(!run?.tutorialSandbox||(!memory&&run.trainingChamber!=="torch-basics"))return null;
    const used=new Set();
    for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights]){
      for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))used.add(cell(item.x,item.y));
    }
    for(const hazard of host.hazardRooms||[])for(const q of hazard.cells||[])used.add(cell(q.x,q.y));
    const rooms=(world.rooms||[]).filter(r=>!r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!(world.sanctuaryRooms||[]).includes(r.id)&&r.id!==world.exitRoomId&&!roomHasCoreFeature(host,r.id));
    rooms.sort((a,b)=>Number(a.id!==world.startRoomId)-Number(b.id!==world.startRoomId)||a.depth-b.depth||a.id-b.id);
    for(const room of rooms){
      if((host.enemies||[]).some(e=>e.alive&&W.roomAt(world,e.x,e.y)===room.id))continue;
      const blocked=new Set(used);
      for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++)if(!W.playerWalkable(world.map,x,y,host))blocked.add(cell(x,y));
      const native=memory?(memoryPadLayout(world,room,blocked,5)||memoryPadLayout(world,room,blocked,3)):null;
      const candidates=memory?(native?[native]:[]):[];
      if(!memory){
        const standard=torchSetForRoom(world,room,blocked);if(standard)candidates.push({torches:standard});
        // Compact compass arrangement with two-tile spacing and an open centre.
        for(let y=room.y+2;y<room.y+room.h-1;y++)for(let x=room.x+2;x<room.x+room.w-1;x++){
          const torches=[{dir:"N",x,y:y-2},{dir:"E",x:x+2,y},{dir:"S",x,y:y+2},{dir:"W",x:x-2,y}];
          if(torches.every(q=>W.roomAt(world,q.x,q.y)===room.id&&world.map[q.y]?.[q.x]===0&&!blocked.has(cell(q.x,q.y))))candidates.push({torches});
        }
      }
      for(const layout of candidates){
        const torches=layout.torches,points=memory?[...layout.pads,layout.activator]:torches;
        const reserved=new Set(blocked);for(const p of points)reserved.add(cell(p.x,p.y));
        const spawn=firstFreeCell(world,room,reserved);if(!spawn)continue;reserved.add(cell(spawn.x,spawn.y));
        const reward=firstFreeCell(world,room,reserved);if(!reward)continue;
        const reachable=target=>{
          const forbidden=new Set(points.filter(p=>p!==target).map(p=>cell(p.x,p.y))),queue=[spawn],seen=new Set([cell(spawn.x,spawn.y)]);
          for(let i=0;i<queue.length;i++){const q=queue[i];if(q.x===target.x&&q.y===target.y)return true;
            for(const [dx,dy] of DIRS){const x=q.x+dx,y=q.y+dy,k=cell(x,y);if(seen.has(k)||forbidden.has(k)||W.roomAt(world,x,y)!==room.id||!W.playerWalkable(world.map,x,y,host)||used.has(k))continue;seen.add(k);queue.push({x,y})}
          }return false;
        };
        if(![...points,reward].every(reachable))continue;
        const chest={id:memory?"training-memory-chest":"training-torch-chest",...reward,locked:false,active:false,depth:room.depth||0,roomId:room.id,[memory?"memoryPuzzleReward":"torchPuzzleReward"]:true};
        host.chests.push(chest);
        if(memory){const count=layout.pads.length;host.memoryPuzzle={id:"training-memory-puzzle",roomId:room.id,tiles:layout.pads.map((q,i)=>({...q,index:i,label:String(i+1)})),activator:{...layout.activator},layout:layout.axis,sequence:count===5?[0,3,1,4,2]:[0,2,1],phase:"idle",flashElapsed:0,flashTile:-1,inputIndex:0,padEntryByPlayer:{},solved:false,failures:0,lockdownActive:false,lockdownEntries:0,rewardPos:{...reward},chestId:chest.id};room.memoryPuzzleRoom=true}
        else{host.sequenceTorchPuzzle={id:"training-torch-puzzle",roomId:room.id,sequence:["N","E","S","W"],torches:torches.map(q=>({...q,lit:false})),progress:0,solved:false,failures:0,rewardPos:{...reward},chestId:chest.id};room.sequenceTorchRoom=true}
        host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,puzzleId:memory?host.memoryPuzzle.id:host.sequenceTorchPuzzle.id,chestId:chest.id,itemIds:[],collectedIds:[],complete:false};
        host.revision=(host.revision||0)+1;return spawn;
      }
    }
    return null;
  }
  function installOptionalPuzzles(world,host,run,rooms,used){
    host.bloodClue=null;host.memoryPuzzle=null;host.sequenceTorchPuzzle=null;host.weightBridge=null;const floor=run?.floor||1,seq=torchSequenceFor(run),pool=puzzleRoomPool(world,host,rooms);
    if(floor===C.dungeon.clueFloor){const room=pool[0]||rooms[0],q=room&&freeInRoom(world,room,used);if(room&&q){host.bloodClue={id:"faded-blood-clue",...q,roomId:room.id,sequence:[...seq],seen:false};room.bloodClueRoom=true}}
    const memoryPads=floor===C.dungeon.memoryPuzzleFloor?5:floor===C.dungeon.memoryPuzzleHardFloor?7:0;
    if(memoryPads){for(const room of pool){const layout=memoryPadLayout(world,room,used,memoryPads);if(!layout)continue;const tiles=layout.pads;for(const q of tiles)used.add(cell(q.x,q.y));used.add(cell(layout.activator.x,layout.activator.y));let reward=firstFreeCell(world,room,used,q=>!tiles.some(t=>md(t,q)<2)&&md(layout.activator,q)>=2);if(!reward)reward=centre(room);used.add(cell(reward.x,reward.y));const hard=memoryPads===7,chest={id:hard?"memory-puzzle-chest-seven":"memory-puzzle-chest",...reward,locked:false,active:false,depth:(room.depth||0)+(hard?12:7),roomId:room.id,memoryPuzzleReward:true,r114HardMemory:hard};host.chests.push(chest);host.memoryPuzzle={id:hard?"memory-puzzle-seven":"memory-puzzle",roomId:room.id,tiles:tiles.map((q,i)=>({...q,index:i,label:String(i+1)})),activator:{...layout.activator},layout:layout.axis,sequence:memorySequenceFor(run,memoryPads),phase:"idle",flashElapsed:0,flashTile:-1,inputIndex:0,padEntryByPlayer:{},solved:false,failures:0,lockdownActive:false,lockdownEntries:0,rewardPos:{...reward},chestId:chest.id,hardMode:hard};room.memoryPuzzleRoom=true;room.r114HardMemory=hard;break}}
    if(floor===C.dungeon.torchPuzzleFloor){for(const room of pool){const torches=torchSetForRoom(world,room,used);if(!torches)continue;for(const q of torches)used.add(cell(q.x,q.y));let reward=firstFreeCell(world,room,used,q=>torches.every(t=>md(t,q)>2));if(!reward)continue;used.add(cell(reward.x,reward.y));const chest={id:"sequence-torch-vault",...reward,locked:false,active:false,depth:(room.depth||0)+9,roomId:room.id,torchPuzzleReward:true};host.chests.push(chest);host.sequenceTorchPuzzle={id:"sequence-torch-puzzle",roomId:room.id,sequence:[...seq],torches:torches.map(q=>({...q,lit:false})),progress:0,solved:false,failures:0,rewardPos:{...reward},chestId:chest.id};room.sequenceTorchRoom=true;break}}
    if(floor===C.dungeon.weightBridgeFloor){const choices=world.rooms.filter(r=>r.optional&&r.id!==host.sigilRoomId&&r.id!==host.trader?.roomId).map(room=>({room,gate:(host.doors||[]).find(d=>d.roomId===room.id&&!d.sigilGate)})).filter(x=>x.gate).sort((a,b)=>(b.room.depth||0)-(a.room.depth||0));for(const x of choices){const b=makeWeightBridge(world,host,x.room,x.gate,used);if(b){host.weightBridge=b;break}}}
  }
  function r298ArrowCellState(hazard,cell,elapsed){
    const period=hazard.period||2050,time=Math.max(0,Number(elapsed||0)+Number(hazard.phase||0)),step=Math.floor(time/period),within=time%period;
    const order=[0,2,1,3],group=order[step%4],warningMs=hazard.warningMs||780,flight=hazard.activeMs||560;
    const selected=cell.group===group,progress=(within-warningMs)/flight;
    const length=Math.max(1,cell.laneEnd-cell.laneStart+1),offset=cell.direction>0?cell.x-cell.laneStart:cell.laneEnd-cell.x;
    const bolt=progress*length,active=selected&&progress>=0&&progress<1&&bolt>=offset&&bolt<offset+1;
    return{active,warning:selected&&within<warningMs,group,firing:selected&&progress>=0&&progress<1,progress,bolt,length,direction:cell.direction};
  }
  function r298ArrowCells(room,map){
    const cells=[];let lane=0;
    for(let y=room.y+2;y<room.y+room.h-1;y+=2){
      let start=null;
      for(let x=room.x+1;x<=room.x+room.w;x++){
        const open=x<room.x+room.w&&map?.[y]?.[x]===0;
        if(open&&start===null)start=x;
        if(!open&&start!==null){
          const end=x-1;
          if(end-start>=2){const direction=lane%2? -1:1;for(let k=start;k<=end;k++)cells.push({x:k,y,group:lane%4,laneStart:start,laneEnd:end,direction});lane++}
          start=null;
        }
      }
    }
    return cells;
  }
  // Every block is a permutation: older quadratic modulo patterns could
  // permanently omit entire blade banks (e.g. 3 groups, seed zero).
  function r347HazardGroup(step,groups,seed){
    const block=Math.floor(step/groups),index=step%groups;
    const offset=(seed+block)%groups,reverse=(seed+block)%2===1;
    return (offset+(reverse?groups-1-index:index))%groups;
  }
  // R485: independently timed physical mechanisms. New layouts save the
  // whole footprint, group and local segment; rendering and damage use
  // precisely the same calculated state. Never activate malformed cells.
  // R486: floor-local, saveable activations. Pressure plates only arm on a
  // fresh step; rune mines consume their charge after one visible countdown.
  // The renderer reads this same state without mutating the simulation.
  function r486TriggeredCell(hazard,q){
    const length=hazard.type==="counterweight"||hazard.type==="ironMaw"?3:hazard.type==="runeMine"?4:0;
    return Boolean(length&&q&&Number.isInteger(q.r485Unit)&&q.r485Unit>=0&&q.r485Unit<3&&q.group===q.r485Unit&&q.r485Length===length&&Number.isInteger(q.r485Segment)&&q.r485Segment>=0&&q.r485Segment<length);
  }
  function r486ActivationState(hazard,q,elapsed){
    const off={active:false,warning:false,group:-1,progress:0,stage:"idle",cycle:-1};
    if(!r486TriggeredCell(hazard,q)||!Number.isFinite(elapsed))return off;
    const mine=hazard.type==="runeMine",warning=mine?1200:1100,duration=mine?650:600,
      row=(Array.isArray(hazard.r486Activations)?hazard.r486Activations:[]).find(r=>r?.unit===q.r485Unit);
    if(!row)return off;
    const base={...off,group:q.group,cycle:Number.isInteger(row.serial)?row.serial:-1};
    if(mine&&row.spent===true)return {...base,stage:"spent"};
    if(!Number.isFinite(row.startedAt)||elapsed<row.startedAt)return base;
    const age=elapsed-row.startedAt,plate=!mine&&q.r485Segment===0;
    // The outer jaws release before the centre bites. Each strike has
    // its own full warning, including if a second player enters mid-cycle.
    if(hazard.type==="ironMaw"){
      const middle=q.r485Segment===1,local=age-(middle?1800:0);
      if(local<0)return {...base,stage:"armed"};
      if(local<1250)return {...base,warning:true,stage:"warning",progress:local/1250};
      if(local<1800)return {...base,active:true,stage:"active",progress:(local-1250)/550};
      return {...base,stage:age<5000?"recover":"idle"};
    }
    if(age<warning)return {...base,warning:true,stage:"warning",progress:age/warning};
    if(age<warning+duration)return {...base,active:!plate,stage:plate?"pressed":"active",progress:(age-warning)/duration};
    if(mine)return {...base,stage:"spent"};
    return {...base,stage:age<warning+duration+1800?"recover":"idle"};
  }
  function r486AdvanceGalleryTriggers(world,host,players,elapsed){
    if(!Number.isFinite(elapsed)||elapsed<0)return;
    const people=(players||[]).filter(p=>p&&p.health>0&&Number.isInteger(p.x)&&Number.isInteger(p.y));
    for(const hazard of host.hazardRooms||[]){
      if(!["counterweight","runeMine","ironMaw"].includes(hazard.type))continue;
      const mine=hazard.type==="runeMine",cells=(hazard.cells||[]).filter(q=>r486TriggeredCell(hazard,q)),
        units=[...new Set(cells.map(q=>q.r485Unit))],local=people.filter(p=>W.roomAt(world,p.x,p.y)===hazard.roomId&&!inSanctuary(world,p.x,p.y));
      for(const unit of units){
        const tileSet=cells.filter(q=>q.r485Unit===unit),length=mine?4:3;
        if(tileSet.length!==length||new Set(tileSet.map(q=>q.r485Segment)).size!==length)continue;
        const occupied=local.some(p=>tileSet.some(q=>(mine||hazard.type==="ironMaw"||q.r485Segment===0)&&p.x===q.x&&p.y===q.y));
        let row=(Array.isArray(hazard.r486Activations)?hazard.r486Activations:[]).find(r=>r?.unit===unit);
        if(!row){
          if(!occupied)continue;
          if(!Array.isArray(hazard.r486Activations))hazard.r486Activations=[];
          hazard.r486Activations.push({unit,startedAt:elapsed,serial:1,held:true,spent:false});continue;
        }
        if(mine&&row.spent===true)continue;
        // Never replay an already-started mine or surprise the player if a
        // restored clock is older than its saved timestamp.
        if(Number.isFinite(row.startedAt)&&elapsed<row.startedAt){
          row.startedAt=null;row.spent=mine;row.held=occupied;continue;
        }
        if(Number.isFinite(row.startedAt)){
          const age=elapsed-row.startedAt;
          if(mine&&age>=1850){row.spent=true;row.startedAt=null;continue}
          if(!mine&&age>=(hazard.type==="ironMaw"?5000:3500))row.startedAt=null;
        }
        if(occupied&&row.held!==true&&!Number.isFinite(row.startedAt)){
          row.startedAt=elapsed;row.serial=(Number.isSafeInteger(row.serial)&&row.serial>=0?row.serial:0)+1;
        }
        row.held=occupied;
      }
    }
  }
  function r485HazardState(hazard,q,elapsed){
    const off={active:false,warning:false,group:-1,progress:0,stage:"idle",cycle:-1};
    if(!q||!Number.isInteger(q.group)||!Number.isInteger(q.r485Segment)||!Number.isInteger(q.r485Length))return off;
    const groups=Number(hazard.groups),period=Number(hazard.period),warning=Number(hazard.warningMs),duration=Number(hazard.activeMs),phase=Number(hazard.phase||0),time=Number(elapsed);
    if(!Number.isInteger(groups)||groups<1||groups>4||q.group<0||q.group>=groups||!Number.isFinite(period)||period<=0||!Number.isFinite(warning)||warning<800||!Number.isFinite(duration)||duration<300||!Number.isFinite(phase)||!Number.isFinite(time))return off;
    const t=Math.max(0,time+phase),cycle=Math.floor(t/period),within=t%period,group=cycle%groups,reverse=Math.floor(cycle/groups)%2===1;
    let delay=0,hold=duration;
    if(hazard.type==="crusher"){if(q.r485Length!==2||q.r485Segment<0||q.r485Segment>1)return off}
    else if(hazard.type==="gasVent"){
      if(q.r485Length!==5||q.r485Segment<0||q.r485Segment>4)return off;
      // Central nozzle erupts first; surrounding tiles visibly charge for
      // an additional 320ms. The gas then persists on the arms briefly.
      delay=q.r485Segment===0?0:320;hold=q.r485Segment===0?duration:duration+100;
    }else if(hazard.type==="arcRune"){
      if(q.r485Length!==3||q.r485Segment<0||q.r485Segment>2)return off;
      delay=(reverse?2-q.r485Segment:q.r485Segment)*270;
    }else if(hazard.type==="gravewheel"){
      // Rotate one safe quadrant through four fully warned strikes.
      if(q.r485Length!==4||q.r485Segment<0||q.r485Segment>3||period!==4*(warning+duration))return off;
      const pulse=Math.floor(within/(warning+duration)),local=within%(warning+duration),
        safeSegment=[0,1,3,2][reverse?3-pulse:pulse],selected=q.group===group,
        safe=selected&&q.r485Segment===safeSegment,active=selected&&!safe&&local>=warning,
        prep=selected&&!safe&&local<warning;
      return {active,warning:prep,group,cycle:cycle*4+pulse,reverse,pulse,
        stage:safe?"safe":active?"active":prep?"warning":"idle",
        progress:active?(local-warning)/duration:prep?local/warning:0};
    }else if(hazard.type==="echoSeal"){
      if(q.r485Length!==4||q.r485Segment<0||q.r485Segment>3)return off;
      // Two distinct strikes; each has its own amber warning and contact cycle.
      // The quiet interval is long enough to clear the ordinary damage cooldown.
      const second=warning+duration+1350,secondWarning=second-900;
      if(second+duration>=period)return off;
      const selected=q.group===group,pulse=within>=secondWarning?1:0,start=pulse?second:warning,
        prepStart=pulse?secondWarning:0,active=selected&&within>=start&&within<start+duration,
        prep=selected&&within>=prepStart&&within<start;
      return {active,warning:prep,group,cycle:cycle*2+pulse,reverse:false,pulse,
        stage:active?"active":prep?"warning":selected?"recover":"idle",
        progress:active?(within-start)/duration:prep?(within-prepStart)/(start-prepStart):0};
    }else if(hazard.type==="flameJet"){
      if(q.r485Length!==3||q.r485Segment<0||q.r485Segment>2||duration<=520+300)return off;
      // A directional flame grows along the whole conduit and remains hot
      // until the shared cutoff, unlike a travelling isolated arc.
      delay=q.r485Segment*260;hold=duration-delay;
    }else if(hazard.type==="aegisLattice"){
      if(q.r485Length!==2||q.r485Segment<0||q.r485Segment>1)return off;
      // Adjacent emitters discharge in turn, reversing on each bank’s next turn.
      delay=(reverse?1-q.r485Segment:q.r485Segment)*550;
    }else if(hazard.type==="gloomPrism"){
      if(q.r485Length!==2||q.r485Segment<0||q.r485Segment>1)return off;
      // Both linked lenses drain active light during the same charge.
    }else if(hazard.type==="alarmConduit"){
      if(q.r485Length!==3||q.r485Segment<0||q.r485Segment>2)return off;
      // Three linked resonators ring in order; a shared charge raises alert only once.
      delay=(reverse?2-q.r485Segment:q.r485Segment)*350;
    }else if(hazard.type==="siphonGrate"){if(q.r485Length!==3||q.r485Segment<0||q.r485Segment>2)return off}
    else return off;
    const start=warning+delay,end=start+hold;if(end>=period)return off;
    const selected=q.group===group,active=selected&&within>=start&&within<end,prep=selected&&within<start;
    return {active,warning:prep,group,cycle,reverse,stage:active?"active":prep?"warning":selected&&within>=end?"recover":"idle",
      progress:active?(within-start)/hold:prep?within/start:0};
  }
  function hazardCellState(hazard,x,y,elapsed=0){
    if(["counterweight","runeMine","ironMaw"].includes(hazard?.type))return r486ActivationState(hazard,(hazard.cells||[]).find(q=>q.x===x&&q.y===y),Number(elapsed));
    if(["crusher","gasVent","arcRune","siphonGrate","echoSeal","flameJet","gloomPrism","aegisLattice","alarmConduit","gravewheel"].includes(hazard?.type)){
      return r485HazardState(hazard,(hazard.cells||[]).find(q=>q.x===x&&q.y===y),elapsed);
    }
    if(hazard?.type==="arrows"&&hazard.r298ArrowMechanism&&hazard.r341Disabled)return {active:false,warning:false,firing:false,group:-1,progress:0};
    if(hazard?.r298ArrowMechanism&&hazard.type==="arrows"){const cell=(hazard.cells||[]).find(q=>q.x===x&&q.y===y);if(cell)return r298ArrowCellState(hazard,cell,elapsed);return{active:false,warning:false,group:-1}}
    if(!hazard||(hazard.cells||[]).every(q=>q.x!==x||q.y!==y))return{active:false,warning:false,group:-1};
    const period=hazard.period||2300,warningMs=hazard.warningMs||700,activeMs=hazard.activeMs||620,groups=Math.max(2,hazard.groups||2),time=Math.max(0,Number(elapsed||0)+Number(hazard.phase||0)),step=Math.floor(time/period),within=time%period,seed=Math.max(0,Math.floor(Number(hazard.r114PatternSeed)||0)),group=hazard.r114Unpredictable?r347HazardGroup(step,groups,seed):step%groups,cell=(hazard.cells||[]).find(q=>q.x===x&&q.y===y),selected=cell?.group===group;
    return{active:Boolean(selected&&within>=warningMs&&within<warningMs+activeMs),warning:Boolean(selected&&within<warningMs),group}
  }
  // Blade galleries use spaced transverse banks with clear recovery lanes.
  function r297BladeBankCell(room,x,y){
    const width=room.w-1,height=room.h-1;
    if(width<3||height<3)return true;
    const horizontal=width>=height,along=horizontal?x-room.x:y-room.y,across=horizontal?y-room.y:x-room.x;
    const length=horizontal?width:height,breadth=horizontal?height:width;
    if(along<=1||along>=length||across<=1||across>=breadth)return false;
    const banks=[Math.max(2,Math.round(length*.30)),Math.min(length-1,Math.round(length*.70))];
    if(length>=13)banks.push(Math.round(length*.50));
    return banks.includes(along);
  }
  // Deterministic gallery variants preserve the horizontal launcher renderer.
  function r461GalleryCells(room,map,type,variant){
    const cells=[];
    if(type==="arrows"){
      const lanes=r298ArrowCells(room,map);
      return lanes.filter(c=>variant!==2||((c.y-room.y)/2)%3!==2).map(c=>({...c,direction:variant===1?-c.direction:c.direction}));
    }
    const horizontal=room.w>=room.h;
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
      if(map?.[y]?.[x]!==0)continue;
      const along=horizontal?x-room.x:y-room.y,across=horizontal?y-room.y:x-room.x;
      const breadth=(horizontal?room.h:room.w)-1;
      if(type==="blade"){
        if(!r297BladeBankCell(room,x,y))continue;
        if(variant===1&&across===(along%2?2:breadth-1))continue;
        if(variant===2&&across===Math.floor(breadth/2))continue;
      }else if(variant===1&&across%3===0||type==="embers"&&variant===2&&along%3===0)continue;
      cells.push({x,y,group:type==="embers"?(x+y)%2:along%3});
    }
    return cells;
  }
  // R485: entire physical units (press pairs, vent crosses and three-cell
  // conductors) are either placed intact or rejected. Sparse islands preserve
  // a permanently safe cardinal network connecting every open threshold.
  function r485GalleryLayout(room,map,type,variant,entrances,blocked){
    if(!["crusher","gasVent","arcRune","counterweight","runeMine","siphonGrate","echoSeal","flameJet","gloomPrism","aegisLattice","alarmConduit","ironMaw","gravewheel"].includes(type))return [];
    const key=(x,y)=>x+","+y,inside=(x,y)=>x>=room.x&&x<=room.x+room.w&&y>=room.y&&y<=room.y+room.h;
    const dirs=[[1,0],[-1,0],[0,1],[0,-1]],open=(x,y)=>inside(x,y)&&map?.[y]?.[x]===0;
    const legal=(x,y)=>open(x,y)&&x>=room.x+2&&x<=room.x+room.w-2&&y>=room.y+2&&y<=room.y+room.h-2&&
      !blocked?.has(key(x,y))&&!entrances.some(e=>Math.abs(e.x-x)+Math.abs(e.y-y)<=2);
    const points=[];for(let y=room.y+2;y<=room.y+room.h-2;y++)for(let x=room.x+2;x<=room.x+room.w-2;x++)points.push({x,y});
    // Sort this bounded room-local list without changing the dungeon PRNG.
    const hash=q=>((Math.imul(q.x+variant*13,73856093)^Math.imul(q.y+variant*17,19349663))>>>0);
    points.sort((a,b)=>hash(a)-hash(b)||a.y-b.y||a.x-b.x);
    const cells=[],occupied=new Set();
    function connected(next){
      const danger=new Set([...occupied,...next.map(q=>key(q.x,q.y))]);
      const all=[];for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++)if(open(x,y)&&!danger.has(key(x,y)))all.push({x,y});
      if(!all.length)return false;
      const start=entrances[0]||all[0],seen=new Set([key(start.x,start.y)]),queue=[start];
      for(let i=0;i<queue.length;i++)for(const [dx,dy] of dirs){
        const x=queue[i].x+dx,y=queue[i].y+dy,k=key(x,y);
        if(!seen.has(k)&&!danger.has(k)&&open(x,y)){seen.add(k);queue.push({x,y})}
      }
      // Not just entrance connectivity: no safe cell can become an island.
      if(all.some(q=>!seen.has(key(q.x,q.y))))return false;
      return next.every(q=>queue.some(z=>Math.abs(z.x-q.x)+Math.abs(z.y-q.y)<=2));
    }
    let cluster=0;
    for(const a of points){
      if(cluster>=3)break;
      const horizontal=(variant+a.x+a.y)%2===0,dx=horizontal?1:0,dy=horizontal?0:1;
      const offsets=type==="gasVent"?[[0,0],...dirs]:(type==="crusher"||type==="gloomPrism"||type==="aegisLattice")?[[0,0],[dx,dy]]:(type==="runeMine"||type==="echoSeal"||type==="gravewheel")?[[0,0],[1,0],[0,1],[1,1]]:type==="siphonGrate"?[[0,0],[dx,dy],[-dy,dx]]:[[0,0],[dx,dy],[dx*2,dy*2]];
      const next=offsets.map(([ox,oy],i)=>({x:a.x+ox,y:a.y+oy,group:cluster,r485Unit:cluster,r485Segment:i,r485Length:offsets.length,r485Axis:horizontal?"h":"v"}));
      if(next.some(q=>!legal(q.x,q.y)||occupied.has(key(q.x,q.y))||dirs.some(([vx,vy])=>occupied.has(key(q.x+vx,q.y+vy)))))continue;
      if(!connected(next))continue;
      for(const q of next){cells.push(q);occupied.add(key(q.x,q.y))}cluster++;
    }
    // Compact rooms must support at least one complete unit, not a lone
    // fragment pretending to be an operating mechanism.
    return cells;
  }
  function r485GalleryTypes(floor,count){
    const legacy=["blade","embers","arrows"];
    if(floor<8)return Array.from({length:count},(_,i)=>legacy[(floor+i)%legacy.length]);
    const newer=["crusher","gasVent","arcRune"],i=(floor-8)%3;
    const result=[floor%2===0?"blade":"embers","arrows",newer[i]];
    if(count>=4)result.push(newer[(i+1)%3]);
    return result.slice(0,count);
  }
  // Introduce a new mechanism progressively, while retaining crossbow
  // trials on later floors and the original boulder floor.
  function r486GalleryTypes(floor,count){
    const schedule={
      5:["arrows","counterweight"],6:["blade","runeMine"],7:["arrows","siphonGrate"],
      8:["blade","arrows","crusher"],9:["embers","arrows","gasVent"],10:["blade","arrows","arcRune"],
      11:["arrows","counterweight","siphonGrate"],
      12:["arrows","crusher","gasVent","runeMine"],13:["arrows","blade","arcRune","counterweight"],
      14:["arrows","embers","gasVent","siphonGrate"],15:["arrows","crusher","arcRune","runeMine"]
    };
    return (schedule[floor]||r485GalleryTypes(floor,count)).slice(0,count);
  }
  // R492 extends the late campaign without changing the existing gallery budget.
  function r492GalleryTypes(floor,count,run=null){
    const plan=r486GalleryTypes(floor,count).map(type=>floor===12&&type==="gasVent"?"aegisLattice":floor===13&&type==="blade"?"echoSeal":floor===14&&type==="embers"?"flameJet":floor===15&&type==="crusher"?"gloomPrism":type);
    // R505: new non-daily campaigns vary one repeat mechanism on the
    // final four floors. Keep the crossbow and signature new gallery.
    // Old checkpoints and daily challenges keep their established plan.
    if(run?.r505GalleryMix!==1||run.daily||run.tutorialSandbox||typeof run.seed!=="string"||!run.seed||plan.length!==4)return plan;
    // New non-daily runs alone receive the alarm gallery; existing seeds and daily plans retain their original schedule.
    // Reserve one in four seed buckets. The other three retain the R505 roll.
    if(floor===14&&run.r507AlarmMix===1&&W.hashString(run.seed+"-R507-ALARM-F14")%4===0){
      plan[3]="alarmConduit";
      return plan;
    }
    // Only new campaigns can roll this fourth slot. Use upper hash bits
    // so it does not follow the floor 14 alarm's low-bit pattern.
    if(floor===15&&run.r511MawMix===1&&!run.specialMode&&!run.tutorial&&
       (W.hashString(run.seed+"-R511-MAW-F15")>>>16)%4===0){
      plan[3]="ironMaw";
      return plan;
    }
    // New campaigns only; earlier saves and daily seeds retain their roster.
    if(floor===13&&run.r517GravewheelMix===1&&!run.specialMode&&!run.tutorial&&
       (W.hashString(run.seed+"-R517-GRAVEWHEEL-F13")>>>12)%4===0){
      plan[3]="gravewheel";return plan;
    }
    const alternatives={12:["runeMine","counterweight","siphonGrate"],13:["counterweight","crusher","runeMine"],14:["siphonGrate","counterweight","echoSeal"],15:["runeMine","flameJet","aegisLattice"]}[floor];
    if(!alternatives||plan[3]!==alternatives[0])return plan;
    plan[3]=alternatives[W.hashString(run.seed+"-R505-GALLERY-F"+floor)%alternatives.length];
    return plan;
  }
  // Keep two tiles of breathing room at every open room threshold.
  function r462SafeGallery(room,map,type,variant,blocked=null){
    const entrances=[];
    for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++){
      if(map?.[y]?.[x]!==0)continue;
      if((x===room.x&&map[y]?.[x-1]===0)||(x===room.x+room.w&&map[y]?.[x+1]===0)||(y===room.y&&map[y-1]?.[x]===0)||(y===room.y+room.h&&map[y+1]?.[x]===0))entrances.push({x,y});
    }
    const safe=c=>map?.[c.y]?.[c.x]===0&&!blocked?.has(`${c.x},${c.y}`)&&!entrances.some(e=>Math.abs(e.x-c.x)+Math.abs(e.y-c.y)<=2);
    if(["crusher","gasVent","arcRune","counterweight","runeMine","siphonGrate","echoSeal","flameJet","gloomPrism","aegisLattice","alarmConduit","ironMaw","gravewheel"].includes(type))return r485GalleryLayout(room,map,type,variant,entrances,blocked);
    const cells=r461GalleryCells(room,map,type,variant);
    if(type!=="arrows")return cells.filter(safe);
    // Reject whole lanes, never leave a projectile crossing a protected gap.
    return cells.filter(c=>cells.every(q=>q.y!==c.y||q.laneStart!==c.laneStart||q.laneEnd!==c.laneEnd||safe(q)));
  }
  // Match the live gentle-opening owner: Floor 1 protects depths 0–2; later floors protect depths 0–1.
  const r490GalleryBeyondGentleOpening=(room,floor)=>Number(room?.depth||0)>(Number(floor)===1?2:1);
  // Emergency hazards are optional when no safe chamber exists. Never
  // sacrifice a start, exit, threshold, quest, shrine or an only passage.
  function r490EnsureSafeEmergencyGallery(world,host,floor,origin="stage6"){
    if(!world||!host)return false;
    const existing=host.hazardRooms||[];
    if(existing.some(h=>h?.v142WardenCleansed===true||h?.cells?.length))return false;
    const busy=new Set([world.startRoomId,world.exitRoomId,host.sigilRoomId,
      ...[host.trader,host.startShop,host.spiderNest,host.rescue,host.bloodClue,host.memoryPuzzle,
        host.sequenceTorchPuzzle,host.weightBridge,...(host.generators||[]),...(host.arenas||[]),
        ...(host.timedRooms||[]),...(host.shops||[]),...(host.shrines||[])].map(q=>q?.roomId)].filter(id=>id!=null).map(Number));
    if(host.guardian)busy.add(Number(W.roomAt(world,host.guardian.x,host.guardian.y)));
    const blocked=lootForbiddenCells(host);
    for(const q of [world.start,world.exit,host.guardian,host.rescue,host.trader,host.startShop,...(host.items||[]),
      ...(host.chests||[]),...(host.generators||[]),...(host.switches||[]),...(host.shops||[]),
      ...(host.shrines||[]),...(host.enemies||[]),...(host.blockingDecor||[]),...(world.wallLights||[])]){
      if(Number.isInteger(q?.x)&&Number.isInteger(q?.y))blocked.add(cell(q.x,q.y));
    }
    const doors=(host.doors||[]).filter(q=>Number.isInteger(q?.x)&&Number.isInteger(q?.y));
    const rooms=(world.rooms||[]).filter(r=>r&&r490GalleryBeyondGentleOpening(r,floor)&&!busy.has(Number(r.id))&&!r.sanctuary&&!r.sigilRoom&&!r.spiderNest)
      .sort((a,b)=>Number(Boolean(b.dedicatedHazardReserved))-Number(Boolean(a.dedicatedHazardReserved))||b.w*b.h-a.w*a.h||a.id-b.id);
    const walk=(x,y)=>world.map?.[y]?.[x]===0&&!blocked.has(cell(x,y));
    for(const room of rooms){
      const points=r462SafeGallery(room,world.map,"embers",0,blocked).filter(q=>
        // All eight surrounding tiles are safe walking space: a single ember
        // cannot sever a route even if this is an unusually compact room.
        q.x>=room.x+2&&q.x<=room.x+room.w-2&&q.y>=room.y+2&&q.y<=room.y+room.h-2
        && Number(W.roomAt(world,q.x,q.y))===Number(room.id)
        && !doors.some(d=>md(d,q)<=2)
        && [-1,0,1].every(dx=>[-1,0,1].every(dy=>walk(q.x+dx,q.y+dy))));
      points.sort((a,b)=>md(a,centre(room))-md(b,centre(room))||a.y-b.y||a.x-b.x);
      if(!points.length)continue;
      const q=points[0];
      host.hazardRooms=existing.filter(h=>h?.cells?.length||h?.v142WardenCleansed===true);
      host.hazardRooms.push({id:"hazard-"+floor+"-"+origin+"-fallback",roomId:room.id,type:"embers",
        cells:[{x:q.x,y:q.y,group:0}],groups:2,period:2550,warningMs:850,activeMs:650,phase:0,
        title:"EMBER-TILE VAULT",r489CanonicalGallery:true,r490SafeEmergencyGallery:true});
      room.dedicatedHazard=true;room.dedicatedHazardReserved=true;room.hazardType="embers";room.dangerous=true;
      delete host.r490HazardOmission;return true;
    }
    host.r490HazardOmission="no-safe-emergency-gallery";
    return false;
  }
  // R478: match each intended gallery type to a compatible, unique room
  // before placing any hazards. Rejected crossbow lanes must not consume the
  // crossbow slot. Reassign earlier choices when a later slot has fewer valid
  // rooms. Keep every doorway exclusion and never force an unsafe emergency.
  function r478PlanHazardRooms(world,floor,count,choices,emergency,intended=null,blocked=null){
    const legacy=["blade","embers","arrows"],types=intended?[...new Set([...intended,...legacy,"crusher","gasVent","arcRune","counterweight","runeMine","siphonGrate","echoSeal","flameJet","gloomPrism","aegisLattice"])]:legacy,primary=choices.map(q=>({room:q.room,primary:true})),seen=new Set(primary.map(q=>q.room.id));
    const pool=[...primary,...emergency.filter(room=>!seen.has(room.id)).map(room=>({room,primary:false}))];
    const slots=Array.from({length:count},(_,i)=>({i,type:intended?.[i]||types[(floor+i)%types.length]})),owners=new Map(),plan=new Map(),layouts=new Map();
    function layout(slot,candidate){
      const key=slot.i+":"+slot.type+":"+candidate.room.id;
      if(!layouts.has(key)){
        const v=(floor+slot.i+candidate.room.id)%3;
        let cells=[];
        for(const variant of [v,...[0,1,2].filter(x=>x!==v)]){
          cells=r462SafeGallery(candidate.room,world.map,slot.type,variant,blocked);
          if(cells.length)break;
        }
        layouts.set(key,cells);
      }
      return layouts.get(key);
    }
    function assign(slot,candidates,visited=new Set()){
      // Prefer an unused room to rearranging an already valid placement.
      // Lazily cache only layouts that are actually considered.
      for(const q of candidates)if(!visited.has(q.room.id)&&!owners.has(q.room.id)&&layout(slot,q).length){
        owners.set(q.room.id,slot);plan.set(slot.i,{...q,type:slot.type,cells:layout(slot,q),i:slot.i});return true;
      }
      for(const q of candidates){
        if(visited.has(q.room.id)||!owners.has(q.room.id)||!layout(slot,q).length)continue;visited.add(q.room.id);
        const prior=owners.get(q.room.id);
        if(prior&&assign(prior,candidates,visited)){
          owners.set(q.room.id,slot);plan.set(slot.i,{...q,type:slot.type,cells:layout(slot,q),i:slot.i});return true;
        }
      }
      return false;
    }
    for(const slot of slots)assign(slot,primary);
    for(const slot of slots)if(!plan.has(slot.i))assign(slot,pool);
    // Exceptionally compact maps may not admit a requested type anywhere.
    // Preserve safe hazard count if possible, never invent a projectile lane.
    for(const slot of slots)if(!plan.has(slot.i)){
      const usedTypes=new Set([...plan.values()].map(q=>q.type));
      const alternates=[...types].sort((a,b)=>Number(usedTypes.has(a))-Number(usedTypes.has(b)));
      for(const type of alternates)if(assign({...slot,type},pool))break;
    }
    return [...plan.values()].sort((a,b)=>a.i-b.i);
  }
  function installDedicatedHazardRooms(world,host,run,rooms,used){
    const floor=Math.max(1,run?.floor||1),count=floor>=12?4:floor>=8?3:floor>=3?2:1,busy=new Set([world.startRoomId,world.exitRoomId,host.sigilRoomId,host.trader?.roomId,host.startShop?.roomId,host.spiderNest?.roomId].filter(x=>x!=null));
    for(const g of host.generators||[])busy.add(g.roomId);for(const a of host.arenas||[])busy.add(a.roomId);for(const t of host.timedRooms||[])busy.add(t.roomId);if(host.rescue)busy.add(host.rescue.roomId);if(host.guardian)busy.add(W.roomAt(world,host.guardian.x,host.guardian.y));
    for(const feature of [host.bloodClue,host.memoryPuzzle,host.sequenceTorchPuzzle,host.weightBridge])if(feature?.roomId!=null)busy.add(feature.roomId);
    const hardHazardEligible=(room,minW=6,minH=5)=>Boolean(room&&r490GalleryBeyondGentleOpening(room,floor)&&!room.sanctuary&&!room.sigilRoom&&!room.spiderNest&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=minW&&room.h>=minH),hazardEligible=(room,minW=8,minH=7)=>Boolean(hardHazardEligible(room,minW,minH)&&!busy.has(room.id)),reservedHazardRooms=(world.rooms||[]).filter(room=>Boolean(room?.dedicatedHazardReserved&&hazardEligible(room,2,2))),reservedHazardRoomIds=new Set(reservedHazardRooms.map(room=>room.id)),primaryHazardRooms=rooms.filter(room=>!reservedHazardRoomIds.has(room.id)&&hazardEligible(room)),fallbackHazardRooms=reservedHazardRooms.length+primaryHazardRooms.length>=count?[]:(world.rooms||[]).filter(room=>hazardEligible(room)&&!reservedHazardRoomIds.has(room.id)&&!primaryHazardRooms.some(candidate=>candidate.id===room.id)),strictHazardRoomIds=new Set([...reservedHazardRooms,...primaryHazardRooms,...fallbackHazardRooms].map(room=>room.id)),relaxedHazardRooms=reservedHazardRooms.length+primaryHazardRooms.length+fallbackHazardRooms.length>=count?[]:(world.rooms||[]).filter(room=>hazardEligible(room,6,5)&&!strictHazardRoomIds.has(room.id)),shuffleHazardRooms=list=>list.map(room=>({room,key:world.random()})).sort((a,b)=>a.key-b.key),choices=[...shuffleHazardRooms(reservedHazardRooms),...shuffleHazardRooms(primaryHazardRooms),...shuffleHazardRooms(fallbackHazardRooms),...shuffleHazardRooms(relaxedHazardRooms)];host.hazardRooms=[];
    const emergency=(world.rooms||[]).filter(r=>hardHazardEligible(r,2,2)&&!busy.has(r.id)).sort((a,b)=>Number(Boolean(b.dedicatedHazardReserved))-Number(Boolean(a.dedicatedHazardReserved)));
    const blocked=new Set([...(host.doors||[]),...(host.items||[]),...(host.chests||[]),...(host.generators||[]),...(host.switches||[]),...(host.shrines||[]),...(host.shops||[]),...(world.wallLights||[]),...((host.blockingDecor)||[])].filter(q=>Number.isInteger(q?.x)&&Number.isInteger(q?.y)).map(q=>cell(q.x,q.y)));
    // Locked doors may not be discoverable as open map thresholds. Enforce
    // the same breathing space for every actual doorway before planning lanes.
    for(const d of host.doors||[])if(Number.isInteger(d?.x)&&Number.isInteger(d?.y)){
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(Math.abs(dx)+Math.abs(dy)<=2)blocked.add(cell(d.x+dx,d.y+dy));
    }
    const intended=floor>=5?r492GalleryTypes(floor,count,run):null;
    const placements=r478PlanHazardRooms(world,floor,count,choices,emergency,intended,blocked);
    for(const {room,type,cells,i,primary} of placements){
      const profiles={crusher:{period:2950,warningMs:1100,activeMs:610,title:"CEILING PRESS GALLERY"},gasVent:{period:3150,warningMs:1050,activeMs:630,title:"POISON VENT CHAMBER"},arcRune:{period:3000,warningMs:1000,activeMs:390,title:"ARC RUNE CONDUITS"},counterweight:{period:3500,warningMs:1100,activeMs:600,title:"COUNTERWEIGHT HAMMER GALLERY"},runeMine:{period:1850,warningMs:1200,activeMs:650,title:"RUNE MINE CHAMBER"},siphonGrate:{period:2950,warningMs:1250,activeMs:700,title:"SIPHON GRATE VAULT"},echoSeal:{period:4200,warningMs:1150,activeMs:350,title:"ECHO SEAL CHAMBER"},flameJet:{period:3500,warningMs:1150,activeMs:1250,title:"DRAGON-FLAME CONDUITS"},gloomPrism:{period:3600,warningMs:1400,activeMs:850,title:"GLOOM PRISM GALLERY"},aegisLattice:{period:3400,warningMs:1250,activeMs:500,title:"AEGIS LATTICE GALLERY"},alarmConduit:{period:3700,warningMs:1500,activeMs:600,title:"ALARM CONDUIT GALLERY"},ironMaw:{period:5000,warningMs:1250,activeMs:550,title:"IRON MAW GALLERY"},gravewheel:{period:5800,warningMs:950,activeMs:500,title:"GRAVEWHEEL CHAMBER"}};
      const profile=profiles[type],groups=profile?Math.max(...cells.map(q=>q.group))+1:type==="embers"?2:type==="blade"?3:4,mechanism=type==="arrows"?cells:[];
      const hazard={r298ArrowMechanism:mechanism.length>0,id:primary?`hazard-${floor}-${i}`:`hazard-${floor}-emergency-${i}`,roomId:room.id,type,cells,groups,period:type==="arrows"?2050:type==="blade"?2300:2550,warningMs:type==="arrows"?780:700,activeMs:type==="embers"?760:560,phase:Math.floor(world.random()*1200),title:type==="blade"?"PENDULUM BLADE GALLERY":type==="embers"?"EMBER-TILE VAULT":"ARROW-SLIT CROSSING",...(profile||{}),r489CanonicalGallery:true};
      host.hazardRooms.push(hazard);room.dedicatedHazard=true;room.hazardType=type;room.dangerous=true;
      // Reserve every mechanism footprint, including complete legacy crossbow lanes.
      for(const q of cells)used.add(cell(q.x,q.y));
      // Reserve guards for normal galleries, not compact safety fallbacks.
      const guardSpace=Array.from({length:Math.max(0,room.h-1)},(_,y)=>y+room.y+1).some(y=>Array.from({length:Math.max(0,room.w-1)},(_,x)=>x+room.x+1).some(x=>world.map[y]?.[x]===0&&!used.has(cell(x,y))));
      if(primary&&guardSpace){const q=freeInRoom(world,room,used),hp=10+floor*2,armour=5+floor;host.enemies.push({id:`archive-knight-${floor}-${i}`,...q,kind:"knight",hp,maxHp:hp,armor:armour,maxArmor:armour,alive:true,aiState:"idle",facing:{x:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:980,attackCooldown:800,chargeCooldown:999999,healCooldown:999999,flash:0,hpBarMs:0,knight:true,meleeOnly:true,moveSpeedScale:1.18})}
    }

    // R67 intentionally does not restore ordinary FIRE/SPIKE/SHOCK traps.
    // Dedicated galleries now also include presses, localized gas and runic
    // conduits. Do not restore untelegraphed ordinary floor traps.

  }

  function installSkeletonHorde(world,host,run,rooms,used){
    const floor=Math.max(1,run?.floor||1),busy=new Set([world.startRoomId,world.exitRoomId,host.sigilRoomId,host.trader?.roomId,host.startShop?.roomId,host.spiderNest?.roomId].filter(x=>x!=null));
    for(const h of host.hazardRooms||[])busy.add(h.roomId);for(const g of host.generators||[])busy.add(g.roomId);for(const a of host.arenas||[])busy.add(a.roomId);for(const t of host.timedRooms||[])busy.add(t.roomId);if(host.rescue)busy.add(host.rescue.roomId);
    const eligible=r=>!r.optional&&!r.sanctuary&&!r.sigilRoom&&!busy.has(r.id);
    const ranked=rooms.filter(r=>eligible(r)&&r.w>=8&&r.h>=7).map(r=>({r,key:world.random()})).sort((a,b)=>a.key-b.key);
    // The gentle-opening owner intentionally removes hordes at depths 0–1
    // (and all hordes on floor 1). Preserve seeded ranking/RNG but choose
    // only a genuinely surviving room on later floors.
    let room=ranked.find(({r})=>floor===1||Number(r.depth||0)>1)?.r||null;
    // The featured floor-seven horde must not disappear for compact layouts.
    // Prefer a free, non-optional deep room with a full cohort's capacity;
    // never occupy a shop, sanctuary, puzzle objective or dedicated gallery.
    if(!room&&floor===7){
      room=rooms.filter(r=>eligible(r)&&Number(r.depth||0)>1&&r.w>=5&&r.h>=5&&
        !roomHasCoreFeature(host,r.id)&&![host.memoryPuzzle,host.sequenceTorchPuzzle,host.weightBridge,host.bloodClue].some(q=>q?.roomId===r.id)&&
        Array.from({length:r.h-1},(_,y)=>r.y+y+1).reduce((n,y)=>n+Array.from({length:r.w-1},(_,x)=>r.x+x+1).filter(x=>world.map[y]?.[x]===0&&!used.has(cell(x,y))).length,0)>=12)
        .sort((a,b)=>b.w*b.h-a.w*a.h||b.depth-a.depth||a.id-b.id)[0]||null;
    }
    host.skeletonHorde=null;if(!room)return null;room.skeletonHorde=true;room.dangerous=true;room.theme=room.theme==="SPIDER_NEST"?room.theme:"MOSS_CRYPT";
    const available=[];for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(world.map[y]?.[x]===0&&!used.has(cell(x,y)))available.push({x,y});
    const wanted=Math.min(12,8+floor),ids=[];for(let i=0;i<wanted&&available.length;i++){const pick=Math.floor(world.random()*available.length),q=available.splice(pick,1)[0];used.add(cell(q.x,q.y));const hp=2;host.enemies.push({id:`bone-horde-${floor}-${i}`,...q,kind:"skeleton",hp,maxHp:hp,alive:true,aiState:"idle",facing:{x:i%2?1:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:680+Math.floor(world.random()*360),attackCooldown:850+Math.floor(world.random()*300),chargeCooldown:999999,healCooldown:999999,flash:0,hpBarMs:0,skeleton:true,skeletonHordeId:`bone-horde-floor-${floor}`});ids.push(`bone-horde-${floor}-${i}`)}
    host.skeletonHorde={id:`bone-horde-floor-${floor}`,roomId:room.id,enemyIds:ids,revealed:false,cleared:false};return host.skeletonHorde
  }
  function expandSigilAnnex(world,room,gate){
    if(!room||!gate)return false;const targetW=12,targetH=9;if(room.w>=targetW&&room.h>=targetH)return true;const old={x:room.x,y:room.y,w:room.w,h:room.h},side=gate.x<room.x?"west":gate.x>room.x+room.w?"east":gate.y<room.y?"north":"south";
    let x1=old.x,y1=old.y;if(side==="east")x1=old.x+old.w-targetW;else if(side!=="west")x1=Math.floor(old.x+old.w/2-targetW/2);if(side==="south")y1=old.y+old.h-targetH;else if(side!=="north")y1=Math.floor(old.y+old.h/2-targetH/2);const x2=x1+targetW,y2=y1+targetH;
    if(x1<2||y1<2||x2>=C.worldWidth-2||y2>=C.worldHeight-2)return false;const inOld=(x,y)=>x>=old.x&&x<=old.x+old.w&&y>=old.y&&y<=old.y+old.h;
    for(let y=y1-1;y<=y2+1;y++)for(let x=x1-1;x<=x2+1;x++){if(inOld(x,y)||x===gate.x&&y===gate.y)continue;if(world.map[y]?.[x]!==1)return false}
    for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){world.map[y][x]=0;world.optionalCells?.add(cell(x,y))}room.x=x1;room.y=y1;room.w=targetW;room.h=targetH;room.theme="IRON_KEEP";room.sigilGreatHall=true;return true
  }

  function decorate(world,host,run){
    host.worldRef=world;
    const used=new Set([cell(world.start.x,world.start.y),cell(world.exit.x,world.exit.y)]);
    for(const i of host.items||[])used.add(cell(i.x,i.y));for(const e of host.enemies||[])used.add(cell(e.x,e.y));for(const c of host.chests||[])used.add(cell(c.x,c.y));
    const rooms=deepRooms(world),ordinary=roomDoorSet(world);
    // Reserve dedicated-hazard capacity before later room owners claim the
    // same spaces. The reservation is deterministic and does not consume RNG.
    // Floors 1-2 require one dedicated hazard room; floors 3-5 require two.
    const reserveFloor=Math.max(1,Number(run?.floor||1));
    const hazardReserveCount=reserveFloor>=12?4:reserveFloor>=8?3:reserveFloor>=3?2:1;
    const hauntedCorridorRoomIds=new Set([world.hauntedCorridor?.a,world.hauntedCorridor?.b].filter(id=>id!=null));
    const hazardReserveSort=list=>[...list].sort((a,b)=>(b.w*b.h)-(a.w*a.h)||Number(b.depth||0)-Number(a.depth||0)||Number(a.id)-Number(b.id));
    const hazardReserveLarge=hazardReserveSort(rooms.filter(room=>room&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=6&&room.h>=5));
    const hazardReserveLargeIds=new Set(hazardReserveLarge.map(room=>room.id));
    const hazardReserveCompact=hazardReserveSort(rooms.filter(room=>room&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=3&&room.h>=3&&!hazardReserveLargeIds.has(room.id)));
    const hazardReserveNonOptionalIds=new Set([...hazardReserveLarge,...hazardReserveCompact].map(room=>room.id));
    const hazardReserveOptional=hazardReserveSort((world.rooms||[]).filter(room=>room?.optional&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=3&&room.h>=3&&!hazardReserveNonOptionalIds.has(room.id)));
    const hazardReservePreferredIds=new Set([...hazardReserveLarge,...hazardReserveCompact,...hazardReserveOptional].map(room=>room.id));
    const hazardReserveTiny=hazardReserveSort(rooms.filter(room=>room&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=2&&room.h>=2&&!hazardReservePreferredIds.has(room.id)));
    const hazardReserveTinyIds=new Set(hazardReserveTiny.map(room=>room.id));
    const hazardReserveOptionalTiny=hazardReserveSort((world.rooms||[]).filter(room=>room?.optional&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=2&&room.h>=2&&!hazardReservePreferredIds.has(room.id)&&!hazardReserveTinyIds.has(room.id)));
    const hazardReserveCoveredIds=new Set([...hazardReservePreferredIds,...hazardReserveTinyIds,...hazardReserveOptionalTiny.map(room=>room.id)]);
    const hazardReserveAnyTiny=hazardReserveSort((world.rooms||[]).filter(room=>room&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=2&&room.h>=2&&!hazardReserveCoveredIds.has(room.id)));
    const hazardReservePriority=list=>[
      ...list.filter(room=>!hauntedCorridorRoomIds.has(room.id)),
      ...list.filter(room=>hauntedCorridorRoomIds.has(room.id))
    ];
    // Dedicated hazard count is mandatory. Prefer large/compact rooms first.
    // A final 2x2 emergency tier covers unusually narrow generated floors while
    // still excluding start/exit and reserving the room before later owners.
    const hazardReserveRooms=[
      ...hazardReservePriority(hazardReserveLarge),
      ...hazardReservePriority(hazardReserveCompact),
      ...hazardReservePriority(hazardReserveOptional),
      ...hazardReservePriority(hazardReserveTiny),
      ...hazardReservePriority(hazardReserveOptionalTiny),
      ...hazardReservePriority(hazardReserveAnyTiny)
    ].slice(0,hazardReserveCount);
    const hazardReservedRoomIds=new Set(hazardReserveRooms.map(room=>room.id));
    for(const room of hazardReserveRooms)room.dedicatedHazardReserved=true;
    const featureRooms=rooms.filter(room=>!hazardReservedRoomIds.has(room.id));
    host.doors=[...ordinary,...(host.doors||[])];
    host.doors.forEach(d=>{inferDoorGeometry(world,d);d.open=false;d.opening=false;d.openingStart=0;d.openAt=0});

    // Every room gets a visible threshold door. Optional branches are then assigned distinct lock mechanics.
    const bonus=host.doors.filter(d=>d.type!=="room");
    bonus.forEach((d,i)=>{if(i<C.dungeon.secretRooms){d.type="secret";d.locked=true;d.hidden=true}else if(i===C.dungeon.secretRooms){d.type="switch";d.locked=true;d.hidden=false}else{d.type="bronze";d.locked=true;d.hidden=false}});
    // A Bronze Key pays for the optional room entrance. Any reward chest inside
    // that bronze-gated room is therefore unlocked and must not charge a second key.
    const bronzeRewardRooms=new Set(bonus.filter(d=>d.type==="bronze").map(d=>d.roomId));
    for(const chest of host.chests||[])if(bronzeRewardRooms.has(chest.roomId)){chest.locked=false;chest.bronzeDoorReward=true}
    // Additional hidden wall passages create optional shortcuts/loot pockets without touching the mandatory route.
    carveSecretPassages(world,host,used,run);

    world.sanctuaryRooms=[];world.wallLights=[];
    const occupiedEnemyRooms=new Set((host.enemies||[]).filter(enemy=>enemy?.alive!==false).map(enemy=>W.roomAt(world,enemy.x,enemy.y)).filter(id=>id>=0));
    const secretOrOptionalDoorRooms=new Set((host.doors||[]).filter(door=>door&&(door.type==="secret"||door.type==="bronze"||door.hidden)).map(door=>Number(door.roomId)).filter(id=>id>=0));
    const rewardChestRooms=new Set((host.chests||[]).filter(chest=>chest?.active!==false).map(chest=>Number(chest.roomId)).filter(id=>id>=0));
    const reservedSanctuaryRooms=new Set([host.trader?.roomId,host.startShop?.roomId].map(Number).filter(id=>Number.isFinite(id)&&id>=0));
    const sanctuaryProtectedEnemy=enemy=>Boolean(enemy&&(enemy.follower||enemy.guardian||enemy.ccgBoss||enemy.deathStalker||enemy.voidStalker||enemy.lostAdventurer||enemy.sigilDefender||enemy.treasureGoblin));
    const sanctuaryStructuralSafe=r=>Boolean(r&&r.id!==world.startRoomId&&r.id!==world.exitRoomId&&!r.sigilRoom&&!r.dedicatedHazardReserved&&!reservedSanctuaryRooms.has(Number(r.id)));
    const sanctuarySafeBase=r=>Boolean(sanctuaryStructuralSafe(r)&&!occupiedEnemyRooms.has(r.id));
    const sanctuaryEligible=r=>Boolean(sanctuarySafeBase(r)&&!r.optional&&!secretOrOptionalDoorRooms.has(Number(r.id))&&!rewardChestRooms.has(Number(r.id)));
    const sanctuaryRelocatable=r=>Boolean(sanctuaryStructuralSafe(r)&&!(host.enemies||[]).some(enemy=>enemy?.alive!==false&&W.roomAt(world,enemy.x,enemy.y)===r.id&&sanctuaryProtectedEnemy(enemy)));
    const sanctuaryDesired=Math.max(0,Math.min(Number(C.dungeon.sanctuaryRooms)||0,Math.max(0,(world.rooms||[]).length-2)));
    // Space the two safe refuges across the dungeon, rather than accepting
    // two neighbouring rooms merely because they happen to be eligible first.
    // Require intervening rooms on the corridor graph AND a physical gap
    // between room boundaries. Never put refuges beside one another.
    const SANCTUARY_MIN_GRAPH_HOPS=3,SANCTUARY_MIN_ROOM_GAP=18;
    const sanctuaryCandidates=[],sanctuaryCandidateIds=new Set();
    const addSanctuaryCandidates=(list,allowOccupied=false,tier=0)=>{
      for(const room of list||[]){
        if(!room||sanctuaryCandidateIds.has(room.id)||!(allowOccupied?sanctuaryRelocatable(room):sanctuarySafeBase(room)))continue;
        sanctuaryCandidateIds.add(room.id);sanctuaryCandidates.push({room,tier});
      }
    };
    addSanctuaryCandidates(featureRooms.filter(sanctuaryEligible).slice(-Math.min(12,featureRooms.length)),false,0);
    addSanctuaryCandidates(featureRooms.filter(r=>sanctuarySafeBase(r)&&!r.optional&&!secretOrOptionalDoorRooms.has(Number(r.id))),false,1);
    addSanctuaryCandidates(featureRooms.filter(sanctuarySafeBase),false,2);
    addSanctuaryCandidates((world.rooms||[]).filter(r=>sanctuaryRelocatable(r)&&!r.optional&&!secretOrOptionalDoorRooms.has(Number(r.id))),true,3);
    addSanctuaryCandidates((world.rooms||[]).filter(sanctuaryRelocatable),true,4);
    const sanctuaryNeighbourIds=new Map((world.rooms||[]).filter(Boolean).map(r=>[r.id,[]]));
    for(const edge of world.edges||[]){
      if(sanctuaryNeighbourIds.has(edge.a)&&sanctuaryNeighbourIds.has(edge.b)){
        sanctuaryNeighbourIds.get(edge.a).push(edge.b);sanctuaryNeighbourIds.get(edge.b).push(edge.a);
      }
    }
    const sanctuaryHopCache=new Map();
    const sanctuaryHops=(a,b)=>{
      if(!sanctuaryHopCache.has(a)){
        const distances=new Map([[a,0]]),queue=[a];
        for(let at=0;at<queue.length;at++){
          const id=queue[at];for(const next of sanctuaryNeighbourIds.get(id)||[]){
            if(distances.has(next))continue;
            distances.set(next,distances.get(id)+1);queue.push(next);
          }
        }
        sanctuaryHopCache.set(a,distances);
      }
      return sanctuaryHopCache.get(a).get(b)??-1;
    };
    const sanctuaryRoomGap=(a,b)=>Math.max(0,a.x-b.x-b.w,b.x-a.x-a.w)+Math.max(0,a.y-b.y-b.h,b.y-a.y-a.h);
    const sanctuaryFarEnough=(a,b)=>sanctuaryHops(a.id,b.id)>=SANCTUARY_MIN_GRAPH_HOPS&&sanctuaryRoomGap(a,b)>=SANCTUARY_MIN_ROOM_GAP;
    const sanctuaryPool=[];
    if(sanctuaryDesired&&sanctuaryCandidates.length){
      // Choose the best PAIR from all eligible tiers, not a greedy pair of
      // nearby rooms. Prioritise safe ordinary rooms, then route separation,
      // then physical distance. This is deterministic and consumes no RNG.
      let bestPair=null;
      for(let i=0;i<sanctuaryCandidates.length;i++)for(let j=i+1;j<sanctuaryCandidates.length;j++){
        const a=sanctuaryCandidates[i],b=sanctuaryCandidates[j];
        if(!sanctuaryFarEnough(a.room,b.room))continue;
        const candidate={a,b,tier:Math.max(a.tier,b.tier),tierSum:a.tier+b.tier,hops:sanctuaryHops(a.room.id,b.room.id),gap:sanctuaryRoomGap(a.room,b.room)};
        if(!bestPair||candidate.tier<bestPair.tier||
          (candidate.tier===bestPair.tier&&(candidate.tierSum<bestPair.tierSum||
            (candidate.tierSum===bestPair.tierSum&&(candidate.hops>bestPair.hops||
              (candidate.hops===bestPair.hops&&candidate.gap>bestPair.gap))))))bestPair=candidate;
      }
      if(bestPair&&sanctuaryDesired>1)sanctuaryPool.push(bestPair.a.room,bestPair.b.room);
      else sanctuaryPool.push(sanctuaryCandidates[0].room);
      // If a future mode asks for more than two refuges, every additional
      // room must also satisfy the same separation rule from all previous ones.
      for(const candidate of sanctuaryCandidates){
        if(sanctuaryPool.length>=sanctuaryDesired)break;
        if(sanctuaryPool.includes(candidate.room)||!sanctuaryPool.every(room=>sanctuaryFarEnough(room,candidate.room)))continue;
        sanctuaryPool.push(candidate.room);
      }
    }
    const sanctuaryTarget=sanctuaryPool.length;
    const relocateSanctuaryEnemies=room=>{
      const movers=(host.enemies||[]).filter(enemy=>enemy?.alive!==false&&W.roomAt(world,enemy.x,enemy.y)===room.id&&!sanctuaryProtectedEnemy(enemy));
      if(!movers.length)return;
      const targets=(world.rooms||[]).filter(candidate=>candidate&&candidate.id!==room.id&&candidate.id!==world.startRoomId&&candidate.id!==world.exitRoomId&&!candidate.sanctuary&&!candidate.sigilRoom&&!candidate.dedicatedHazardReserved&&!reservedSanctuaryRooms.has(Number(candidate.id)));
      for(const enemy of movers){
        const old=cell(enemy.x,enemy.y);let destination=null;
        for(const target of targets){destination=firstFreeCell(world,target,used);if(destination)break}
        if(!destination)continue;
        used.delete(old);used.add(cell(destination.x,destination.y));
        enemy.x=destination.x;enemy.y=destination.y;enemy.rx=destination.x;enemy.ry=destination.y;
        if(enemy.x0!=null)enemy.x0=destination.x;if(enemy.y0!=null)enemy.y0=destination.y;
      }
    };
    for(let i=0;i<sanctuaryTarget;i++){
      const room=sanctuaryPool[i];if(!room)continue;relocateSanctuaryEnemies(room);room.sanctuary=true;world.sanctuaryRooms.push(room.id);
      for(const q of wallTorchPositions(room))world.wallLights.push({...q,roomId:room.id,radius:10,permanent:true,kind:"sanctuary"});
    }
    const activeFeatureRooms=featureRooms.filter(room=>!room.sanctuary);
    const lightPool=rooms.filter(r=>!r.sanctuary&&r.id!==world.exitRoomId);
    for(let i=0;i<Math.min(C.dungeon.wallTorchRooms,lightPool.length);i++){
      const room=lightPool[(i*5+2)%lightPool.length];if(!room)continue;for(const q of wallTorchPositions(room).slice(0,1))world.wallLights.push({...q,roomId:room.id,radius:7,permanent:true,kind:"wall"});
    }

    // R67: ordinary single-tile FIRE/SPIKE/SHOCK traps are retired from
    // procedural generation. Only dedicated hazard rooms own floor hazards.
    // Keeping this array empty preserves compatibility for older readers
    // without allowing unqualified trap placements back into a run.
    host.traps=[];

    host.generators=[];
    const genCount=PGR.objectiveFor(run)==="generators"?C.dungeon.generatorCount:Math.min(2,C.dungeon.generatorCount);
    for(let i=0;i<Math.min(genCount,activeFeatureRooms.length);i++){
      const room=activeFeatureRooms[i],q=freeInRoom(world,room,used);host.generators.push({id:`gen${i}`,...q,roomId:room.id,hp:5+(run.floor||1),maxHp:5+(run.floor||1),alive:true,spawnCooldown:6000+Math.floor(world.random()*2500),spawnKills:0,spawnTotal:0});
    }

    host.shrines=[];
    for(let i=0;i<Math.min(2,rooms.length);i++){const room=rooms[(i*6+4)%rooms.length],q=freeInRoom(world,room,used);host.shrines.push({id:`shrine${i}`,...q,roomId:room.id,active:true})}

    host.switches=[];
    const switchDoor=host.doors.find(d=>d.type==="switch");if(switchDoor){const room=rooms[Math.min(rooms.length-1,5)]||rooms[0],q=freeWallSwitchPosition(world,room,used);host.switches.push({id:"switch0",...q,active:true,toggled:false,doorId:switchDoor.id,wallMounted:true,remote:false})}
    const remoteSecret=host.doors.find(d=>d.type==="secret"&&d.hidden);if(remoteSecret&&rooms.length){const room=rooms[Math.min(rooms.length-1,8)]||rooms[0],q=freeWallSwitchPosition(world,room,used);host.switches.push({id:"remote-secret-switch",...q,active:true,toggled:false,doorId:remoteSecret.id,wallMounted:true,remote:true,revealSecret:true})}

    host.deathCaches=[];
    // Per-floor persistent knowledge/state. These reset only when a new floor is generated.
    host.radarSigilSeen=null;host.radarSigilGateSeen=null;host.defeatedDeathStalkers=[];

    host.arenas=[]; // The cancelled arena cannot spawn or seal doors in the solo campaign.
    host.timedRooms=[];if(activeFeatureRooms.length>3){const room=activeFeatureRooms[Math.floor(activeFeatureRooms.length*.7)];host.timedRooms.push({id:"timed0",roomId:room.id,triggered:false,cleared:false,timeLeft:30000,rewarded:false})}

    const obj=PGR.objectiveFor(run);
    host.objective={type:obj,progress:0,target:obj==="keys"?C.keyTarget:obj==="generators"?host.generators.length:obj==="rescue"?1:obj==="explore_guardian"?70:1,complete:false};
    host.rescue=null;if(obj==="rescue"&&activeFeatureRooms.length){const room=activeFeatureRooms[0],q=freeInRoom(world,room,used);host.rescue={id:"rescue0",...q,roomId:room.id,name:"Trapped CCG Scout",found:false,following:false,rescued:false,x0:q.x,y0:q.y}}

    host.guardian=null;
    if(obj==="guardian"||obj==="explore_guardian"){
      const room=world.rooms[world.exitRoomId],q=freeInRoom(world,room,used);host.guardian={id:"guardian0",...q,kind:"guardian",hp:16+run.floor*4,maxHp:16+run.floor*4,alive:true,aiState:"idle",facing:{x:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:900,attackCooldown:850,chargeCooldown:1200,healCooldown:999999,flash:0,guardian:true,weakness:run.floor%2?"fire":"shock"};host.enemies.push(host.guardian)
    }

    // Champion enemies have more health, distinct weaknesses and better drops.
    const normal=host.enemies.filter(e=>!e.follower&&!e.guardian);for(let i=0;i<Math.min(5,normal.length);i++){
      const e=normal[(i*6+2)%normal.length];if(!e)continue;e.champion=true;e.kind=e.kind||"champion";e.maxHp=Math.ceil(e.maxHp*1.8);e.hp=e.maxHp;e.weakness=["fire","energy","shock","physical"][i%4];e.championName=["Grave Baron","Crypt Tyrant","Obsidian Warden","Iron Overlord","Blood Butcher"][i%5];
    }

    // Treasure goblin: kill it before it escapes for high-rarity loot.
    if(rooms.length>4){const room=rooms[Math.floor(rooms.length*.4)],q=freeInRoom(world,room,used);host.enemies.push({id:"treasure-goblin",...q,kind:"treasure",hp:4,maxHp:4,alive:true,aiState:"idle",facing:{x:1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:700,attackCooldown:999999,chargeCooldown:0,healCooldown:999999,flash:0,treasureGoblin:true,escapeMs:22000})}

    // The Sigil chamber uses a generated optional annex rather than an ordinary BSP room.
    // Optional annexes are carved as isolated one-door pockets, so sealing this gate cannot sever
    // the main dungeon route even when unrelated corridors cross elsewhere in the carved map.
    const sigilChoices=world.rooms.filter(r=>r.optional&&!r.dedicatedHazardReserved).map(room=>({room,gate:host.doors.find(d=>d.roomId===room.id&&d.type!=="room")})).filter(x=>x.gate).sort((a,b)=>(b.room.w*b.room.h)-(a.room.w*a.room.h)||((b.room.depth||0)-(a.room.depth||0)));
    const sigilChoice=sigilChoices[0]||null,wardenRoom=sigilChoice?.room||null;
    host.sigilRoomId=wardenRoom?.id??null;host.sigilLockdown=false;host.sigilResolved=false;host.sigilDropPos=null;host.sigilDefenderIds=[];host.sigilGateIds=[];
    if(wardenRoom&&sigilChoice?.gate){
      const gate=sigilChoice.gate;gate.type="room";gate.hidden=false;gate.discovered=true;gate.locked=true;gate.open=false;gate.opening=false;gate.sigilGate=true;gate.sigilAnnex=true;host.sigilGateIds=[gate.id];wardenRoom.sigilRoom=true;wardenRoom.sigilAnnex=true;
      expandSigilAnnex(world,wardenRoom,gate);
      // Later optional passage carving can occasionally graze an annex wall. Reseal the
      // annex perimeter here, preserving only its intentional Sigil gate.
      for(let y=wardenRoom.y-1;y<=wardenRoom.y+wardenRoom.h+1;y++)for(let x=wardenRoom.x-1;x<=wardenRoom.x+wardenRoom.w+1;x++){const edge=x===wardenRoom.x-1||x===wardenRoom.x+wardenRoom.w+1||y===wardenRoom.y-1||y===wardenRoom.y+wardenRoom.h+1;if(!edge||(x===gate.x&&y===gate.y)||W.roomAt?.(world,x,y)>=0)continue;if(world.map[y]?.[x]===0)world.map[y][x]=1}
      // Any treasure already generated in the annex becomes part of the chamber reward rather than
      // demanding a bronze key after the mandatory fight.
      for(const chest of host.chests||[])if(chest.roomId===wardenRoom.id){chest.locked=false;chest.sigilReward=true}
      const q=freeInRoom(world,wardenRoom,used),hp=14+(run.floor||1)*4;
      host.sigilWarden={id:"sigil-warden",...q,kind:"guardian",hp,maxHp:hp,alive:true,aiState:"idle",facing:{x:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:780,attackCooldown:720,chargeCooldown:1100,healCooldown:999999,flash:0,exitWarden:true,sigilDefender:true,weakness:(run.floor||1)%2?"physical":"energy",championName:"Sigil Warden"};
      host.enemies.push(host.sigilWarden);host.sigilDefenderIds.push(host.sigilWarden.id);
      const defenderTarget=C.dungeon.sigilDefendersMin+Math.min(2,Math.floor(Math.max(0,(run.floor||1)-1)/2)),pool=["guard","hunter","ranger","charger"];
      for(let i=0;i<defenderTarget;i++){const z=freeInRoom(world,wardenRoom,used),kind=pool[i%pool.length],dhp=4+(run.floor||1)+Math.floor(i/2);const e={id:`sigil-defender-${i}`,...z,kind,hp:dhp,maxHp:dhp,alive:true,aiState:"idle",facing:{x:i%2?1:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:650+i*80,attackCooldown:700+i*70,chargeCooldown:900,healCooldown:999999,flash:0,hpBarMs:0,sigilDefender:true,champion:i===defenderTarget-1,championName:i===defenderTarget-1?"Sigil Praetorian":undefined};host.enemies.push(e);host.sigilDefenderIds.push(e.id)}
    }
    host.exitSigilCollected=false;host.exitSigilDropped=false;

    // Dungeon shops. Floor 1 has one hidden trader. Floors 2-5 add a guaranteed shop near
    // the floor entrance while still retaining one hidden trader elsewhere on the map.
    host.shops=[];host.trader=null;host.startShop=null;
    const traderRoom=[...world.rooms].filter(r=>r.optional&&!r.sanctuary&&r.id!==host.sigilRoomId&&!r.dedicatedHazardReserved).sort((a,b)=>(b.depth||0)-(a.depth||0))[0]||featureRooms.find(r=>!r.sanctuary&&r.id!==world.exitRoomId&&!r.dedicatedHazardReserved)||null;
    if(traderRoom){const q=freeInRoom(world,traderRoom,used);host.trader={id:"secret-artefact-trader",...q,roomId:traderRoom.id,active:true,cost:C.stalker.flaskArtefacts,shopType:"hidden",title:"SECRET ARTEFACT TRADER",scorePurchases:0,sold:{potion:false,bronze:false,torch:false,ammo:false,armour:false,weapon:false}};host.shops.push(host.trader);traderRoom.traderRoom=true}
    if((run.floor||1)>1){const startRoom=world.rooms[world.startRoomId],q=startRoom&&freeNear(world,startRoom,world.start,used,2,5);if(startRoom&&q){host.startShop={id:`floor-${run.floor}-entrance-shop`,...q,roomId:startRoom.id,active:true,cost:C.stalker.flaskArtefacts,shopType:"entrance",title:`FLOOR ${run.floor} SUPPLY DESK`,scorePurchases:0,sold:{potion:false,bronze:false,torch:false,ammo:false,armour:false,weapon:false}};host.shops.push(host.startShop);startRoom.shopRoom=true}}

    // One jackpot treasure room appears on exactly one randomly selected floor from 2–5 per run.
    host.jackpotTreasureRoom=null;
    if((run.floor||1)===(run.treasureFloor||0)){
      const treasureRoom=[...world.rooms].filter(r=>r.optional&&r.id!==host.sigilRoomId&&r.id!==host.trader?.roomId).sort((a,b)=>(b.w*b.h)-(a.w*a.h))[0]||rooms.find(r=>r.id!==world.startRoomId&&r.id!==world.exitRoomId);
      if(treasureRoom){treasureRoom.theme="TREASURE_VAULT";treasureRoom.jackpotRoom=true;host.jackpotTreasureRoom={roomId:treasureRoom.id,discovered:false};const prizes=["xpOrb","credits","xpOrb","game","health","xpOrb","credits","armour","potion","weapon","teleport","credits"];for(let i=0;i<prizes.length;i++){const q=freeInRoom(world,treasureRoom,used);host.items.push({id:`jackpot-${run.floor}-${i}`,...q,kind:prizes[i],active:true,title:prizes[i]==="xpOrb"?"TREASURE XP ORB":prizes[i]==="credits"?"TREASURE GOLD COIN":"TREASURE CACHE"})}}
    }

    // V10.2 retains the optional puzzle chain. These rooms never replace the mandatory objective or Sigil route.
    installOptionalPuzzles(world,host,run,featureRooms,used);

    // A rare windy corridor can feed one adjoining Dustweb Nest. Spiders are
    // numerous and mobile, but each has exactly 1 HP and a small vermin reward
    // so the room is tense without becoming an XP-level shortcut.
    host.spiderNest=null;
    if(world.hauntedCorridor){
      const haunted=world.hauntedCorridor,candidates=[world.rooms[haunted.a],world.rooms[haunted.b]].filter(room=>room&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&!room.dedicatedHazardReserved&&!roomHasCoreFeature(host,room.id)).sort((a,b)=>(b.depth||0)-(a.depth||0)),room=candidates[0];
      if(room){
        for(const candidate of [world.rooms[haunted.a],world.rooms[haunted.b]])if(candidate?.spiderNest&&candidate!==room){candidate.spiderNest=false;candidate.theme=candidate.originalTheme||"C64_ARCHIVE"}
        haunted.roomId=room.id;room.theme="SPIDER_NEST";room.spiderNest=true;room.dangerous=true;room.verminRoom=true;
        const cells=[];for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(world.map[y]?.[x]===0&&!used.has(cell(x,y)))cells.push({x,y});
        const wanted=Math.max(10,Math.min(18,Math.floor(room.w*room.h/6)+7)),spawned=[];
        for(let i=0;i<wanted&&cells.length;i++){const pick=Math.floor(world.random()*cells.length),q=cells.splice(pick,1)[0];used.add(cell(q.x,q.y));const e={id:`dustweb-spider-${run.floor||1}-${i}`,...q,kind:"spider",hp:1,maxHp:1,alive:true,aiState:"idle",facing:{x:i%2?1:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:520+Math.floor(world.random()*420),attackCooldown:760+Math.floor(world.random()*420),chargeCooldown:999999,healCooldown:999999,flash:0,hpBarMs:0,spider:true,vermin:true,xpValue:10,scoreValue:15,spiderNestId:haunted.id};host.enemies.push(e);spawned.push(e.id)}
        host.spiderNest={id:haunted.id,roomId:room.id,corridorCells:haunted.cells.map(q=>({...q})),enemyIds:spawned,revealed:false,cleared:false,whistledPlayers:[],extinguishedPlayers:[]};
      }else world.hauntedCorridor=null
    }

    installDedicatedHazardRooms(world,host,run,rooms,used);
    installSkeletonHorde(world,host,run,rooms,used);

    // Count Veyr remains separate from ordinary enemies. A Banishment Flask can make him vulnerable briefly.
    const {countRoom:stalkRoom,deathRoom:deathStalkerRoom}=selectWardenSpawnRooms(world,host,rooms,run),sq=freeInRoom(world,stalkRoom,used);
    host.stalker={id:"count-loadula",name:C.stalker.name,...sq,x0:sq.x,y0:sq.y,active:false,seen:false,awake:false,moveCooldown:C.stalker.moveMs,stunMs:0,vulnerableMs:0,hp:C.stalker.banishHpBase+(run.floor||1)*2,maxHp:C.stalker.banishHpBase+(run.floor||1)*2,spawnTimer:(run.modifier?.id==="STALKER_ACTIVE"?9000:C.stalker.spawnDelayMs),near:false};

    // Exactly one Death Stalker exists on every floor. Only this explicit class uses ordinary-fire immunity.
    host.voidStalkers=[];{
      const room=deathStalkerRoom,vq=freeInRoom(world,room,used),vhp=6+(run.floor||1)*2,id=`death-stalker-floor-${run.floor||1}`;
      const v={id,...vq,x0:vq.x,y0:vq.y,kind:"ghost",hp:vhp,maxHp:vhp,alive:true,aiState:"idle",facing:{x:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:650,attackCooldown:720,chargeCooldown:0,healCooldown:999999,flash:0,hpBarMs:0,voidStalker:true,deathStalker:true,stalker:true,permanentlyBanished:false};host.deathStalkerSpawn={x:v.x,y:v.y,roomId:room?.id??-1};host.enemies.push(v);host.voidStalkers.push(v.id)
    }
    enforceDeathStalkerSingleton(host,run);

    // Floor identity and difficulty tuning.
    const floorInfo=PGR.floorInfo(run),diff=PGR.difficulty(run),hpFloor=1+(Math.max(1,run.floor)-1)*.12,armoured=run.modifier?.id==="ARMOURED_ENEMIES"?1.3:1,playerLevel=Math.max(1,run.playerLevelHint||1),levelSteps=playerLevel-1;
    // Casual must reduce crowd pressure as well as per-enemy numbers. Keep every
    // named, objective, Stalker and authored special encounter; trim only the
    // ordinary roaming population in deterministic host order.
    const populationScale=Math.max(.5,Math.min(1,Number(diff.enemyPopulation??1)));
    if(populationScale<1){
      const ordinary=(host.enemies||[]).filter(e=>e&&!e.follower&&!e.guardian&&!e.champion&&!e.deathStalker&&!e.voidStalker&&!e.spider&&!e.skeleton&&!e.furnitureEnemy&&!e.sigilDefender&&!e.exitWarden);
      const keepCount=Math.max(8,Math.ceil(ordinary.length*populationScale)),keepIds=new Set(ordinary.slice(0,keepCount).map(e=>e.id));
      host.enemies=(host.enemies||[]).filter(e=>!ordinary.includes(e)||keepIds.has(e.id));
      host.v142DifficultyPopulation={difficulty:String(run.difficulty||"ARCADE"),scale:populationScale,before:ordinary.length,kept:keepCount};
    }
    if(world.rooms[world.startRoomId])world.rooms[world.startRoomId].theme=floorInfo.theme;
    for(const e of host.enemies){
      if(e.spider)e.maxHp=1;else if(e.skeleton)e.maxHp=2;else if(!e.guardian)e.maxHp=Math.max(1,Math.ceil(e.maxHp*diff.enemyHp*hpFloor*armoured));
      if(e.follower){e.maxHp=Math.max(1,Math.ceil(e.maxHp*(1+levelSteps*C.enemy.namedHpPerLevel)));const armourScale=(1+(Math.max(1,run.floor)-1)*.08)*Math.max(.9,Math.sqrt(diff.enemyHp))*(1+levelSteps*C.enemy.namedArmorPerLevel);e.maxArmor=Math.max(1,Math.ceil((e.maxArmor||e.armor||1)*armourScale)-1);e.armor=e.maxArmor;e.namedDamageScale=1+levelSteps*C.enemy.namedDamagePerLevel;e.namedCadenceScale=Math.max(.78,1-levelSteps*C.enemy.namedCadencePerLevel);e.namedPotionHeal=Math.max(3,Math.round(3+(run.floor||1)*.55+levelSteps*C.enemy.namedPotionPerLevel));e.restorePotion=true;e.restoreUsed=false;e.retreating=false;if(e.ccgBoss){e.maxHp=18;e.maxArmor=4;e.armor=4;e.namedDamageScale=2;e.namedCadenceScale=.78;e.moveSpeedScale=1.35}}
      e.hp=e.maxHp;
    }
    // Resource pressure: ammunition remains finite, but every floor now contains visible supply packs.
    let healSeen=0,torchSeen=0;host.items=(host.items||[]).filter(i=>{if(i.kind==="key")return PGR.objectiveFor(run)==="keys";if(["bronze","game","credits","ammo","mana"].includes(i.kind))return true;if(i.kind==="health"){healSeen++;return healSeen%2===1}if(i.kind==="torch"){torchSeen++;return torchSeen%2===1}return true});
    const ammoTarget=Math.max(6,run.modifier?.id==="LOW_AMMO"?Math.floor(C.dungeon.ammoPacks*.7):C.dungeon.ammoPacks);
    const existingAmmo=host.items.filter(i=>i.kind==="ammo"||i.kind==="mana").length;
    for(let i=existingAmmo;i<ammoTarget&&rooms.length;i++){
      const room=rooms[(i*4+1)%rooms.length],q=freeInRoom(world,room,used);
      host.items.push({id:`supply-ammo-${i}`,...q,kind:"ammo",active:true,title:"AMMO PACK"});
    }
    if(run.modifier?.id==="DOUBLE_TREASURE"){for(let i=0;i<2&&i<rooms.length;i++){const room=rooms[i],q=freeInRoom(world,room,used);host.chests.push({id:`bonus-chest-${i}`,...q,locked:i===0,active:true,depth:(room.depth||0)+3,roomId:room.id})}}

    // One collectible key for every current bronze lock: no surplus keys and no impossible lock.
    host.items=(host.items||[]).filter(i=>i.kind!=="bronze");
    const bronzeLocks=(host.doors||[]).filter(d=>d.type==="bronze"&&d.locked).length+(host.chests||[]).filter(c=>c.active&&c.locked).length;
    for(let i=0;i<bronzeLocks&&rooms.length;i++){const room=rooms[(i*5+2)%rooms.length],q=freeInRoom(world,room,used);host.items.push({id:`bronze-balanced-${i}`,...q,kind:"bronze",active:true,title:"BRONZE KEY"})}
    host.bronzeLockCount=bronzeLocks;

    // Furniture and room identity. Most fixtures now block movement; generation keeps them away from doors and core objects.
    for(const d of host.doors||[])used.add(cell(d.x,d.y));
    decorateFurniture(world,host,rooms,used,run);
    installBoulderTrap(world,host,run);

    // R67: do not synthesize ordinary single-tile trap families at the end
    // of decoration. Dedicated hazard rooms already provide the qualified
    // warning/telegraph/damage path.
    for(const room of world.rooms){room.dangerous=Boolean(room.spiderNest||room.dedicatedHazard||room.skeletonHorde);room.verminRoom=Boolean(room.spiderNest);room.voidRoom=false}
    for(const t of host.traps||[]){const r=world.rooms[t.roomId];if(r)r.dangerous=true}
    for(const g of host.generators||[]){const r=world.rooms[g.roomId];if(r)r.dangerous=true}
    for(const a of host.arenas||[]){const r=world.rooms[a.roomId];if(r)r.dangerous=true}
    for(const t of host.timedRooms||[]){const r=world.rooms[t.roomId];if(r)r.dangerous=true}
    if(host.boulderTrap){const r=world.rooms[host.boulderTrap.roomId];if(r)r.dangerous=true}
    if(host.guardian){const r=world.rooms[W.roomAt(world,host.guardian.x,host.guardian.y)];if(r)r.dangerous=true}
    if(host.sigilWarden){const r=world.rooms[W.roomAt(world,host.sigilWarden.x,host.sigilWarden.y)];if(r){r.dangerous=true;r.sigilRoom=true}}
    for(const e of host.enemies||[]){const r=world.rooms[W.roomAt(world,e.x,e.y)];if(!r)continue;if(e.voidStalker)r.voidRoom=true;if(["scout","ambusher","ghost"].includes(e.kind)&&!e.follower)r.verminRoom=true}
    if(host.trader){const r=world.rooms[host.trader.roomId];if(r)r.traderRoom=true}if(host.startShop){const r=world.rooms[host.startShop.roomId];if(r)r.shopRoom=true}

    // R349: a separate non-blocking questgiver on a safe entrance tile.
    host.r349Questgiver=null;
    if(run.floor>=2&&!run.daily&&!run.specialMode&&!run.tutorial){
      const entry=world.rooms[world.startRoomId],start=world.start;
      const occupied=[...(world.decor||[]),...(host.items||[]),...(host.enemies||[]),...(host.doors||[]),...(host.chests||[]),...(host.shops||[]),...(host.traps||[]),...(host.switches||[]),...(host.shrines||[]),...(host.blockingDecor||[]),...(host.generators||[]),...(host.hazardRooms||[]).flatMap(h=>h.cells||[]),host.guardian,host.stalker,host.rescue,world.exit].filter(Boolean);
      const candidates=[];
      if(entry&&start&&!entry.dangerous)for(let y=entry.y+1;y<entry.y+entry.h;y++)for(let x=entry.x+1;x<entry.x+entry.w;x++){
        const distance=Math.abs(x-start.x)+Math.abs(y-start.y);
        if(distance<2||distance>6||world.map?.[y]?.[x]!==0||!W.playerWalkable(world.map,x,y,host)||used.has(cell(x,y))||occupied.some(o=>Math.abs(o.x-x)+Math.abs(o.y-y)<=1))continue;
        if(![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>W.playerWalkable(world.map,x+dx,y+dy,host)))continue;
        candidates.push({x,y,distance});
      }
      candidates.sort((a,b)=>a.distance-b.distance||a.y-b.y||a.x-b.x);
      if(candidates.length){const {x,y}=candidates[0];host.r349Questgiver={id:"questgiver-"+run.floor,x,y,roomId:entry.id,active:true};used.add(cell(x,y))}
    }
    host.events=[];host.nextEvent=30000+Math.floor(world.random()*18000);host.alertLevel=0;host.floorElapsed=0;host.mapRewards={r75:false,r90:false,r100:false};world.archiveGames=PGR.persistentCollection().slice(-8);host.revision++;
    // R425: preserve generated pickups while removing door/trap overlaps.
    r490RepairDoorwayPickups(world,host);
    const forbiddenLoot=lootForbiddenCells(host);
    const lootOccupied=new Set([...(host.items||[]),...(host.chests||[]),...(host.enemies||[]),...(host.blockingDecor||[]),...(host.generators||[]),...(host.shops||[]),...(host.npcs||[]),...(host.switches||[]),...(host.shrines||[]),world.start,world.exit].filter(Boolean).map(q=>cell(q.x,q.y)));
    for(const item of host.items||[]){
      if(!item||!forbiddenLoot.has(cell(item.x,item.y)))continue;
      // Actual thresholds are owned exclusively by the reachability-aware repair.
      const door=(host.doors||[]).find(d=>d.x===item.x&&d.y===item.y);
      if(door||(host.spiderNest?.corridorCells||[]).some(q=>q.x===item.x&&q.y===item.y))continue;
      const room=world.rooms[W.roomAt(world,item.x,item.y)];
      if(!room)continue;
      const candidates=[];
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
        const k=cell(x,y);
        if(world.map[y]?.[x]===0&&!forbiddenLoot.has(k)&&!lootOccupied.has(k)&&W.playerWalkable(world.map,x,y,host))candidates.push({x,y});
      }
      candidates.sort((a,b)=>md(a,item)-md(b,item)||a.y-b.y||a.x-b.x);
      if(!candidates.length&&["ammo","health","credits","xpOrb","torch","potion","armour","weapon","rapid","teleport","mana"].includes(item.kind)){
        // Prefer a nearby alternative room over leaving a pickup on a hazard.
        for(const other of world.rooms||[]){
          if(!other||other.id===room.id||other.optional||other.sigilRoom||other.dangerous||other.id===world.exitRoomId)continue;
          for(let y=other.y+1;y<other.y+other.h;y++)for(let x=other.x+1;x<other.x+other.w;x++){
            const k=cell(x,y);
            if(world.map[y]?.[x]===0&&!forbiddenLoot.has(k)&&!lootOccupied.has(k)&&W.playerWalkable(world.map,x,y,host))candidates.push({x,y});
          }
        }
        candidates.sort((a,b)=>md(a,item)-md(b,item)||a.y-b.y||a.x-b.x);
      }
      if(candidates.length){const q=candidates[0];item.x=q.x;item.y=q.y;lootOccupied.add(cell(q.x,q.y))}
    }
    ensureMandatoryGeneratorApproaches(world,host);
    // Convert chest placeholders to data-driven loot.
    for(const chest of host.chests||[]){const room=world.rooms[chest.roomId];chest.depth=room?.depth||0;chest.loot=PGR.lootForChest(chest,run,world.random);chest.reward=null}
    return host;
  }

  // Move loose generated pickups off thresholds without paying, revealing or
  // opening any real lock. Ordinary unlocked doors may open during exploration;
  // use a separate topology view to decide which side is actually reachable.
  function r490RepairDoorwayPickups(world,host){
    if(!world?.map||!host)return {moved:0,unresolved:[]};
    const doors=new Map(),closed=new Set(),ambiguous=new Set();
    for(const d of host.doors||[]){
      const k=cell(d.x,d.y);
      if(doors.has(k))ambiguous.add(k);
      doors.set(k,d);
      if(d.locked||d.hidden||(!d.open&&d.type!=='room'))closed.add(k);
    }
    // Wind tunnels extinguish carried torches; reserve their full footprint
    // for both generation and live drops, including roomless corridor cells.
    const wind=new Map((host.spiderNest?.corridorCells||[]).filter(q=>Number.isInteger(q?.x)&&Number.isInteger(q?.y)).map(q=>[cell(q.x,q.y),q]));
    const moving=(host.items||[]).filter(q=>q&&q.active!==false&&(doors.has(cell(q.x,q.y))||wind.has(cell(q.x,q.y))));
    const result={moved:0,unresolved:[]};
    if(!moving.length)return result;
    const view={...host,doors:(host.doors||[]).map(d=>d.type==='room'&&!d.locked&&!d.hidden?{...d,open:true}:d)};
    const forbidden=lootForbiddenCells(host),occupied=new Set();
    for(const rows of [host.items,host.chests,host.enemies,host.generators,host.blockingDecor,host.switches,
      host.shrines,host.shops,host.npcs,host.deathCaches,world.decor,world.wallLights,world.fireplaces,
      world.sanctuaryPads,[world.start,world.exit,host.guardian,host.rescue,host.stalker,host.trader,host.startShop,host.r349Questgiver]]){
      for(const q of rows||[])if(Number.isInteger(q?.x)&&Number.isInteger(q?.y))occupied.add(cell(q.x,q.y));
    }
    const rooms=new Map((world.rooms||[]).map(r=>[r.id,r]));
    const walk=(x,y,state)=>!closed.has(cell(x,y))&&world.map?.[y]?.[x]===0&&W.playerWalkable(world.map,x,y,state);
    const flood=(starts,allow=()=>true,state=view)=>{
      const seen=new Set(),queue=[];
      const add=(x,y,d)=>{
        const k=cell(x,y);
        if(seen.has(k)||!walk(x,y,state)||!allow(x,y))return;
        seen.add(k);queue.push({x,y,d});
      };
      for(const p of starts)if(p)add(p.x,p.y,0);
      for(let i=0;i<queue.length;i++)for(const [dx,dy] of DIRS)add(queue[i].x+dx,queue[i].y+dy,queue[i].d+1);
      return {seen,queue};
    };
    const publicSide=flood([world.start]).seen;
    const isPublic=(x,y)=>publicSide.has(cell(x,y));
    const adjacent=d=>DIRS.map(([dx,dy])=>({x:d.x+dx,y:d.y+dy}));
    const protectedRoom=(x,y)=>{const r=rooms.get(W.roomAt(world,x,y));return Boolean(r?.optional||r?.sigilRoom||world.lockedRooms?.has(r?.id)||world.optionalCells?.has(cell(x,y)))};
    const usable=q=>!forbidden.has(cell(q.x,q.y))&&!occupied.has(cell(q.x,q.y));
    // Only loose generated supplies on ordinary doors may need a second
    // reachability proof. A breakable crate can block the entire public route.
    // Simulate breaking crates in a copy, never a lock, gate or solid wall.
    // The destination and its approach must still be clear in the real room.
    let afterCrates=null;
    const reachableAfterCrates=(x,y)=>{
      if(!afterCrates){
        const blockingDecor=(view.blockingDecor||[]).filter(q=>!(
          q.type==="crate"&&q.structural===false&&q.hp>0&&!q.destroyed
        ));
        afterCrates=flood([world.start],(x,y)=>!protectedRoom(x,y),{...view,blockingDecor}).seen;
      }
      return afterCrates.has(cell(x,y));
    };
    for(const item of moving){
      const k=cell(item.x,item.y),actualDoor=doors.get(k),inWind=wind.has(k);
      // A wind cell is not a door. Use its own room, if present, solely for
      // ownership preference; never borrow a neighbouring locked room.
      const d=actualDoor||{x:item.x,y:item.y,roomId:W.roomAt(world,item.x,item.y)},room=rooms.get(d.roomId);
      const fail=reason=>result.unresolved.push({id:item.id??null,kind:item.kind??null,doorId:d.id??null,x:item.x,y:item.y,reason,...(inWind?{wind:true}:{})});
      if(ambiguous.has(cell(item.x,item.y))){fail('ambiguous-door-ownership');continue}
      const essential=item.kind==='key'||item.kind==='bronze';
      // Explicitly owned gated rewards stay on their side. Secret passage
      // doors own the approach room, not their pocket; never guess its owner.
      const jackpot=String(item.id||'').startsWith('jackpot-');
      const ownerId=item.roomId??(jackpot?host.jackpotTreasureRoom?.roomId:null);
      const owner=rooms.get(ownerId);
      const gatedOwner=!!(owner?.optional||owner?.sigilRoom||world.lockedRooms?.has(owner?.id));
      if(!essential&&gatedOwner&&ownerId!==d.roomId){fail('gated-reward-owner-mismatch');continue}
      if(jackpot&&ownerId==null){fail('jackpot-owner-unproven');continue}
      const explicitGated=!essential&&ownerId!=null&&ownerId===d.roomId
        &&!!(room?.optional||room?.sigilRoom||d.sigilGate||world.lockedRooms?.has(room?.id));
      if((item.secretPassage||item.kind==='exitSigil')&&!explicitGated){fail('explicit-gated-owner-unknown');continue}
      if(explicitGated&&d.secretPassage){fail('secret-pocket-owner-unknown');continue}
      const neighbours=adjacent(d);
      let region=null;
      if(explicitGated){
        const own=(x,y)=>W.roomAt(world,x,y)===room?.id&&!isPublic(x,y);
        region=flood(neighbours,own);
        if(!region.queue.length){fail('gated-side-unproven');continue}
      }else{
        region=flood(neighbours,isPublic);
        if(!region.queue.length&&actualDoor?.type==="room"&&!d.locked&&!d.hidden&&!d.sigilGate&&!d.secretPassage
            &&!essential&&!jackpot&&ownerId==null&&/^p[0-9]+$/.test(item.id)&&reachableAfterCrates(d.x,d.y)){
          region=flood(neighbours,reachableAfterCrates);
        }
        if(!region.queue.length){fail('no-proven-public-approach');continue}
      }
      // Nearest by real cardinal route, then preferred room, then stable y/x.
      // Public pickups never cross into an optional/Sigil chamber even if
      // an invalid map accidentally exposes that chamber to the start.
      const free=region.queue.filter(q=>usable(q)&&(explicitGated||!protectedRoom(q.x,q.y)));
      free.sort((a,b)=>a.d-b.d||Number(W.roomAt(world,b.x,b.y)===d.roomId)-Number(W.roomAt(world,a.x,a.y)===d.roomId)||a.y-b.y||a.x-b.x);
      if(!free.length){fail('no-unoccupied-safe-cell-on-owned-side');continue}
      const q=free[0];item.x=q.x;item.y=q.y;occupied.add(cell(q.x,q.y));result.moved++;
    }
    host.r490DoorwayPickupRepair=result;
    return result;
  }

  // R468: repair only inaccessible mandatory generators after final decoration.
  // Preserve their identities, health and count; never unlock progression doors.
  function ensureMandatoryGeneratorApproaches(world,host){
    if(host.objective?.type!=="generators")return;
    const opened={...host,doors:(host.doors||[]).map(d=>d.type==="room"&&!d.locked?{...d,open:true}:d)};
    const forbidden=lootForbiddenCells(host);
    const occupied=new Set([...(host.items||[]),...(host.chests||[]),...(host.enemies||[]),...(host.blockingDecor||[]),...(world.decor||[]),...(world.wallLights||[]),...(host.generators||[]),...(host.shops||[]),...(host.npcs||[]),...(host.switches||[]),...(host.shrines||[]),host.guardian,host.stalker,host.rescue,host.r349Questgiver,world.start,world.exit].filter(Boolean).map(q=>cell(q.x,q.y)));
    const flood=()=>{
      const queue=[world.start],seen=new Set([cell(world.start.x,world.start.y)]);
      for(let i=0;i<queue.length;i++)for(const [dx,dy] of DIRS){
        const x=queue[i].x+dx,y=queue[i].y+dy,k=cell(x,y);
        if(seen.has(k)||!W.playerWalkable(world.map,x,y,opened))continue;
        seen.add(k);queue.push({x,y});
      }
      return seen;
    };
    const adjacent=(q,seen)=>DIRS.some(([dx,dy])=>seen.has(cell(q.x+dx,q.y+dy)));
    for(const g of host.generators||[]){
      const seen=flood();if(adjacent(g,seen))continue;
      const candidates=[];
      for(const room of world.rooms||[]){
        if(room.optional||room.sanctuary||room.sigilRoom||room.dedicatedHazard||room.spiderNest||room.id===world.startRoomId||room.id===world.exitRoomId)continue;
        for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
          const k=cell(x,y);
          if(!seen.has(k)||forbidden.has(k)||occupied.has(k)||!adjacent({x,y},seen))continue;
          // Avoid turning a narrow passage into a new solid obstruction.
          if(DIRS.filter(([dx,dy])=>seen.has(cell(x+dx,y+dy))).length<3)continue;
          candidates.push({x,y,roomId:room.id});
        }
      }
      candidates.sort((a,b)=>Number(b.roomId===g.roomId)-Number(a.roomId===g.roomId)||md(a,g)-md(b,g)||a.y-b.y||a.x-b.x);
      const old={x:g.x,y:g.y,roomId:g.roomId};
      for(const q of candidates){
        Object.assign(g,q);
        const after=flood();
        if((host.generators||[]).every(other=>other!==g&&!adjacent(other,seen)||adjacent(other,after))){
          occupied.add(cell(q.x,q.y));world.rooms[q.roomId].dangerous=true;break;
        }
        Object.assign(g,old);
      }
    }
  }

  function enforceDeathStalkerSingleton(host,runState=null){
    if(!host)return null;
    let stalkers=(host.enemies||[]).filter(e=>e?.deathStalker&&e?.voidStalker);
    const previousId=String(host.deathStalkerId||stalkers[0]?.id||"");
    const defeatedIds=new Set((host.defeatedDeathStalkers||[]).map(id=>String(id)));
    // The independently serialized run can retain an exact floor Warden
    // clearance even when a legacy restore loses every host-level tombstone.
    // Never apply a different floor or Count Veyr's clearance to this ID.
    const runFloor=Math.floor(Number(runState?.floor)||0);
    const hostFloor=Math.floor(Number(host.v142CampaignFloor??runFloor)||0);
    const record=runFloor>0&&runFloor===hostFloor?runState?.v142WardenFloors?.[String(runFloor)]:null;
    const savedRunDefeat=Boolean(record?.resolved===true&&String(record.resolvedSourceId||"")===previousId);
    const savedDefeats=runFloor>0&&runFloor===hostFloor&&Array.isArray(runState?.v142DefeatedWardenIds?.[String(runFloor)])
      ?runState.v142DefeatedWardenIds[String(runFloor)].map(id=>String(id)):[];
    // The canonical generation ID proves this floor's unique Death Stalker
    // was defeated even when Count owns the optional domain and a rebuild
    // assigns the Death Stalker a different ID.
    const savedSingletonDefeat=runFloor>0&&runFloor===hostFloor&&savedDefeats.includes(`death-stalker-floor-${runFloor}`);
    const savedExactDefeat=Boolean(previousId&&previousId!=="count-loadula"&&(savedDefeats.includes(previousId)||savedRunDefeat));
    // A regenerated floor can assign a new actor ID even though the saved
    // domain confirms its sole Death Stalker was already cleansed. Preserve
    // that same-floor outcome without treating Count or another floor as dead.
    const cleansedFloorDeathStalker=Boolean(record?.resolved===true&&
      record?.sourceKind==="death-stalker"&&String(record.resolvedSourceId||""));
    // Count is not an ordinary enemy and does not use the Death Stalker
    // singleton ledger. Recover his exact-floor defeat before he can spawn.
    const count=host.stalker,countId=String(count?.id||"");
    if(count&&countId==="count-loadula"&&(
      savedDefeats.includes(countId)||
      (record?.resolved===true&&String(record.resolvedSourceId||"")===countId)
    )){
      count.awake=false;count.near=false;count.permanentlyBanished=true;
      count.v142WardenDefeated=true;count.v142WardenRewarded=true;
      count.v142WardBroken=false;count.v142WardState="defeated";
      count.hp=0;count.spawnTimer=Number.POSITIVE_INFINITY;count.stunMs=0;
    }
    // Independent floor-local defeat records prevent old host state from
    // reviving a dead Warden if its primary defeated-ID ledger was lost.
    const witnessedDefeat=Boolean(previousId&&(
      savedExactDefeat||savedSingletonDefeat||cleansedFloorDeathStalker||
      (host.timedRooms||[]).some(room=>String(room?.hunterId||"")===previousId&&room?.stalkerDefeated===true)||
      (host.v142WardenDomain?.cleansed===true&&String(host.v142WardenDomain?.sourceId||"")===previousId)
    ));
    if(witnessedDefeat){
      host.defeatedDeathStalkers=Array.isArray(host.defeatedDeathStalkers)?host.defeatedDeathStalkers:[];
      if(!host.defeatedDeathStalkers.includes(previousId))host.defeatedDeathStalkers.push(previousId);
      defeatedIds.add(previousId);
    }
    if(!stalkers.length&&previousId&&!defeatedIds.has(previousId)&&host.deathStalkerSpawn){
      const q=host.deathStalkerSpawn,level=Math.max(1,Number(host.v142CampaignFloor||1)),hp=6+level*2;
      const restored={id:previousId,x:Number(q.x),y:Number(q.y),x0:Number(q.x),y0:Number(q.y),kind:"ghost",hp,maxHp:hp,alive:true,aiState:"idle",facing:{x:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:650,attackCooldown:720,chargeCooldown:0,healCooldown:999999,flash:0,hpBarMs:0,voidStalker:true,deathStalker:true,stalker:true,permanentlyBanished:false};
      host.enemies=Array.isArray(host.enemies)?host.enemies:[];host.enemies.push(restored);stalkers=[restored];
    }
    const keep=stalkers.find(e=>String(e.id)===previousId)||stalkers[0]||null;
    const floorIds=new Set(stalkers.map(e=>String(e.id||"")));
    // A previously banished floor Stalker stays banished even if an older
    // duplicate entry was still marked alive during state reconciliation.
    const persistedDeathStalkerDefeat=cleansedFloorDeathStalker||savedSingletonDefeat||savedExactDefeat;
    const permanentlyDefeated=persistedDeathStalkerDefeat||stalkers.some(e=>e.alive===false||defeatedIds.has(String(e.id)))||
      Boolean(previousId&&floorIds.has(previousId)&&defeatedIds.has(previousId));
    if(stalkers.length>1)host.enemies=(host.enemies||[]).filter(e=>!(e?.deathStalker&&e?.voidStalker)||e===keep);
    if(keep){
      for(const trial of host.timedRooms||[]){
        if(trial?.hunterId!=null&&floorIds.has(String(trial.hunterId)))trial.hunterId=keep.id;
        if(permanentlyDefeated&&String(trial?.hunterId||"")===String(keep.id))trial.stalkerDefeated=true;
      }
      if(permanentlyDefeated){
        keep.alive=false;
        // A paid-for, already rewarded defeat is not a new killing blow.
        // Prevent the late Warden scan from settling stale broken-ward HP twice.
        if(persistedDeathStalkerDefeat){keep.hp=0;keep.permanentlyBanished=true;keep.v142WardenDefeated=true;keep.v142WardenRewarded=true;keep.v142WardBroken=false;keep.v142WardState="defeated"}
        host.defeatedDeathStalkers=Array.isArray(host.defeatedDeathStalkers)?host.defeatedDeathStalkers:[];
        if(!host.defeatedDeathStalkers.includes(keep.id))host.defeatedDeathStalkers.push(keep.id);
      }
    }
    host.voidStalkers=keep?[keep.id]:[];host.deathStalkerId=keep?.id||null;return keep
  }

  function isPermanentLit(world,x,y){return (world.wallLights||[]).some(l=>Math.hypot(x-l.x,y-l.y)<=l.radius&&W.roomAt(world,x,y)===l.roomId)}
  // R375: one deterministic, unobstructed regeneration tile per genuine Sanctuary.
  function prepareSanctuaryPads(world,host){
    const blocked=new Set();
    for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.shrines,host.switches,host.traps,[host.stalker,host.rescue,world.exit,world.start]])for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))blocked.add(cell(q.x,q.y));
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])blocked.add(cell(q.x,q.y));
    const pads=[];
    for(const id of world.sanctuaryRooms||[]){
      const room=world.rooms.find(r=>r.id===id);if(!room?.sanctuary||room.dangerous||room.dedicatedHazard)continue;
      const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),cells=[];
      const safe=(x,y)=>W.roomAt(world,x,y)===id&&W.playerWalkable(world.map,x,y,host)&&!blocked.has(cell(x,y));
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
        if(!safe(x,y)||!isPermanentLit(world,x,y)||![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>safe(x+dx,y+dy)))continue;
        cells.push({id:"sanctuary-pad-"+id,roomId:id,x,y});
      }
      cells.sort((a,b)=>Math.abs(a.x-cx)+Math.abs(a.y-cy)-Math.abs(b.x-cx)-Math.abs(b.y-cy)||a.y-b.y||a.x-b.x);
      if(cells.length)pads.push(cells[0]);
    }
    world.sanctuaryPads=pads;return pads;
  }
  function sanctuaryPadAt(world,host,x,y){
    const pad=(world?.sanctuaryPads||[]).find(q=>q.x===x&&q.y===y);
    return pad&&inSanctuary(world,x,y)&&W.playerWalkable(world.map,x,y,host)?pad:null;
  }
  // R383: a second, non-blocking NPC in an actual Sanctuary away from the entrance.
  function prepareSanctuaryResident(world,host,run){
    host.r383Resident=null;host.r414Residents=[];
    if(!run||run.floor<1||run.daily||run.specialMode||run.tutorial||run.tutorialSandbox)return null;
    const occupied=[...(world.decor||[]),...(world.wallLights||[]),...(world.sanctuaryPads||[]),...(host.items||[]),...(host.enemies||[]),...(host.doors||[]),...(host.chests||[]),...(host.shops||[]),...(host.traps||[]),...(host.switches||[]),...(host.shrines||[]),...(host.blockingDecor||[]),...(host.generators||[]),...(host.hazardRooms||[]).flatMap(h=>h.cells||[]),host.guardian,host.stalker,host.rescue,host.r349Questgiver,world.start,world.exit].filter(Boolean);
    const rooms=(world.sanctuaryRooms||[]).map(id=>world.rooms.find(r=>r.id===id)).filter(r=>r&&r.id!==world.exitRoomId&&!r.dangerous&&!r.dedicatedHazard).sort((a,b)=>(b.depth||0)-(a.depth||0)||a.id-b.id);
    for(const room of rooms){
      const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2),candidates=[];
      for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
        if(W.roomAt(world,x,y)!==room.id||!W.playerWalkable(world.map,x,y,host)||!isPermanentLit(world,x,y)||occupied.some(o=>o.x===x&&o.y===y))continue;
        if(![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>W.roomAt(world,x+dx,y+dy)===room.id&&W.playerWalkable(world.map,x+dx,y+dy,host)))continue;
        candidates.push({x,y,distance:Math.abs(x-cx)+Math.abs(y-cy)});
      }
      candidates.sort((a,b)=>a.distance-b.distance||a.y-b.y||a.x-b.x);
      if(candidates.length){
        const {x,y}=candidates[0],index=host.r414Residents.length,key=String(run.floor);
        const npc={id:"sanctuary-resident-"+key+(index?"-"+room.id:""),x,y,roomId:room.id,active:true,contractFloor:2+((Number(run.floor)-2+3+index)%7),contractKey:index?key+":"+room.id:key};
        host.r414Residents.push(npc);occupied.push(npc);if(!host.r383Resident)host.r383Resident=npc;
      }
    }
    return host.r383Resident;
  }
  // R492 optional miniboss: enter only otherwise unreserved campaign rooms.
  // The final startWorld owner runs this after scenery, trials and NPC placement.
  function r492MinibossCell(world,host,run,placement="existing"){
    if(!run||run.tutorial||run.tutorialSandbox||run.daily||run.weekly||run.specialMode||host?.trainingFixture||!world?.start||!host?.enemies)return null;
    if(host.enemies.some(e=>e.r492Bellkeeper||e.r492AshenDuelist||e.r500Miniboss))return null;
    const forbidden=lootForbiddenCells(host),occupied=new Set(),busy=new Set([world.startRoomId,world.exitRoomId,host.sigilRoomId,...(world.sanctuaryRooms||[])]);
    for(const rows of [host.items,host.chests,host.enemies,host.generators,host.blockingDecor,host.switches,host.shrines,host.shops,host.npcs,host.r414Residents,host.deathCaches,world.decor,world.wallLights,world.fireplaces,world.sanctuaryPads,[world.start,world.exit,host.guardian,host.rescue,host.stalker,host.trader,host.startShop,host.r349Questgiver,host.r383Resident]]){
      for(const q of rows||[])if(Number.isInteger(q?.x)&&Number.isInteger(q?.y))occupied.add(cell(q.x,q.y));
    }
    for(const rows of [host.hazardRooms,host.arenas,host.timedRooms,host.generators,host.floorTrial?.nodes,host.floorTrial?.roomIds?.map(roomId=>({roomId})),[host.rescue,host.boulderTrap,host.skeletonHorde,host.spiderNest,host.memoryPuzzle,host.sequenceTorchPuzzle,host.weightBridge,host.r114BossFight,host.r305Vault,host.r307Merchant,host.r309Runes,host.r321Stone,host.r328Station,host.r341Brake,host.r403Salvage,host.r405Sluice]])for(const q of rows||[])if(q?.roomId!=null)busy.add(q.roomId);
    for(const q of [...(host.switches||[]),...(host.shrines||[])])if(q.active!==false)busy.add(q.roomId??W.roomAt(world,q.x,q.y));
    for(const e of host.enemies)if(e.alive&&(e.follower||e.champion||e.guardian||e.sigilDefender||e.deathStalker||e.r115TrialTarget))busy.add(W.roomAt(world,e.x,e.y));
    if(placement!=="existing"){
      for(const q of [...(host.shops||[]),...(host.npcs||[]),...(host.r414Residents||[]),host.r349Questgiver,host.r383Resident,host.trader,host.startShop]){
        if(q)busy.add(q.roomId??W.roomAt(world,q.x,q.y));
      }
    }
    const view={...host,doors:(host.doors||[]).map(d=>d.type==="room"&&!d.locked&&!d.hidden?{...d,open:true}:d)};
    const reachable=new Set(),queue=[],unsafe=lootForbiddenCells(host,host.weightBridge,false);
    const add=(x,y)=>{const k=cell(x,y);if(reachable.has(k)||unsafe.has(k)||world.map?.[y]?.[x]!==0||!W.playerWalkable(world.map,x,y,view))return;reachable.add(k);queue.push({x,y})};
    add(world.start.x,world.start.y);
    for(let i=0;i<queue.length;i++)for(const [dx,dy] of DIRS)add(queue[i].x+dx,queue[i].y+dy);
    if(placement==="annex")return r500SideRoom(world,host,reachable,forbidden,occupied);
    const rooms=(world.rooms||[]).filter(r=>r&&Number(r.depth)>2&&!busy.has(r.id)&&!r.optional&&!r.sanctuary&&!r.sigilRoom&&!r.dangerous&&!r.dedicatedHazard&&!r.voidRoom&&!r.shopRoom&&!r.traderRoom);
    const points=[];
    for(const r of rooms){
      const doors=(host.doors||[]).filter(d=>d.roomId===r.id);
      const safe=(x,y)=>W.roomAt(world,x,y)===r.id&&reachable.has(cell(x,y))&&!forbidden.has(cell(x,y))&&!occupied.has(cell(x,y))&&W.playerWalkable(world.map,x,y,host);
      for(let y=r.y+2;y<r.y+r.h-1;y++)for(let x=r.x+2;x<r.x+r.w-1;x++){
        if(doors.some(d=>md(d,{x,y})<=3))continue;
        let clear=true;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(!safe(x+dx,y+dy))clear=false;
        if(clear)points.push({x,y,roomId:r.id,depth:Number(r.depth),centrality:md({x,y},centre(r))});
      }
    }
    points.sort((a,b)=>b.depth-a.depth||a.centrality-b.centrality||a.roomId-b.roomId||a.y-b.y||a.x-b.x);
    return points[0]||(placement==="either"?r500SideRoom(world,host,reachable,forbidden,occupied):null);
  }
  // Later floors can have every eligible room reserved. Only carve a
  // dead-end side room if it has one clear entrance and an intact wall
  // border. Never join two routes or consume a vault or mandatory room.
  function r500SideRoom(w,h,reachable,forbidden,occupied){
    if(!w.optionalCells?.add||!w.edges||w.graph?.length!==w.rooms.length||!w.wallLights)return null;
    const restricted=new Set([w.startRoomId,w.exitRoomId,h.sigilRoomId,...(w.sanctuaryRooms||[])]);
    // Crypt braziers occupy every ordinary room on floor 7. An unused
    // perimeter wall can lead OUT of one, never into another trial space.
    const braziers=h.floorTrial?.kind==="crypt-braziers";
    const avoid=[...(h.doors||[]),...(h.floorTrial?.nodes||[]),...(h.switches||[]),...(h.shrines||[])];
    for(const rows of [h.hazardRooms,h.arenas,h.timedRooms,braziers?[]:h.floorTrial?.nodes,h.shops,h.npcs,h.r414Residents,
      [h.rescue,h.boulderTrap,h.skeletonHorde,h.spiderNest,h.memoryPuzzle,h.sequenceTorchPuzzle,h.weightBridge,h.r114BossFight,h.r349Questgiver,h.r383Resident,h.trader,h.startShop]])
      for(const q of rows||[])if(q)restricted.add(q.roomId??W.roomAt(w,q.x,q.y));
    const sources=w.rooms.filter(r=>r&&r.depth>=2&&!restricted.has(r.id)&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!r.optional&&!r.sigilRoom&&!r.voidRoom&&!r.shopRoom&&!r.traderRoom)
      .sort((a,b)=>b.depth-a.depth||a.id-b.id);
    const free=(x,y)=>{
      const key=cell(x,y);
      return x>=2&&y>=2&&x<w.map[0].length-2&&y<w.map.length-2&&w.map[y][x]===1&&
        !occupied.has(key)&&!forbidden.has(key)&&!w.optionalCells.has(key)&&W.roomAt(w,x,y)<0;
    };
    for(const r of sources)for(const [dx,dy] of DIRS){
      const span=dx?r.h:r.w;
      for(let i=2;i<=span-2;i++){
        const entry={x:r.x+(dx>0?r.w:dx<0?0:i),y:r.y+(dy>0?r.h:dy<0?0:i)};
        const key=cell(entry.x,entry.y);
        if(!reachable.has(key)||occupied.has(key)||forbidden.has(key)||!W.playerWalkable(w.map,entry.x,entry.y,h)||
           avoid.some(d=>md(d,entry)<=3))continue;
        const mouth={x:entry.x+dx,y:entry.y+dy};
        const x=entry.x+5*dx,y=entry.y+5*dy;
        let clear=true;
        for(let j=y-4;clear&&j<=y+4;j++)for(let k=x-4;k<=x+4;k++){
          if(!free(k,j)){clear=false;break}
        }
        if(!clear)continue;
        const id=w.rooms.length;
        const room={id,x:x-3,y:y-3,w:6,h:6,theme:"IRON_KEEP",depth:r.depth+1,optional:true,r500Challenge:true};
        const edge={a:r.id,b:id,path:[entry,mouth,{x:mouth.x+dx,y:mouth.y+dy}]};
        for(let j=y-3;j<=y+3;j++)for(let k=x-3;k<=x+3;k++){
          w.map[j][k]=0;w.optionalCells.add(cell(k,j));
        }
        w.map[mouth.y][mouth.x]=0;w.optionalCells.add(cell(mouth.x,mouth.y));
        w.rooms.push(room);w.edges.push(edge);w.graph[r.id].push({to:id,edge});w.graph.push([{to:r.id,edge}]);
        w.wallLights.push({x:x+3*dx,y:y+3*dy,roomId:id,radius:6,permanent:true,kind:"wall"});
        return {x,y,roomId:id};
      }
    }
    return null;
  }
  // Preserve the existing optional fights and the five-floor boss cadence.
  // The same room search runs after placement and never consumes campaign RNG.
  // The two established fights get first refusal in startWorld. These five
  // are only allowed in new dead ends, never in a room on the main route.
  const r502Annexes=Object.freeze({
    3:["emberback","Emberback",11,1,"ice"],
    6:["glasswing","Glasswing",15,1,"fire"],
    8:["marshal","Chain Marshal",18,3,"shock"],
    11:["oracle","Mire Oracle",22,2,"fire"],
    14:["stormhart","Stormhart",29,4,"ice"]
  });
  const r500Encounters=Object.freeze({
    4:["briar","Briar Matron",13,1,"fire"],
    7:["tide","Tidebreaker",19,3,"shock"],
    13:["reaper","Ivory Reaper",28,4,"ice"]
  });
  function r500PrepareMiniboss(world,host,run){
    const floor=Number(run?.floor),annex=r502Annexes[floor],plan=annex||r500Encounters[floor];
    if(!plan)return null;
    const q=r492MinibossCell(world,host,run,annex?"annex":"either");
    if(!q)return null;
    const [type,championName,base,armor,weakness]=plan;
    const hp=Math.max(10,Math.ceil(base*PGR.difficulty(run).enemyHp));
    const e={id:"r500-"+type+"-f"+run.floor,x:q.x,y:q.y,kind:"knight",champion:true,championName,
      r500Miniboss:type,r500Room:q.roomId,hp,maxHp:hp,armor,maxArmor:armor,weakness,alive:true,
      aiState:"idle",facing:{x:0,y:1},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:950,
      attackCooldown:1600,chargeCooldown:999999,healCooldown:999999,flash:0,hpBarMs:0};
    host.enemies.push(e);host.revision=(host.revision||0)+1;return e;
  }
  function r492PrepareBellkeeper(world,host,run){
    if(![8,11,14].includes(Number(run?.floor)))return null;
    const q=r492MinibossCell(world,host,run);if(!q)return null;
    const hp=Math.max(10,Math.ceil((12+Number(run.floor))*PGR.difficulty(run).enemyHp));
    const e={id:"r492-bellkeeper-f"+run.floor,x:q.x,y:q.y,kind:"knight",champion:true,championName:"Iron Bellkeeper",r492Bellkeeper:true,r492BellRoom:q.roomId,hp,maxHp:hp,armor:3,maxArmor:3,alive:true,weakness:"shock",aiState:"idle",facing:{x:0,y:1},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:999999,attackCooldown:1500,chargeCooldown:999999,healCooldown:999999,flash:0,hpBarMs:0};
    host.enemies.push(e);host.revision=(host.revision||0)+1;return e;
  }
  function r492PrepareDuelist(world,host,run){
    if(![6,9,12].includes(Number(run?.floor)))return null;
    const q=r492MinibossCell(world,host,run);if(!q)return null;
    const hp=Math.max(10,Math.ceil((10+Number(run.floor))*PGR.difficulty(run).enemyHp));
    const e={id:"r492-ashen-duelist-f"+run.floor,x:q.x,y:q.y,kind:"knight",champion:true,championName:"Ashen Duelist",r492AshenDuelist:true,r492DuelRoom:q.roomId,hp,maxHp:hp,armor:2,maxArmor:2,alive:true,weakness:"ice",aiState:"idle",facing:{x:0,y:1},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:900,attackCooldown:1200,chargeCooldown:999999,healCooldown:999999,flash:0,hpBarMs:0};
    host.enemies.push(e);host.revision=(host.revision||0)+1;return e;
  }
  function inSanctuary(world,x,y){const id=W.roomAt(world,x,y);return (world.sanctuaryRooms||[]).includes(id)}
  function trapActive(t,now){const phase=(now+t.phase)%t.period;return phase<t.period*.46}
  function roomDoorIds(host,roomId){return (host.doors||[]).filter(d=>d.type==="room"&&d.roomId===roomId).map(d=>d.id)}
  function lockRoomDoors(host,roomId,locked){
    for(const d of host.doors||[])if(d.type==="room"&&d.roomId===roomId){
      d.locked=locked;d.open=false;d.opening=false;d.openingStart=0;d.openAt=0;d.openSoundDone=false;
    }
  }

  // An authored boss owns its chamber until defeated. Keep the two unique
  // roaming ward-dependent hunters separate from that fight without removing
  // either actor, changing payment, or suppressing post-boss pursuit.
  function liveBossRoomId(host){
    const fight=host?.r114BossFight,roomId=Number(fight?.roomId);
    if(!fight||fight.cleared||fight.roomId==null||!Number.isInteger(roomId)||roomId<0)return -1;
    return (host.enemies||[]).some(e=>e?.id===fight.bossId&&e.alive===true)?roomId:-1;
  }
  function pathStep(world,host,start,target,allowSanctuary=false){
    const width=C.worldWidth,height=C.worldHeight,total=width*height,prev=new Int32Array(total);prev.fill(-2);const q=new Int32Array(total);let head=0,tail=0;
    const si=start.y*width+start.x,gi=target.y*width+target.x,locked=new Set((host.doors||[]).filter(d=>d.locked||!d.open).map(d=>d.y*width+d.x));
    const bossRoomId=start?.id==="count-loadula"&&!allowSanctuary?liveBossRoomId(host):-1;
    const bossRoom=bossRoomId>=0?(world.rooms||[]).find(r=>Number(r.id)===bossRoomId):null;
    const outsideBoss=Boolean(bossRoom&&!inside(bossRoom,start));
    let sanctuary=null;if(!allowSanctuary){sanctuary=new Uint8Array(total);for(const id of world.sanctuaryRooms||[]){const r=world.rooms[id];if(!r)continue;for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)sanctuary[y*width+x]=1}}
    const startSafe=sanctuary?Boolean(sanctuary[si]):false;prev[si]=-1;q[tail++]=si;
    while(head<tail){const idx=q[head++];if(idx===gi)break;const x=idx%width,y=(idx/width)|0;for(const [dx,dy] of DIRS){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=width||ny>=height)continue;const ni=ny*width+nx;if(prev[ni]!==-2||world.map[ny][nx]!==0||locked.has(ni)||!W.walkable(world.map,nx,ny,host))continue;if(outsideBoss&&inside(bossRoom,{x:nx,y:ny}))continue;if(sanctuary&&sanctuary[ni]&&!startSafe)continue;prev[ni]=idx;q[tail++]=ni}}
    if(prev[gi]===-2)return null;let cur=gi,parent=prev[cur];while(parent!==-1&&parent!==si){cur=parent;parent=prev[cur]}return{x:cur%width,y:(cur/width)|0};
  }
  function objectiveBaseText(host,run,explorePct=0){
    const o=host.objective;if(!o)return PGR.objectiveLabel(run);
    if(o.type==="keys")return `Recover main vault keys: ${host.keysCollected}/${C.keyTarget}`;
    if(o.type==="generators")return `Destroy monster generators: ${host.generators.filter(g=>!g.alive).length}/${host.generators.length}`;
    if(o.type==="rescue")return host.rescue?.rescued?"CCG scout rescued":"Find the trapped CCG scout and escort them to a sanctuary";
    if(o.type==="explore_guardian")return `Map floor ${Math.floor(explorePct)}% / 70% and defeat the guardian`;
    if(o.type==="guardian")return host.guardian?.alive?"Defeat the Zzap! Citadel guardian":"Guardian defeated";
    return PGR.objectiveLabel(run);
  }
  function sigilDefendersAlive(host){const ids=new Set(host?.sigilDefenderIds||[]);return (host?.enemies||[]).filter(e=>e.alive&&(e.sigilDefender||ids.has(e.id)))}
  function objectiveText(host,run,explorePct=0){
    const base=objectiveBaseText(host,run,explorePct),done=Boolean(host.objective?.complete),defenders=sigilDefendersAlive(host).length;
    if(!done)return `${base}${host.sigilRoomId!=null?" — Sigil route reinforced":""}`;
    if(host.sigilLockdown&&!host.sigilResolved&&defenders>0)return `${base} — SIGIL LOCKDOWN: ${defenders} defender${defenders===1?"":"s"} remain`;
    if(!host.sigilResolved&&defenders>0)return `${base} — enter the reinforced Sigil chamber (${defenders} defenders)`;
    if(!host.exitSigilCollected)return `${base} — recover the EXIT SIGIL`;
    return `${base} — EXIT SIGIL acquired: reach the floor exit`;
  }
  function updateObjective(host,run,explorePct=0){
    const o=host.objective;if(!o)return false;let done=false;
    if(o.type==="keys")done=host.keysCollected>=C.keyTarget;
    else if(o.type==="generators")done=host.generators.every(g=>!g.alive);
    else if(o.type==="rescue")done=Boolean(host.rescue?.rescued);
    else if(o.type==="explore_guardian")done=explorePct>=70&&!host.guardian?.alive;
    else if(o.type==="guardian")done=!host.guardian?.alive;
    o.complete=done;
    for(const d of host.doors||[])if(d.sigilGate){d.locked=!done||Boolean(host.sigilLockdown&&!host.sigilResolved);if(!done)d.open=false}
    host.exitOpen=done&&Boolean(host.exitSigilCollected);return host.exitOpen;
  }

  return{decorate,r492PrepareBellkeeper,r492PrepareDuelist,r500PrepareMiniboss,lootForbiddenCells,r490RepairDoorwayPickups,r490EnsureSafeEmergencyGallery,prepareTrainingGuardian,prepareTrainingSecret,prepareTrainingQuest,prepareTrainingWind,prepareTrainingHazard,prepareTrainingBridge,prepareTrainingPuzzle,enforceDeathStalkerSingleton,isPermanentLit,prepareSanctuaryPads,prepareSanctuaryResident,sanctuaryPadAt,inSanctuary,trapActive,hazardCellState,r486AdvanceGalleryTriggers,lockRoomDoors,roomDoorIds,pathStep,objectiveText,updateObjective,sigilDefendersAlive};
})();
