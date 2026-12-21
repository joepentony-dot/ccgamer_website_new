import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const blobSha=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const from='    // R425: preserve generated pickups while removing door/trap overlaps.';
const to='    ensureMandatoryGeneratorApproaches(world,host);';
const oldHash='29b1d10790e8f6f81c688401b4bbc66e5f3a4b5a';
const helper=`  // Move loose generated pickups off thresholds without paying, revealing or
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
    const moving=(host.items||[]).filter(q=>q&&q.active!==false&&doors.has(cell(q.x,q.y)));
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
    const walk=(x,y)=>!closed.has(cell(x,y))&&world.map?.[y]?.[x]===0&&W.playerWalkable(world.map,x,y,view);
    const flood=(starts,allow=()=>true)=>{
      const seen=new Set(),queue=[];
      const add=(x,y,d)=>{
        const k=cell(x,y);
        if(seen.has(k)||!walk(x,y)||!allow(x,y))return;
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
    for(const item of moving){
      const d=doors.get(cell(item.x,item.y)),room=rooms.get(d.roomId);
      const fail=reason=>result.unresolved.push({id:item.id??null,kind:item.kind??null,doorId:d.id??null,x:item.x,y:item.y,reason});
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

`;
export function patchLockedThresholdPickups(src){
  const a=src.indexOf(from),b=src.indexOf(to,a);
  assert.ok(a>=0&&b>a&&src.indexOf(from,a+1)<0,'R425 source anchor missing or ambiguous');
  const block=src.slice(a,b);
  assert.equal(blobSha(block),oldHash,'R425 exact source changed; reconcile manually');
  const replace=(s,x,y)=>{assert.equal(s.split(x).length,2,x);return s.replace(x,y)};
  let next=src.slice(0,a)+block.replace(from,from+'\n    r490RepairDoorwayPickups(world,host);')+src.slice(b);
  // No second attempt by the older room fallback on an unresolved doorway;
  // the older fallback does not know whether this door is a progression gate.
  next=replace(next,'      const door=(host.doors||[]).find(d=>d.x===item.x&&d.y===item.y);','      const door=(host.doors||[]).find(d=>d.x===item.x&&d.y===item.y);\n      if(door)continue;');
  next=replace(next,'      // Corridor-side thresholds are outside roomAt; use the actual unlocked door owner.','      // Actual thresholds are owned exclusively by the reachability-aware repair.');
  next=replace(next,'      const room=world.rooms[W.roomAt(world,item.x,item.y)]||(door&&!door.locked?world.rooms.find(r=>r.id===door.roomId):null);','      const room=world.rooms[W.roomAt(world,item.x,item.y)];');
  next=replace(next,'  // R468: repair only inaccessible mandatory generators after final decoration.',helper+'  // R468: repair only inaccessible mandatory generators after final decoration.');
  next=replace(next,'return{decorate,lootForbiddenCells,','return{decorate,lootForbiddenCells,r490RepairDoorwayPickups,');
  return next;
}
export function patchFinalWorldDoorwayRepair(src){
  // Exact guarded boundary: after final furniture and sanctuary reconciliation,
  // before authored-training and pending saved-loot staging.
  const anchor='  SYS.prepareSanctuaryResident(world,host,run);\n  }\n  const practiceSpawn=';
  assert.equal(src.split(anchor).length,2,'final generated world owner changed');
  return src.replace(anchor,'  SYS.prepareSanctuaryResident(world,host,run);\n  SYS.r490RepairDoorwayPickups(world,host);\n  }\n  const practiceSpawn=');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [input,output]=process.argv.slice(2);assert(input&&output&&input!==output);
  const next=patchLockedThresholdPickups(fs.readFileSync(input,'utf8'));
  fs.writeFileSync(output,next);console.log(blobSha(next));
}
