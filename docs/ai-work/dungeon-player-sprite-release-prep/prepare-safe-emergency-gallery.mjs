import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {blobSha} from "./patch-game-renderer.mjs";
const input=process.argv[2],output=process.argv[3];
assert.ok(input&&output&&path.resolve(input)!==path.resolve(output));
const root="arcade/lost-sizzler/js/";
const known={"systems.js":"c92715fc220d9602760813b08a349cfc1cd43b81","game-core.js":"6c3e2b04e86d7841e132b3a3c4a3c3defb965aa1","v10-42-stage6-zone-gameplay.js":"e4033356a8fb398c3608315468cd036d107143fe"};
const src=Object.fromEntries(Object.entries(known).map(([name,sha])=>{const s=fs.readFileSync(path.join(input,root,name),"utf8");assert.equal(blobSha(s),sha,"fresh baseline required: "+name);return[name,s]}));
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b)};
const helper=`  // Emergency hazards are optional when no safe chamber exists. Never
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
    const rooms=(world.rooms||[]).filter(r=>r&&!busy.has(Number(r.id))&&!r.sanctuary&&!r.sigilRoom&&!r.spiderNest)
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
`;
src["systems.js"]=replace(src["systems.js"],"  // R478: match each intended",helper+"  // R478: match each intended");
src["systems.js"]=replace(src["systems.js"],"return{decorate,lootForbiddenCells,","return{decorate,lootForbiddenCells,r490EnsureSafeEmergencyGallery,");
src["systems.js"]=replace(src["systems.js"],"    const intended=floor>=5?r486GalleryTypes(floor,count):null;",`    // Locked doors may not be discoverable as open map thresholds. Enforce
    // the same breathing space for every actual doorway before planning lanes.
    for(const d of host.doors||[])if(Number.isInteger(d?.x)&&Number.isInteger(d?.y)){
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(Math.abs(dx)+Math.abs(dy)<=2)blocked.add(cell(d.x+dx,d.y+dy));
    }
    const intended=floor>=5?r486GalleryTypes(floor,count):null;`);

const stage=src["v10-42-stage6-zone-gameplay.js"],a=stage.indexOf("    const sortCandidates=list=>list.sort("),b=stage.indexOf("\n  function applyZoneGameplay(",a);
assert.ok(a>0&&b>a);
src["v10-42-stage6-zone-gameplay.js"]=stage.slice(0,a)+`    if(!SYS.r490EnsureSafeEmergencyGallery(worldState,hostState,floorOf(runState),"stage6"))return false;
    const hazard=hostState.hazardRooms.find(q=>q.r490SafeEmergencyGallery);
    if(hazard)tuneHazard(hazard,profile||profileForFloor(floorOf(runState)),seed,worldState);
    return true
  }
`+stage.slice(b);
const core=src["game-core.js"],ca=core.indexOf("      const rooms=[...(world?.rooms||[])],ordered=["),cb=core.indexOf("\n    }\n  }catch(error){console.error(\"[Dungeon Carnage] final startWorld hazard invariant failed\"",ca);
assert.ok(ca>0&&cb>ca);
src["game-core.js"]=core.slice(0,ca)+`      // Use the same safe placement owner as Stage6, even if its wrapper was replaced.
      SYS.r490EnsureSafeEmergencyGallery(world,host,floor,"startworld");`+core.slice(cb);
for(const [name,s] of Object.entries(src)){const target=path.join(output,root,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,s);console.log(name,blobSha(s))}
