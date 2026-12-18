import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");

function verify(source,assert){
  const cut=(name)=>{const a=source.indexOf("function "+name+"("),b=source.indexOf("\nfunction ",a+1);assert(a>=0&&b>a,name);return source.slice(a,b)};
  const C={tile:42},draws=[],rects=[],ops=[],stack=[],state={};
  const ctx=new Proxy({save(){stack.push({...state})},restore(){assert(stack.length);const saved=stack.pop();for(const key of Object.keys(state))delete state[key];Object.assign(state,saved)},drawImage(...a){draws.push(a.slice(-4))},fillRect(...a){rects.push(a)}},{get(o,k){return k in o?o[k]:k in state?state[k]:(...args)=>ops.push([k,...args])},set(o,k,v){state[k]=v;return true}});
  const world={map:Array.from({length:5},()=>Array(5).fill(0)),decor:[],rooms:[{theme:"MOSS_CRYPT"}]},W={roomAt:()=>0};
  const names=["r290ArchitectureFootprint","r290DrawStonePlinth","r239PillarRect","drawR239Pillar","r346DrawSteelRotor"];
  const api=new Function("C","ctx","world","W",names.map(cut).join("\n")+";return {"+names.join(",")+"}")(C,ctx,world,W);
  const pillar={type:"pillar",id:"p",x:2,y:2},q={x:50,y:90},art={complete:true,naturalWidth:16,naturalHeight:48};
  for(const t of [24,32,42,64]){
    C.tile=t;draws.length=0;rects.length=0;
    const expected=api.r239PillarRect(q,t,true);
    assert(expected.h>t,"pillar extends above one tile");
    for(const clear of [true,false,true]){
      world.map[1][2]=clear?0:1;
      assert(api.r290ArchitectureFootprint(pillar,0,-1,0)===clear);
      assert(api.drawR239Pillar(pillar,q,art));
      assert(JSON.stringify(draws.at(-1))===JSON.stringify([expected.x,expected.y,expected.w,expected.h]),"full pillar destination invariant");
    }
    rects.length=0;assert(api.drawR239Pillar(pillar,q,null));
    assert(rects.some(row=>row[1]===expected.y),"fallback reaches original top");
    assert(rects.some(row=>row[1]+row[3]>=expected.y+expected.h-1),"fallback reaches original base");
    assert(stack.length===0,"pillar restores canvas state");
    for(const [active,warning] of [[false,false],[false,true],[true,false]]){
      ops.length=0;api.r346DrawSteelRotor(t*(active?.94:warning?.80:.64),active,warning);
      assert(stack.length===0,"rotor restores canvas state");
      assert(ops.filter(row=>row[0]==="rotate").length===4,"four separate blades");
      assert(ops.filter(row=>row[0]==="closePath").length===20,"five material facets per blade");
      for(const row of ops)for(const v of row.slice(1))if(typeof v==="number")assert(Number.isFinite(v),"finite canvas coordinates");
    }
  }
  assert(source.includes("r346DrawSteelRotor(C.tile*(active?.94:warning?.80:.64),active,warning);"),"new rotor is wired into real hazard rendering");
  assert(!cut("r290ArchitectureFootprint").includes("visibleTo(")&&!cut("r290ArchitectureFootprint").includes("tileInRenderView("),"architecture size must not depend on visibility");
}
verify(source,assert);
console.log("R346 stable pillar geometry, full-height fallback and detailed rotor rendering PASS");
