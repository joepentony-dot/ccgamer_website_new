import assert from 'node:assert/strict';
export function patchGentleOpeningGalleryDepth(source){
 const replace=(a,b)=>{assert.equal(source.split(a).length,2,"R490 gallery depth patch anchor: "+a);source=source.replace(a,b)};
 replace('  // Emergency hazards are optional when no safe chamber exists.', '  // Match the live gentle-opening owner: Floor 1 protects depths 0–2; later floors protect depths 0–1.\n  const r490GalleryBeyondGentleOpening=(room,floor)=>Number(room?.depth||0)>(Number(floor)===1?2:1);\n  // Emergency hazards are optional when no safe chamber exists.');
 replace('r&&!busy.has(Number(r.id))&&!r.sanctuary&&!r.sigilRoom&&!r.spiderNest)', 'r&&r490GalleryBeyondGentleOpening(r,floor)&&!busy.has(Number(r.id))&&!r.sanctuary&&!r.sigilRoom&&!r.spiderNest)');
 replace('Boolean(room&&!room.sanctuary&&!room.sigilRoom&&!room.spiderNest&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=minW&&room.h>=minH)', 'Boolean(room&&r490GalleryBeyondGentleOpening(room,floor)&&!room.sanctuary&&!room.sigilRoom&&!room.spiderNest&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=minW&&room.h>=minH)');
 const start=source.indexOf('    const hazardReserveLarge=');const end=source.indexOf('    const hazardReserveCoveredIds=',start);
 assert(start>=0&&end>start);
 const before=source.slice(start,end),after=before.replaceAll('room&&room.id!==world.startRoomId','room&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId').replaceAll('room?.optional&&room.id!==world.startRoomId','room?.optional&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId');
 assert.equal((after.match(/r490GalleryBeyondGentleOpening/g)||[]).length,5);
 source=source.slice(0,start)+after+source.slice(end);
 replace('room&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=2&&room.h>=2&&!hazardReserveCoveredIds.has(room.id)', 'room&&r490GalleryBeyondGentleOpening(room,reserveFloor)&&room.id!==world.startRoomId&&room.id!==world.exitRoomId&&room.w>=2&&room.h>=2&&!hazardReserveCoveredIds.has(room.id)');
 return source;
}
