import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const play=fs.readFileSync(path.join(root,"js/game-play.js"),"utf8");

assert.match(
  play,
  /function projectileImpactFxAllowed\(\)\{return particles\.length<620&&rings\.length<96&&floaters\.length<72\}/,
  "crowded projectile impacts must shed only redundant outer FX before the render pools saturate"
);
assert.match(
  play,
  /if\(projectileImpactFxAllowed\(\)\)\{burst\(e\.x,e\.y,impactCol,20,1\.35\);ring\(e\.x,e\.y,impactCol,28\)\}const owner=findLocal\(b\.owner\)\|\|p1;if\(owner\)r302PlayerImpact\(e,b\.power,b\.element,owner,\{x:-b\.dx,y:-b\.dy,weapon:"gun"\}\)/,
  "FX pressure must not skip projectile damage ownership"
);
assert.match(
  play,
  /retainLive\(particles,260,MAX_GAMEPLAY_PARTICLES\)/,
  "particle pool cap must remain bounded"
);
assert.match(
  play,
  /retainLive\(rings,220,MAX_GAMEPLAY_RINGS\)/,
  "ring pool must be bounded during crowded combat"
);
assert.match(
  play,
  /retainLive\(floaters,360,96\)/,
  "floating combat text pool must be bounded during crowded combat"
);
assert.ok(
  play.includes("const overflow=Math.max(0,write-limit)"),
  "visual FX caps must still evict oldest overflow, not skip legitimate effects"
);
assert.ok(
  play.includes("rows.length=write"),
  "visual FX retirement must shrink each bounded pool in place"
);
assert.doesNotMatch(
  play,
  /projectileImpactFxAllowed\(\)[\s\S]{0,420}(?:e\.hp\s*[-+]=|knockEnemyAway\s*=)/,
  "render-pressure shedding must not change damage or knockback semantics"
);


/* The shield-aware owner must receive impact even with saturated FX pools.
 * Execute the actual collision branch and actual scoped impact wrapper. */
const local=fs.readFileSync(path.join(root,"js/game-local-runtime.js"),"utf8");
const start=play.indexOf("const e=host.enemies.find(e=>e.alive&&e.x===Math.round(nx)&&e.y===Math.round(ny));if(e){const impactCol=");
const end=play.indexOf("\n",start);
const ownerStart=local.indexOf("const r302ImpactOrigins=");
const ownerEnd=local.indexOf("function damageEnemy(",ownerStart);
assert.ok(start>=0&&end>start&&ownerStart>=0&&ownerEnd>ownerStart);
const collision=new Function(local.slice(ownerStart,ownerEnd)+`
  function damageEnemy(e,power,element,attacker){
    calls.push([e.id,power,element,attacker.id,r302ImpactOrigins.get(e)]);
    r302ImpactOrigins.delete(e);
  }
  const P={purple:"purple",cyan:"cyan",orange:"orange",gold:"gold"};
  let calls=[],fx=[];
  const burst=(...args)=>fx.push(args),ring=(...args)=>fx.push(args);
  return function run(allowed,knownOwner,pierce){
    calls=[];fx=[];
    const e={id:"e1",alive:true,x:2,y:3},host={enemies:[e]},nx=2,ny=3;
    const p1={id:"fallback"},p2={id:"shooter"},findLocal=()=>knownOwner?p2:null;
    const projectileImpactFxAllowed=()=>allowed;
    const b={owner:"shooter",power:4,element:"shock",dx:1,dy:0,pierce,ttl:10};
    for(let i=0;i<1;i++){${play.slice(start,end)}}
    return {calls,fx:fx.length,pierce:b.pierce,ttl:b.ttl,retained:r302ImpactOrigins.has(e)};
  };
`)();
for(const allowed of [true,false])for(const knownOwner of [true,false])for(const pierce of [0,1]){
  const result=collision(allowed,knownOwner,pierce);
  assert.deepEqual(result.calls,[["e1",4,"shock",knownOwner?"shooter":"fallback",{x:-1,y:-0,weapon:"gun"}]],"FX pressure must preserve the actual directional damage owner and payload");
  assert.equal(result.fx,allowed?2:0);
  assert.equal(result.pierce,0);
  assert.equal(result.ttl,pierce?10:0);
  assert.equal(result.retained,false,"scoped impact origin must be cleared");
}

console.log("PASS V10.42 R53 crowded projectile FX pressure contract");
