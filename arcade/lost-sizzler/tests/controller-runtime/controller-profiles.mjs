/* Detached DC-PAD prototype. No production input, save or DOM ownership. */
export const DEADZONE_PRESETS=Object.freeze([.25,.28,.35,.45,.55]);
export const DEFAULT_DEADZONE=.28;
export const STORAGE_KEY='ccg-dungeon-controller-profiles-v1';
const VERSION=1, MAX_PROFILES=32, MAX_BYTES=65536;
const RESERVED=new Set([12,13,14,15]); // existing fixed D-pad owner
const DEFAULTS=[Object.freeze({fire:0,dash:5,potion:2,utility:1,teleport:3,door:4,banish:6,inventory:8,pause:9}),Object.freeze({fire:0,dash:5,potion:2,inventory:8,pause:9})];
function descriptor(slot,pad){
  if(![0,1].includes(slot)||!pad||!Number.isInteger(pad.buttons?.length)||pad.buttons.length<0||pad.buttons.length>256||!Number.isInteger(pad.axes?.length)||pad.axes.length>64)return null;
  const id=String(pad.id||''),mapping=String(pad.mapping||'');
  if(id.length>512||mapping.length>64)return null;
  return {slot,id,mapping,buttons:pad.buttons.length,axes:pad.axes.length};
}
function validDescriptor(d){return d&&[0,1].includes(d.slot)&&typeof d.id==='string'&&d.id.length<=512&&typeof d.mapping==='string'&&d.mapping.length<=64&&Number.isInteger(d.buttons)&&d.buttons>=0&&d.buttons<=256&&Number.isInteger(d.axes)&&d.axes>=0&&d.axes<=64;}
function identity(d){return JSON.stringify([d.slot,d.id,d.mapping,d.buttons,d.axes]);}
function defaults(d){return Object.fromEntries(Object.entries(DEFAULTS[d.slot]).map(([a,b])=>[a,b<d.buttons?b:null]));}
function validated(d,proposal){
  if(!proposal||typeof proposal!=='object'||Array.isArray(proposal))return null;
  const keys=Object.keys(DEFAULTS[d.slot]),seen=new Set(),out={};
  if(Object.keys(proposal).length!==keys.length)return null;
  for(const action of keys){
    if(!Object.hasOwn(proposal,action))return null;
    const b=proposal[action];
    if(b!==null&&(!Number.isInteger(b)||b<0||b>=d.buttons||RESERVED.has(b)||seen.has(b)))return null;
    if(b!==null)seen.add(b);out[action]=b;
  }
  return out;
}
export function createControllerProfiles(storage){
  const profiles=new Map();let loadStatus='empty';
  try{
    const raw=storage?.getItem(STORAGE_KEY);
    if(raw!=null){
      if(typeof raw!=='string'||raw.length>MAX_BYTES)throw Error('size');
      const record=JSON.parse(raw);
      if(record?.version!==VERSION||!Array.isArray(record.profiles)||record.profiles.length>MAX_PROFILES)throw Error('schema');
      const pending=new Map();
      for(const row of record.profiles){
        if(!validDescriptor(row?.device))throw Error('device');
        const d=row.device,k=identity(d),map=validated(d,row.bindings);
        if(!map||pending.has(k)|| (row.deadzone!==undefined&&!DEADZONE_PRESETS.includes(row.deadzone)))throw Error('bindings');
        pending.set(k,{device:{slot:d.slot,id:d.id,mapping:d.mapping,buttons:d.buttons,axes:d.axes},bindings:map,deadzone:row.deadzone??DEFAULT_DEADZONE});
      }
      for(const [k,v] of pending)profiles.set(k,v);
      loadStatus='loaded';
    }
  }catch(_){loadStatus='unavailable-or-invalid';}
  function persist(next){
    try{
      if(!storage||typeof storage.setItem!=='function')return false;
      const raw=JSON.stringify({version:VERSION,profiles:[...next.values()]});
      if(raw.length>MAX_BYTES)return false;
      storage.setItem(STORAGE_KEY,raw);return true;
    }catch(_){return false;}
  }
  function get(slot,pad){const d=descriptor(slot,pad);return d?{...(profiles.get(identity(d))?.bindings||defaults(d))}:null;}
  function set(slot,pad,proposal){
    const d=descriptor(slot,pad),map=d&&validated(d,proposal);if(!map)return{ok:false,persisted:false,reason:'invalid'};
    const k=identity(d);if(!profiles.has(k)&&profiles.size>=MAX_PROFILES)return{ok:false,persisted:false,reason:'profile-limit'};
    const next=new Map(profiles),row={device:d,bindings:map,deadzone:profiles.get(k)?.deadzone??DEFAULT_DEADZONE};next.set(k,row);
    const persisted=persist(next);profiles.set(k,row);
    return{ok:true,persisted,reason:persisted?'saved':'session-only'};
  }
  function getDeadzone(slot,pad){const d=descriptor(slot,pad);return d?(profiles.get(identity(d))?.deadzone??DEFAULT_DEADZONE):null;}
  function setDeadzone(slot,pad,value){
    const d=descriptor(slot,pad);if(!d||!DEADZONE_PRESETS.includes(value))return{ok:false,persisted:false,reason:'invalid'};
    const k=identity(d);if(!profiles.has(k)&&profiles.size>=MAX_PROFILES)return{ok:false,persisted:false,reason:'profile-limit'};
    const row={device:d,bindings:get(slot,pad),deadzone:value},next=new Map(profiles);next.set(k,row);
    const persisted=persist(next);profiles.set(k,row);return{ok:true,persisted,reason:persisted?'saved':'session-only'};
  }
  function reset(slot,pad){
    const d=descriptor(slot,pad);if(!d)return{ok:false,persisted:false,reason:'invalid'};
    const k=identity(d),next=new Map(profiles);next.delete(k);
    const persisted=persist(next);profiles.delete(k);
    return{ok:true,persisted,reason:persisted?'saved':'session-only'};
  }
  return Object.freeze({get,set,getDeadzone,setDeadzone,reset,loadStatus,get count(){return profiles.size;}});
}
