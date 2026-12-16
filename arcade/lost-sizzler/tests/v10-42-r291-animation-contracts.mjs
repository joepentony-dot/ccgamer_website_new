import fs from "node:fs";
// Permanent R291 production-source contracts; no copied runtime helpers.
function runR291Contracts(renderer,biome){
  let count=0;
  const check=(condition,message)=>{count++;if(!condition)throw Error(message)};
  const extract=(source,name)=>{
    const a=source.indexOf("function "+name+"("),b=source.indexOf("\n}",a);
    check(a>=0&&b>a,"Missing source function "+name);
    return source.slice(a,b+2);
  };
  const get=(source,names,bindings={})=>new Function(...Object.keys(bindings),names.map(n=>extract(source,n)).join("\n")+"\nreturn {"+names.join(",")+"};")(...Object.values(bindings));
  new Function(renderer);new Function(biome);count+=2;
  const C={tile:42},enemyVisuals=new Map(),ops=[],stack=[];
  const initial={globalAlpha:.65,shadowBlur:8,globalCompositeOperation:"lighter",lineCap:"butt",lineWidth:1,imageSmoothingEnabled:true};
  let attrs={...initial},fault=null;
  const methods={save(){stack.push({...attrs})},restore(){check(stack.length>0,"restore without save");attrs=stack.pop()},createRadialGradient(...a){ops.push(["gradient",...a]);if(fault==="createRadialGradient")throw Error("injected fault");return {addColorStop(...a){ops.push(["stop",...a])}}}};
  const ctx=new Proxy(methods,{get(o,k){return k in o?o[k]:k in attrs?attrs[k]:(...a)=>{ops.push([k,...a]);if(k===fault)throw Error("injected fault")}},set(o,k,v){attrs[k]=v;return true}});
  const reset=()=>{check(stack.length===0,"canvas stack leaked");check(JSON.stringify(attrs)===JSON.stringify(initial),"canvas state leaked");ops.length=0};
  const A=get(renderer,["r291EnemyAttackMotion","r291EnemyWalking","r291ActorContact","r291MeleePresentation","r291DrawAuthoredMeleeSweep","r291MuzzleFx","r291FlamePulse","r291WallEmber","r286AuthoredEnemyPose","r291CarriedTorchOrigin","r291TorchSeed","r286DrawCarriedTorch"],{ctx,C,P:{gold:"#fc0"},enemyVisuals,enemySpriteSeed:()=>17,r248WebHazardFrame:()=>1,r248WebDrawHazardArt:(...a)=>{ops.push(["artist",...a]);return false}});
  const B=get(biome,["r291PuddleSurface","r291DrawPuddleSurface","r291AtmospherePlan","r291DrawAtmosphere"]);
  const actions=[["ranger","ranged","ranged"],["cook","cast","cast"],["firebreather","breath","breath"],["charger","charge-melee","charge"],["spider","melee","pounce"],["ghost","melee","phase"],["knight","melee","heavy"],["ambusher","melee","quick"],["skeleton","melee","strike"]];
  for(const [kind,action,profile] of actions){
    const e=Object.freeze({id:kind,kind,_attackAnimKind:action,_attackAnimAt:1000,_attackAnimMs:400,aiState:"chase",x:3,y:4});
    enemyVisuals.set(kind,{rx:3,ry:4});check(!A.r291EnemyWalking(e),"idle actual position");
    enemyVisuals.set(kind,{rx:2.75,ry:4});check(A.r291EnemyWalking(e),"interpolated movement");
    for(const still of [false,true])for(let i=0;i<=40;i++){
      const t=i/40,p=A.r291EnemyAttackMotion(e,t,still);
      check(p.profile===profile,"profile "+kind);check(Math.abs(p.lunge)<=5&&Math.abs(p.bob)<=3.4&&p.scaleX>=.9&&p.scaleX<=1.1,"bounded pose");
      if(still||i===0||i===40)check(Math.abs(p.lunge)+Math.abs(p.bob)+Math.abs(p.lean)+Math.abs(p.scaleX-1)+Math.abs(p.scaleY-1)<1e-9,"neutral pose");
      const authored=A.r286AuthoredEnemyPose(e,1000+400*t,still);
      check(authored.state===(i===40?"move":"attack"),"authored state");
      if(i<40)check([0,4].includes(authored.column),"valid authored cell");
      check(A.r286AuthoredEnemyPose({...e,hitStunMs:70},1100,still).state==="hurt","hurt priority");
      check(A.r286AuthoredEnemyPose({...e,__defeatProgress:.5,hitStunMs:70},1100,still).state==="death","death priority");
    }
  }
  for(const tile of [24,32,42,64]){
    C.tile=tile;
    for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]])for(const still of [false,true]){
      const d={x,y},origin=A.r291CarriedTorchOrigin(21,21,d,tile);
      check(origin.scale===tile/42&&origin.flameX===origin.x&&Math.abs(origin.flameY-(origin.y-7*tile/42))<1e-9,"torch origin");
      check(A.r286DrawCarriedTorch({torchMs:100},21,21,d,1000,still),"carried torch draws");
      check(ops.some(o=>o[0]==="translate"&&o[1]===origin.x&&o[2]===origin.y),"hand position");
      check(ops.some(o=>o[0]==="artist"&&o[2]===0&&o[3]===-7),"flame artwork origin");
      reset();
    }
    check(A.r291TorchSeed({id:"a"})!==A.r291TorchSeed({id:"b"}),"distinct torch phases");
    for(const hover of [false,true])for(const elite of [false,true]){
      A.r291ActorContact({x:5,y:7},tile,elite,hover);
      check(ops.filter(x=>x[0]==="ellipse").length===(hover?1:2),"contact layers");reset();
    }
    for(const [x,y] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,-1]])for(const still of [false,true]){
      const p=Object.freeze({_meleeSwingAt:1000,_meleeSwingMs:400,_meleeSwingDir:{x,y}});
      const pose=A.r291MeleePresentation(p,1200,still);
      check(pose.base===Math.atan2(y,x),"correct melee facing");
      check(A.r291DrawAuthoredMeleeSweep(p,21,21,1200,still)===!still,"melee visual motion");
      check(ops.filter(x=>x[0]==="arc").length===(still?0:3),"sweep layers");reset();
      check(A.r291MeleePresentation({...p,hitStunMs:1},1200,still)===null,"hurt cancels sweep");
      check(A.r291MeleePresentation(p,1400,still)===null,"expired sweep");
    }
    for(const pattern of ["spread","shock","fire","pierce","single","burst"])for(const frame of [0,1,2,3])for(const still of [false,true]){
      const v=Object.freeze({pattern,accent:"#fc0",firing:true,frame});
      check(A.r291MuzzleFx(16,v,still)===(frame<3),"muzzle clock");reset();
      check(A.r291MuzzleFx(16,{...v,firing:false},still)===false,"no phantom shot");reset();
    }
    for(const seed of [0,17,12345,4294967295])for(const still of [false,true]){
      const p=B.r291PuddleSurface(20,20,tile*.3,tile*.16,seed,1200,!still);
      check(p.glints.length===3&&p.rings.length===(still?0:2),"puddle budget");
      if(still)check(JSON.stringify(p)===JSON.stringify(B.r291PuddleSurface(20,20,tile*.3,tile*.16,seed,4000,false)),"puddle reduced motion");
      B.r291DrawPuddleSurface(ctx,p,tile);check(ops.filter(x=>x[0]==="quadraticCurveTo").length===3,"surface glints");reset();
      for(const kind of ["torch","hearth","lantern"]){
        let prev=1;
        for(let t=0;t<1000;t+=16){const q=A.r291FlamePulse(t,seed,!still,kind);check(q>=.916&&q<=1.084,"pulse range");if(t)check(Math.abs(q-prev)<.01,"pulse continuity");if(still)check(q===1,"static flame");prev=q}
      }
      const ember=A.r291WallEmber(1000,seed,1,tile);check(ember.alpha>=0&&ember.alpha<=.34&&ember.size>=1,"ember bounds");
    }
  }
  for(const [w,h] of [[390,844],[1280,900]])for(const weather of ["rain","crypt-mist","ashfall","arcane-dust","draft","none"])for(const limited of [false,true]){
    const v=Object.freeze({x:3,y:7,w,h});
    const p=B.r291AtmospherePlan(weather,v,42,1200,limited);
    check(p.length===(weather==="none"?0:weather==="crypt-mist"?(limited?3:6):limited?5:12),"weather budget");
    check(JSON.stringify(p)===JSON.stringify(B.r291AtmospherePlan(weather,v,42,1200,limited)),"deterministic weather");
    if(p.length)check(JSON.stringify(p)!==JSON.stringify(B.r291AtmospherePlan(weather,v,42,2100,limited)),"weather movement");
    check(B.r291DrawAtmosphere(ctx,v,p,"160,120,255")===Boolean(p.length),"weather draw");reset();
    if(weather==="crypt-mist"){fault="createRadialGradient";try{B.r291DrawAtmosphere(ctx,v,p,"160,120,255");throw Error("expected fault")}catch(e){check(e.message==="injected fault","mist exception")}finally{fault=null}reset()}
  }
  check(renderer.includes("r286DrawWallLightSpill(l,now,animateFx,pulse)"),"shared spill pulse integrated");
  check(renderer.includes("r291DrawAuthoredMeleeSweep(p,cx,cy,now,still)"),"melee integrated");
  check(biome.includes("r291DrawPuddleSurface(ctx,surface,tile);"),"water integrated");
  check(biome.includes("if(severe()||reduced()||typeof ctx==="),"weather motion gate");
  return count;
}
const renderer=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const biome=fs.readFileSync(new URL("../js/v10-42-r6-biome-environment-director.js",import.meta.url),"utf8");
console.log("R291 actual-source animation contracts PASS",runR291Contracts(renderer,biome));
