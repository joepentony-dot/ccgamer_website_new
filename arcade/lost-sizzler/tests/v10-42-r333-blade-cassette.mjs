import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const get=(name)=>{const a=source.indexOf("function "+name+"("),b=source.indexOf("\nfunction ",a+1);assert(a>=0&&b>a);return source.slice(a,b)};
const C={tile:42};let ops=[],stack=[],depth=0;
const ctx=new Proxy({save(){stack.push({...state});depth++},restore(){Object.assign(state,stack.pop());depth--}}, {get(o,k){return k in o?o[k]:k in state?state[k]:(...args)=>ops.push([k,...args])},set(o,k,v){state[k]=v;ops.push([k,v]);return true}});
const state={shadowBlur:7,fillStyle:"#aaa",strokeStyle:"#bbb",lineWidth:3};
const names=["r292HazardMotion","r333DrawBladeCassette","r333DrawBladeDrive"];
const api=new Function("C","ctx",names.map(get).join("\n")+"\nreturn {"+names.join(",")+"}")(C,ctx);
const sample=(active,warning,still,now)=>{ops=[];const before=JSON.stringify(state);api.r333DrawBladeCassette({x:10,y:20},active,warning);api.r333DrawBladeDrive({x:10,y:20},active,warning,still,now,2);assert.equal(depth,0);assert.equal(JSON.stringify(state),before);assert.equal(ops.filter(o=>o[0]==="clip").length,2);assert(ops.length<220);for(const row of ops){for(const v of row.slice(1))if(typeof v==="number")assert(Number.isFinite(v));if(row[0]==="fillRect")assert(row[1]>=10&&row[2]>=20&&row[1]+row[3]<=10+C.tile&&row[2]+row[4]<=20+C.tile)}return JSON.stringify(ops)};
for(const t of [24,32,42,64]){C.tile=t;for(const [active,warning] of [[false,false],[false,true],[true,false]]){const still=sample(active,warning,true,0);assert.equal(still,sample(active,warning,true,900));assert(still.includes(active?"#d96e53":warning?"#e5be70":"#565951"));const a=sample(active,warning,false,100),b=sample(active,warning,false,625);assert.equal(a===b,!active&&!warning);}}
assert(source.includes("r333DrawBladeCassette(s,active,warning);"));assert(source.includes("r333DrawBladeDrive(s,active,warning,reduced,now,cell.group);"));
assert(!source.includes("ctx.drawImage(blade,-size/2,-size/2,size,size)"));
assert(source.includes("r346DrawSteelRotor(C.tile*(active?.94:warning?.80:.64),active,warning);"));
console.log("R333 mechanical blade cassette/drive state, clipping and animation PASS");
