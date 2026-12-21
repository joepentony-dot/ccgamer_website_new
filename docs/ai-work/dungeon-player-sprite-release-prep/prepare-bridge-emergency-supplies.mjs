import assert from 'node:assert/strict';
export function patchBridgeEmergencySupplies(source){
 const start=source.indexOf('  // A completely blocked area retains the old player-tile rescue fallback;');
 const end=source.indexOf('\n}\nfunction restoreWeightBridgeAfterRespawn',start);
 assert(start>=0&&end>start);
 assert(source.slice(start,end).includes('spots[1]||spots[0]||{x:p.x,y:p.y}'));
 return source.slice(0,start)+`  // Never stack emergency supplies or place them on the player's tile. The
  // crossing is a local movement event; when safe ground is exhausted,
  // hand the remaining supply to that player through the normal pickup owner.
  const supplies=[];
  if(noFirearm)supplies.push({id:\`bridge-emergency-weapon-\${Date.now()}\`,kind:"weapon",title:"BRIDGE EMERGENCY FIREARM"});
  if(needsAmmo)supplies.push({id:\`bridge-emergency-ammo-\${Date.now()}\`,kind:"ammo",title:"BRIDGE EMERGENCY AMMO"});
  let placed=0,delivered=0;
  for(const supply of supplies){
    const cell=spots.shift();
    const item={...supply,active:true,r114BridgeEmergency:true};
    if(cell){host.items.push({...item,...cell});placed++}
    else{onCollected({item:{...item,x:p.x,y:p.y},collector:p.id});delivered++}
  }
  showToast("BRIDGE FAILSAFE SUPPLIES",delivered?(placed?"Some emergency supplies were handed directly to you; collect the remaining cache on safe ground, then shoot the mechanism.":"Emergency supplies were handed directly to you because no safe pickup tile was available. Shoot the mechanism."):(noFirearm&&needsAmmo?"A firearm cache and ammunition have appeared on safe ground. Pick them up, then shoot the mechanism.":noFirearm?"A firearm cache has appeared on safe ground so the room cannot trap you.":"An emergency ammo pack has appeared on safe ground. Pick it up, then shoot the switch."),"cyan",9500);host.revision++;return true`+source.slice(end);
}
