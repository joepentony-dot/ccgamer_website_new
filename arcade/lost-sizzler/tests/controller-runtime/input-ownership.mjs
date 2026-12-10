// Detached input-source broker. The runtime must dispatch these transitions via
// its existing simulation owner; never dispatch a second synthetic attack.
export function createInputOwnership() {
  const bySource = new Map(), byCode = new Map();
  const valid = v => typeof v === 'string' && v.length > 0;
  function replace(source, desired) {
    if (!valid(source) || !Array.isArray(desired) || !desired.every(valid)) throw new TypeError('Invalid source or keys');
    const next = new Set(desired), before = bySource.get(source) ?? new Set(), changes = [];
    // Update atomically before the caller handles edges (direction changes).
    for (const code of before) if (!next.has(code)) {
      const owners = byCode.get(code); owners.delete(source);
      if (!owners.size) { byCode.delete(code); changes.push({code, down:false}); }
    }
    for (const code of next) if (!before.has(code)) {
      let owners = byCode.get(code);
      if (!owners) { owners = new Set(); byCode.set(code, owners); changes.push({code, down:true}); }
      owners.add(source);
    }
    if (next.size) bySource.set(source,next); else bySource.delete(source);
    return changes;
  }
  function set(source, code, down) {
    if (!valid(code) || typeof down !== 'boolean') throw new TypeError('Invalid key transition');
    const next = new Set(bySource.get(source)); if (down) next.add(code); else next.delete(code);
    return replace(source,[...next]);
  }
  function clear() {
    const changes = [...byCode.keys()].map(code=>({code,down:false}));
    byCode.clear(); bySource.clear(); return changes;
  }
  return {replace,set,release:source=>replace(source,[]),clear,held:code=>byCode.has(code),keys:()=>[...byCode.keys()],sources:code=>[...(byCode.get(code)??[])]};
}
// Standard Gamepad API only: extra nonstandard axes must be calibrated, not
// guessed. Resting triggers are buttons in the standard mapping.
export function standardNeutral(pad) {
  if (!pad || pad.connected===false || pad.mapping !== 'standard' || !pad.axes || !pad.buttons || pad.axes.length<2 || pad.buttons.length<1) return false;
  return Array.from(pad.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<.20) && Array.from(pad.buttons).every(b=>b && b.pressed===false && Number.isFinite(b.value)&&b.value>=0&&b.value<.25);
}
// Call each animation frame, including menus, and on disconnect/blur. A neutral
// frame arms the next frame; it never emits input itself. Identity is supplied
// by the slot router. Nonstandard devices require an explicit calibrated test.
export function createNeutralGate(neutral=standardNeutral) {
  let identity=null, armed=false;
  function reset(){identity=null;armed=false;}
  function sample({key,context,pad,active=true}) {
    if (!active||!pad||pad.connected===false||key==null){reset();return false;}
    const next=JSON.stringify([key,context]);
    if(next!==identity){identity=next;armed=false;}
    if(!armed){if(neutral(pad))armed=true;return false;}
    return true;
  }
  return {sample,reset};
}
