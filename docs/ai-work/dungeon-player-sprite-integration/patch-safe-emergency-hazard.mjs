import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const hashes={'systems.js':'c92715fc220d9602760813b08a349cfc1cd43b81','v10-42-stage6-zone-gameplay.js':'e4033356a8fb398c3608315468cd036d107143fe','game-core.js':'6c3e2b04e86d7841e132b3a3c4a3c3defb965aa1'};
const hash=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('anchor missing or ambiguous: '+a.slice(0,100));return s.replace(a,b)};
export function patchSources(files){
 for(const [name,expected] of Object.entries(hashes))if(hash(files[name])!==expected)throw Error('not reviewed source: '+name);
 let systems=files['systems.js'],stage=files['v10-42-stage6-zone-gameplay.js'],core=files['game-core.js'];
 // Single-cell fallback is a genuinely timed ember, never a fabricated arrow lane.
 const helper=`  function r490SafeEmergencyHazard(world,host,run){
    if(!world?.map||!host||!Array.isArray(world.rooms))return false;
    if((host.hazardRooms||[]).some(h=>h?.cells?.length||h?.v142WardenCleansed===true))return false;
    const blocked=lootForbiddenCells(host),reservedRooms=new Set([world.startRoomId,world.exitRoomId,host.sigilRoomId,host.trader?.roomId,host.startShop?.roomId,host.spiderNest?.roomId]);
    for(const q of [host.rescue,host.bloodClue,host.memoryPuzzle,host.sequenceTorchPuzzle,host.weightBridge,host.skeletonHorde,host.boulderTrap,...(host.arenas||[]),...(host.timedRooms||[]),...(host.generators||[])])if(q?.roomId!=null)reservedRooms.add(q.roomId);
    if(host.guardian)reservedRooms.add(W.roomAt(world,host.guardian.x,host.guardian.y));
    for(const rows of [host.items,host.chests,host.enemies,host.blockingDecor,host.generators,host.switches,host.shrines,host.shops,host.npcs,host.deathCaches,world.decor,world.wallLights,world.fireplaces,world.sanctuaryPads,[world.start,world.exit,host.stalker,host.guardian,host.rescue,host.trader,host.startShop,host.r349Questgiver]])for(const q of rows||[])if(Number.isInteger(q?.x)&&Number.isInteger(q?.y))blocked.add(cell(q.x,q.y));
    const rooms=world.rooms.filter(r=>r&&!reservedRooms.has(r.id)&&!r.sanctuary&&!r.sigilRoom&&!r.spiderNest&&!r.shopRoom&&!r.traderRoom&&!r.optional).sort((a,b)=>Number(!!b.dedicatedHazardReserved)-Number(!!a.dedicatedHazardReserved)||a.id-b.id);
    for(const room of rooms){
      const open=(x,y)=>inside(room,{x,y})&&world.map[y]?.[x]===0;
      const points=[],entrances=[];
      for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++)if(open(x,y)){
        points.push({x,y});
        if(DIRS.some(([dx,dy])=>!inside(room,{x:x+dx,y:y+dy})&&world.map[y+dy]?.[x+dx]===0))entrances.push({x,y});
      }
      if(!entrances.length)continue;
      for(const q of points){
        if(q.x<=room.x||q.x>=room.x+room.w||q.y<=room.y||q.y>=room.y+room.h||blocked.has(cell(q.x,q.y))||W.roomAt(world,q.x,q.y)!==room.id)continue;
        if(entrances.some(e=>md(e,q)<=2)||(host.doors||[]).some(d=>md(d,q)<=2))continue;
        const key=cell(q.x,q.y),remaining=points.filter(p=>cell(p.x,p.y)!==key);
        if(!remaining.length)continue;
        // Exclude solid obstacles from connectivity, but keep access to pickups.
        const solid=new Set((host.blockingDecor||[]).filter(p=>p?.active!==false).map(p=>cell(p.x,p.y)));
        const safe=remaining.filter(p=>!solid.has(cell(p.x,p.y)));
        if(!safe.length||!DIRS.some(([dx,dy])=>open(q.x+dx,q.y+dy)&&!solid.has(cell(q.x+dx,q.y+dy))))continue;
        const queue=[safe[0]],seen=new Set([cell(safe[0].x,safe[0].y)]);
        for(let i=0;i<queue.length;i++)for(const [dx,dy] of DIRS){
          const x=queue[i].x+dx,y=queue[i].y+dy,k=cell(x,y);
          if(k===key||seen.has(k)||solid.has(k)||!open(x,y))continue;
          seen.add(k);queue.push({x,y});
        }
        if(safe.some(p=>!seen.has(cell(p.x,p.y))))continue;
        const floor=Math.max(1,Number(run?.floor)||1);
        host.hazardRooms=(host.hazardRooms||[]).filter(h=>h?.cells?.length||h?.v142WardenCleansed===true);
        host.hazardRooms.push({id:\`hazard-\${floor}-safe-emergency\`,roomId:room.id,type:'embers',cells:[{...q,group:0}],groups:2,period:2550,warningMs:700,activeMs:760,phase:0,title:'EMBER-TILE VAULT',r489CanonicalGallery:true,r490SafeEmergency:true});
        room.dedicatedHazard=true;room.dedicatedHazardReserved=true;room.hazardType='embers';room.dangerous=true;
        return true;
      }
    }
    // A pathological compact world can have zero legal cells. Do not force
    // a hazard onto an entrance, mandatory objective or an occupied tile.
    return false;
  }
`;
 systems=replace(systems,'  function installDedicatedHazardRooms(',helper+'  function installDedicatedHazardRooms(');
 systems=replace(systems,'return{decorate,lootForbiddenCells,','return{decorate,lootForbiddenCells,r490SafeEmergencyHazard,');
 let a=stage.indexOf('    const sortCandidates=list=>'),b=stage.indexOf('\n    return false\n  }',a);
 if(a<0||b<a)throw Error('Stage6 fallback anchor missing');
 stage=stage.slice(0,a)+`    const made=SYS.r490SafeEmergencyHazard(worldState,hostState,runState);
    if(made){const hazard=hostState.hazardRooms.find(h=>h.r490SafeEmergency);tuneHazard(hazard,profile||profileForFloor(floorOf(runState)),seed,worldState)}
    return made`+stage.slice(b+'\n    return false'.length);
 a=core.indexOf('      const rooms=[...(world?.rooms||[])],ordered=[');b=core.indexOf('\n    }\n  }catch(error){console.error("[Dungeon Carnage] final startWorld hazard invariant failed"',a);
 if(a<0||b<a)throw Error('core fallback anchor missing');
 core=core.slice(0,a)+'      SYS.r490SafeEmergencyHazard(world,host,stage6Run);'+core.slice(b);
 return {'systems.js':systems,'v10-42-stage6-zone-gameplay.js':stage,'game-core.js':core};
}
if(process.argv[2]){const dir=process.argv[2];const out=patchSources(Object.fromEntries(Object.keys(hashes).map(n=>[n,readFileSync(dir+'/'+n,'utf8')])));for(const [n,s] of Object.entries(out))writeFileSync(dir+'/patched-'+n,s);}
