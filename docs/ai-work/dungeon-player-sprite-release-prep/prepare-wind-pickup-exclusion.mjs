import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const sha=s=>createHash("sha1").update("blob "+Buffer.byteLength(s)+"\0").update(s).digest("hex");
const expected="8e22efa58cb6640c0b56742ef8374d315be300a9";
export function patchWindPickupExclusion(source){
  assert.equal(sha(source),expected,"Reconcile combined R490 source before wind safety changes");
  const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b)};
  let next=replace(source,"host?.traps,bridge?.pitTiles,host?.rareVortexPit?.cells]","host?.traps,bridge?.pitTiles,host?.rareVortexPit?.cells,host?.spiderNest?.corridorCells]");
  next=replace(next,
    "    const moving=(host.items||[]).filter(q=>q&&q.active!==false&&doors.has(cell(q.x,q.y)));",
    `    // Wind tunnels extinguish carried torches; reserve their full footprint
    // for both generation and live drops, including roomless corridor cells.
    const wind=new Map((host.spiderNest?.corridorCells||[]).filter(q=>Number.isInteger(q?.x)&&Number.isInteger(q?.y)).map(q=>[cell(q.x,q.y),q]));
    const moving=(host.items||[]).filter(q=>q&&q.active!==false&&(doors.has(cell(q.x,q.y))||wind.has(cell(q.x,q.y))));`);
  next=replace(next,
    "      const d=doors.get(cell(item.x,item.y)),room=rooms.get(d.roomId);",
    `      const k=cell(item.x,item.y),actualDoor=doors.get(k),inWind=wind.has(k);
      // A wind cell is not a door. Use its own room, if present, solely for
      // ownership preference; never borrow a neighbouring locked room.
      const d=actualDoor||{x:item.x,y:item.y,roomId:W.roomAt(world,item.x,item.y)},room=rooms.get(d.roomId);`);
  next=replace(next,
    "      const fail=reason=>result.unresolved.push({id:item.id??null,kind:item.kind??null,doorId:d.id??null,x:item.x,y:item.y,reason});",
    "      const fail=reason=>result.unresolved.push({id:item.id??null,kind:item.kind??null,doorId:d.id??null,x:item.x,y:item.y,reason,...(inWind?{wind:true}:{})});");
  next=replace(next,
    "      if(door)continue;",
    "      if(door||(host.spiderNest?.corridorCells||[]).some(q=>q.x===item.x&&q.y===item.y))continue;");
  return next;
}
