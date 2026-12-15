/* The Lost Sizzler V10.42 r6 — deterministic biome/environment director.
 * Presentation-first: derives all room dressing from run seed, floor and room id.
 * Does not alter movement, combat, saves, network authority or progression locks.
 */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V142_R6_BIOME_ENVIRONMENT_DIRECTOR__)return;
  window.__CCG_LOST_SIZZLER_V142_R6_BIOME_ENVIRONMENT_DIRECTOR__=true;

  const C=window.CCG_CONFIG,W=window.CCGWorld;
  if(!C||!W||typeof W.createHostState!=="function")return;

  const BIOMES={
    threshold:{id:"threshold",name:"RUINED THRESHOLD",material:"weathered flagstone",weather:"rain",accent:"168,163,156",shadow:.18,motes:"rain"},
    driveworks:{id:"driveworks",name:"1541 DRIVEWORKS",material:"blue-grey drive steel",weather:"draft",accent:"114,215,255",shadow:.22,motes:"drive-dust"},
    iron:{id:"iron",name:"IRON KEEP",material:"riveted keepstone",weather:"draft",accent:"214,164,108",shadow:.26,motes:"sparks"},
    budget:{id:"budget",name:"BUDGET VAULTS",material:"ochre stockroom stone",weather:"arcane-dust",accent:"255,216,90",shadow:.23,motes:"paper-dust"},
    cartridge:{id:"cartridge",name:"CARTRIDGE CATACOMBS",material:"green slotstone",weather:"draft",accent:"114,255,155",shadow:.25,motes:"slot-dust"},
    tapes:{id:"tapes",name:"TAPE LABYRINTH",material:"violet archive stone",weather:"arcane-dust",accent:"215,184,255",shadow:.27,motes:"tape-dust"},
    bone:{id:"bone",name:"MOSS CRYPT",material:"crypt limestone",weather:"crypt-mist",accent:"153,194,125",shadow:.31,motes:"mist"},
    demo:{id:"demo",name:"DEMO UNDERCROFT",material:"raster-lit stone",weather:"arcane-dust",accent:"255,91,174",shadow:.25,motes:"raster-dust"},
    modem:{id:"modem",name:"MODEM WARRENS",material:"cyan exchange stone",weather:"draft",accent:"108,236,255",shadow:.27,motes:"carrier-dust"},
    sid:{id:"sid",name:"SID FURNACE",material:"resonant red basalt",weather:"ashfall",accent:"255,104,104",shadow:.28,motes:"hot-dust"},
    ash:{id:"ash",name:"EMBER DEPTHS",material:"scorched basalt",weather:"ashfall",accent:"255,120,72",shadow:.29,motes:"embers"},
    foundry:{id:"foundry",name:"PIXEL FOUNDRY",material:"copper pressstone",weather:"ashfall",accent:"255,153,80",shadow:.30,motes:"forge-sparks"},
    scores:{id:"scores",name:"HIGH SCORE CRYPT",material:"gilded scorestone",weather:"arcane-dust",accent:"255,216,90",shadow:.31,motes:"score-dust"},
    crt:{id:"crt",name:"CRT MAZE",material:"phosphor glassstone",weather:"crypt-mist",accent:"114,255,155",shadow:.32,motes:"phosphor-haze"},
    citadel:{id:"citadel",name:"BLOOD CITADEL",material:"blood-rune obsidian",weather:"ashfall",accent:"255,75,87",shadow:.36,motes:"blood-embers"}
  };
  const state={profiles:0,tileFrames:0,atmosphereFrames:0,lastFloor:0,lastBiome:"",installed:{host:false,tile:false,view:false}};
  const num=(v,f=0)=>{const n=Number(v);return Number.isFinite(n)?n:f};
  const currentRun=()=>{try{return typeof run!=="undefined"?run:null}catch(_){return null}};
  const currentWorld=()=>{try{return typeof world!=="undefined"?world:null}catch(_){return null}};
  const currentHost=()=>{try{return typeof host!=="undefined"?host:null}catch(_){return null}};
  const currentFloor=()=>Math.max(1,Math.min(C.maxFloors||5,Math.floor(num(currentRun()?.floor,1))));
  const currentSeed=()=>String(currentRun()?.seed||"lost-sizzler");
  const reduced=()=>document.body?.classList?.contains("ccg-reduced-motion")||(()=>{try{return matchMedia("(prefers-reduced-motion: reduce)").matches}catch(_){return false}})();
  const performanceTier=()=>String(document.body?.dataset?.v141R47PerformanceTier||"normal");
  const constrained=()=>performanceTier()!=="normal";
  const severe=()=>performanceTier()==="severe";

  function hash32(value){let h=2166136261>>>0;for(const ch of String(value||"")){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}h+=h<<13;h^=h>>>7;h+=h<<3;h^=h>>>17;h+=h<<5;return h>>>0}
  const unit=value=>hash32(value)/4294967296;
  const floorId=floor=>C.proceduralDungeon?.campaignFloors?.find(row=>Number(row.floor)===floor)?.id||"threshold";
  const floorBiome=floor=>BIOMES[floorId(floor)]||BIOMES.threshold;

  function roomRole(room,worldState,hostState){
    if(!room)return"corridor";
    if(room.id===worldState?.startRoomId)return"arrival";
    if(room.id===worldState?.exitRoomId)return"exit";
    if(room.spiderNest||Number(hostState?.spiderNest?.roomId)===room.id)return"web-nest";
    if(room.skeletonHorde||Number(hostState?.skeletonHorde?.roomId)===room.id)return"ossuary";
    if(room.sanctuary)return"sanctuary";
    if(room.traderRoom||Number(hostState?.trader?.roomId)===room.id||Number(hostState?.startShop?.roomId)===room.id)return"trader";
    if(room.sigilRoom||Number(hostState?.sigilRoomId)===room.id)return"sigil";
    if(room.grandHall)return"great-hall";
    if(room.memoryPuzzleRoom||room.sequenceTorchRoom||room.weightBridgeRoom)return"puzzle";
    if(room.dedicatedHazard||room.dangerous)return"hazard";
    if(room.optional)return"secret";
    return"chamber";
  }

  function rareRoleForRoom(room,worldState){
    const variety=worldState?.dungeonVariety;if(!variety||!room)return"";
    const inside=q=>q&&q.x>=room.x&&q.x<=room.x+room.w&&q.y>=room.y&&q.y<=room.y+room.h;
    if((variety.greatHalls||[]).some(part=>(part.cells||[]).some(inside)))return"great-hall";
    if((variety.shortcuts||[]).some(part=>(part.cells||[]).some(inside)))return"shortcut-junction";
    if((variety.parallelLoops||[]).some(part=>(part.cells||[]).some(inside)))return"alternate-route";
    if((variety.alcoves||[]).some(part=>(part.cells||[]).some(inside)))return"hidden-alcove";
    return"";
  }

  function profileRoom(room,worldState,hostState,runState){
    const floor=Math.max(1,Math.min(C.maxFloors||5,Math.floor(num(runState?.floor,1)))),biome=floorBiome(floor),role=roomRole(room,worldState,hostState),rareRole=rareRoleForRoom(room,worldState),seedKey=`${runState?.seed||"lost-sizzler"}|F${floor}|R${room.id}|${role}|${rareRole}`;
    const variants={
      threshold:["collapsed-courtyard","rain-slick-archive","broken-battlement","overgrown-entry"],
      iron:["chain-gallery","riveted-barracks","forge-annex","armour-vault"],
      bone:["moss-ossuary","sunken-crypt","bone-aisle","rooted-tomb"],
      ash:["ember-foundry","charred-vault","lava-drain","smoke-gallery"],
      citadel:["blood-rune-vault","red-bastion","scarlet-apse","last-stand-gallery"]
    };
    const biomeVariants=variants[biome.id]||[biome.id+"-hall",biome.id+"-vault",biome.id+"-gallery",biome.id+"-annex"];
    let variant=biomeVariants[hash32(seedKey)%biomeVariants.length];
    if(role==="web-nest")variant="web-choked-nest";
    if(role==="ossuary")variant="bone-ossuary";
    if(role==="sanctuary")variant=`${biome.id}-sanctuary`;
    if(role==="secret"||rareRole)variant=rareRole||`${biome.id}-secret`;
    const profile={version:"V10.42-r6",floor,biome:biome.id,biomeName:biome.name,material:biome.material,weather:biome.weather,motes:biome.motes,accent:biome.accent,role,rareRole,variant,dressingSeed:hash32(seedKey),density:.42+unit(`${seedKey}|density`)*.34,shadow:Math.min(.42,biome.shadow+unit(`${seedKey}|shadow`)*.07),animationPhase:unit(`${seedKey}|phase`)*Math.PI*2};
    room.v142Environment=profile;room.v142EnvironmentVariant=variant;state.profiles++;return profile;
  }

  function applyEnvironment(worldState,hostState,runState=currentRun()){
    if(!worldState?.rooms||!hostState||!runState)return hostState;
    const floor=Math.max(1,Math.min(C.maxFloors||5,Math.floor(num(runState.floor,1)))),biome=floorBiome(floor),profiles=[];
    for(const room of worldState.rooms)profiles.push(profileRoom(room,worldState,hostState,runState));
    hostState.v142Environment={version:"V10.42-r6",floor,floorId:floorId(floor),biome:biome.id,biomeName:biome.name,weather:biome.weather,motes:biome.motes,accent:biome.accent,seedKey:`${runState.seed||"lost-sizzler"}|F${floor}|ENV-R6`,roomProfiles:profiles.map((p,index)=>({roomId:worldState.rooms[index]?.id,role:p.role,rareRole:p.rareRole,variant:p.variant,dressingSeed:p.dressingSeed}))};
    state.lastFloor=floor;state.lastBiome=biome.id;return hostState;
  }

  const baseCreateHostState=W.createHostState.bind(W);
  W.createHostState=function createHostStateV142R6Environment(worldState){const hostState=baseCreateHostState(worldState);return applyEnvironment(worldState,hostState,currentRun())};
  state.installed.host=true;

  function screenFor(x,y){try{return typeof ws==="function"?ws(x,y):null}catch(_){return null}}
  function profileAt(x,y){try{const worldState=currentWorld(),roomId=W.roomAt(worldState,x,y),room=worldState?.rooms?.[roomId];return room?.v142Environment||null}catch(_){return null}}
  // Same CC BY 4.0 original atlas as R262 Sanctuary water; never modify it.
  // Load lazily so environments that never show shallow water pay no cost.
  let r286PuddleAtlas=null;
  function r286PuddleWaterArt(){
    if(!r286PuddleAtlas&&typeof Image==="function"){
      const root=window.CCGDungeonCarnageItchPackage===true?"":"/arcade/lost-sizzler/";
      r286PuddleAtlas=new Image();r286PuddleAtlas.decoding="async";
      const cache=String(document.querySelector('meta[name="ccg-lost-sizzler-cache"]')?.content||"latest");
      r286PuddleAtlas.src=root+"assets/pixel/visual-overhaul/dawnlike/water-r262.png?v="+encodeURIComponent(cache);
    }
    return r286PuddleAtlas;
  }
  // Shallow rainwater is a surface detail, never a new lake or collision cell.
  // Preserve Sanctuary's separate artist-water owner and all special room art.
  function r288PuddleShore(cx,cy,rx,ry,h){
    const outline=[[-1,-.18],[-.82,-.64],[-.48,-.64],[-.27,-1],[.18,-.87],[.44,-.57],[.82,-.67],[1,-.17],[.76,.31],[.54,.73],[.13,.92],[-.22,.66],[-.61,.83],[-.93,.34]];
    return outline.map(([x,y],i)=>{
      const v=(Math.imul((h^Math.imul(i+1,0x9e3779b9))>>>0,0x85ebca6b)>>>0);
      return [Math.round(cx+rx*x*(.84+(v&15)*.016)),Math.round(cy+ry*y*(.84+((v>>>8)&15)*.016))];
    });
  }
function r291PuddleSurface(cx,cy,rx,ry,h,clock,animate){
  const time=animate&&Number.isFinite(clock)?Math.max(0,clock):0,seed=h>>>0;
  const glints=Array.from({length:3},(_,i)=>{
    const phase=(seed%37)*.17+i*1.83+time/(790+i*170);
    const shift=Math.sin(phase),light=animate?.5+.5*Math.cos(phase+.55):.5;
    return {x:cx+rx*(-.56+i*.34+shift*.055),y:cy+ry*(-.25+i*.22+Math.sin(phase*.8)*.045),width:rx*(.24+(i%2)*.12),bend:ry*(.025+light*.045),alpha:.17+light*.14};
  });
  const rings=animate?Array.from({length:2},(_,i)=>{
    const period=i===0?1800:2300,phase=((time+seed%period+i*970)%period)/period;
    const envelope=Math.sin(Math.PI*phase),radius=rx*(.075+phase*.58),alpha=.39*envelope*(1-phase*.5);
    return {x:cx+(i===0?-.23:.25)*rx,y:cy+(i===0?-.13:.18)*ry,radius,vertical:radius*ry/rx,alpha,impact:phase<.13?Math.sin(Math.PI*phase/.13)*.42:0};
  }):[];
  return {glints,rings,driftX:animate?Math.sin(time/620+seed%31):0,driftY:animate?Math.cos(time/870+seed%19):0};
}
function r291DrawPuddleSurface(ctx,surface,tile){
  ctx.save();try{
    ctx.shadowBlur=0;ctx.lineCap="round";ctx.lineWidth=Math.max(.7,tile*.026);
    for(const g of surface.glints){
      ctx.strokeStyle=`rgba(184,218,214,${g.alpha.toFixed(3)})`;
      ctx.beginPath();ctx.moveTo(g.x,g.y);ctx.quadraticCurveTo(g.x+g.width*.52,g.y-g.bend,g.x+g.width,g.y);ctx.stroke();
    }
    for(const q of surface.rings){
      if(q.alpha>.001){
        ctx.strokeStyle=`rgba(11,37,44,${(q.alpha*.68).toFixed(3)})`;
        ctx.beginPath();ctx.ellipse(q.x,q.y+tile*.025,q.radius,q.vertical,0,0,Math.PI*2);ctx.stroke();
        ctx.strokeStyle=`rgba(169,210,205,${q.alpha.toFixed(3)})`;
        ctx.beginPath();ctx.ellipse(q.x,q.y,q.radius,q.vertical,0,0,Math.PI*2);ctx.stroke();
      }
      if(q.impact>.001){
        ctx.fillStyle=`rgba(206,230,224,${q.impact.toFixed(3)})`;const size=Math.max(1,tile*.037);
        ctx.fillRect(q.x-size*.5,q.y-size*.5,size,size);
      }
    }
  }finally{ctx.restore()}
}
  function drawThresholdPuddle(s,tile,h,now,animate){
    const cx=s.x+tile*(.39+((h>>>3)%7)*.032),cy=s.y+tile*(.43+((h>>>6)%5)*.045),rx=tile*(.24+(h%4)*.025),ry=tile*(.14+((h>>>9)%3)*.025);
    const points=r288PuddleShore(cx,cy,rx,ry,h),surface=r291PuddleSurface(cx,cy,rx,ry,h,now,animate);
    const path=(dy=0)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y+dy):ctx.moveTo(x,y+dy));ctx.closePath()};
    ctx.save();try{
      ctx.beginPath();ctx.rect(s.x,s.y,tile,tile);ctx.clip();
      ctx.fillStyle="rgba(9,19,23,.48)";path(1);ctx.fill();
      ctx.strokeStyle="rgba(18,32,31,.34)";ctx.lineWidth=Math.max(1,tile*.055);path();ctx.stroke();
      ctx.fillStyle="rgba(50,85,90,.54)";path();ctx.fill();
      ctx.save();try{
        path();ctx.clip();
        const art=r286PuddleWaterArt();
        if(art?.complete&&art.naturalWidth===64&&art.naturalHeight===16){
          ctx.save();try{
            const dx=surface.driftX,dy=surface.driftY;
            ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=.64;
            ctx.drawImage(art,18,2,12,12,Math.floor(cx-rx*1.34+dx*rx*.10),Math.floor(cy-ry*1.34+dy*ry*.10),Math.ceil(rx*2.68),Math.ceil(ry*2.68));
          }catch(_){}finally{ctx.restore()}
        }
        ctx.lineWidth=1;
        ctx.strokeStyle="rgba(177,206,199,.43)";ctx.beginPath();ctx.moveTo(...points[1]);ctx.lineTo(...points[2]);ctx.lineTo(...points[3]);ctx.lineTo(...points[4]);ctx.stroke();
        r291DrawPuddleSurface(ctx,surface,tile);
      }finally{ctx.restore()}
    }finally{ctx.restore()}
  }
  function drawFloorDressing(x,y,profile,h,s){
    if(typeof ctx==="undefined"||!s||!profile)return;
    const w=currentWorld(),room=w?.rooms?.[W.roomAt(w,x,y)];
    if(room?.sanctuary||profile.role==="sanctuary")return;
    const tile=num(C.tile,42),wall=w?.map?.[y]?.[x]!==0,now=performance.now(),animate=!reduced()&&!constrained()&&(typeof dungeonRenderQuality!=="function"||dungeonRenderQuality()==="rich"),t=(animate?now/1000:0)+profile.animationPhase;
    ctx.save();
    if(wall){
      if(profile.biome==="iron"&&h%7===0){ctx.strokeStyle="rgba(216,166,100,.30)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s.x+8,s.y+5);ctx.lineTo(s.x+8,s.y+tile-6);ctx.moveTo(s.x+tile-9,s.y+5);ctx.lineTo(s.x+tile-9,s.y+tile-6);ctx.stroke();ctx.fillStyle="rgba(230,190,120,.38)";ctx.fillRect(s.x+6,s.y+8,4,4);ctx.fillRect(s.x+tile-11,s.y+tile-12,4,4)}
      else if(profile.biome==="bone"&&h%6===0){ctx.strokeStyle="rgba(172,196,143,.24)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.x+4,s.y+tile-4);ctx.quadraticCurveTo(s.x+tile*.35,s.y+tile*.35,s.x+tile-5,s.y+7);ctx.stroke()}
      else if(profile.biome==="ash"&&h%5===0){ctx.fillStyle="rgba(255,91,38,.18)";ctx.fillRect(s.x+5+(h%11),s.y+tile-7,8+(h%9),2);if(!constrained()){ctx.shadowColor="rgba(255,91,38,.65)";ctx.shadowBlur=7;ctx.fillStyle="rgba(255,165,74,.35)";ctx.fillRect(s.x+9+(h%17),s.y+tile-8,2,2)}}
      else if(profile.biome==="citadel"&&h%8===0){ctx.strokeStyle="rgba(196,125,255,.28)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s.x+tile/2,s.y+7);ctx.lineTo(s.x+tile-8,s.y+tile/2);ctx.lineTo(s.x+tile/2,s.y+tile-7);ctx.lineTo(s.x+8,s.y+tile/2);ctx.closePath();ctx.stroke()}
      if(profile.role==="web-nest"&&h%3===0){ctx.strokeStyle="rgba(232,237,246,.38)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s.x+2,s.y+3);ctx.quadraticCurveTo(s.x+tile*.5,s.y+tile*.2,s.x+tile-3,s.y+tile*.55);ctx.moveTo(s.x+3,s.y+tile-3);ctx.quadraticCurveTo(s.x+tile*.6,s.y+tile*.55,s.x+tile-4,s.y+5);ctx.stroke()}
      ctx.restore();return;
    }
    if(profile.biome==="threshold"){
      if(h%7===0&&!room?.traderRoom&&!room?.sigilRoom&&!room?.voidRoom&&!room?.grandHall)drawThresholdPuddle(s,tile,h,now,animate);
      if(h%11===0){ctx.strokeStyle="rgba(174,219,214,.17)";ctx.beginPath();ctx.moveTo(s.x+5,s.y+tile-8);ctx.lineTo(s.x+tile-6,s.y+tile-10);ctx.stroke()}
    }else if(profile.biome==="iron"){
      if(h%6===0){ctx.strokeStyle="rgba(208,151,87,.22)";ctx.lineWidth=1;ctx.strokeRect(s.x+6,s.y+6,tile-12,tile-12);ctx.fillStyle="rgba(232,191,126,.28)";for(const [dx,dy] of [[7,7],[tile-10,7],[7,tile-10],[tile-10,tile-10]])ctx.fillRect(s.x+dx,s.y+dy,2,2)}
    }else if(profile.biome==="bone"){
      // Damp limestone may carry the same shallow rainwater as the entry
      // floor, but much less frequently. Never alter special chambers.
      if(h%17===0&&!room?.traderRoom&&!room?.sigilRoom&&!room?.voidRoom&&!room?.grandHall)drawThresholdPuddle(s,tile,h,now,animate);
      if(h%5===0){ctx.fillStyle="rgba(179,194,151,.13)";ctx.beginPath();ctx.ellipse(s.x+tile*.5,s.y+tile*.58,12+(h%6),5+(h%3),((h>>>4)%5)*.2,0,Math.PI*2);ctx.fill()}
      if((profile.role==="ossuary"||h%13===0)){ctx.strokeStyle="rgba(231,220,178,.25)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.x+9,s.y+tile*.5);ctx.lineTo(s.x+tile-9,s.y+tile*.5);ctx.stroke();ctx.fillStyle="rgba(231,220,178,.28)";ctx.beginPath();ctx.arc(s.x+9,s.y+tile*.5,3,0,Math.PI*2);ctx.arc(s.x+tile-9,s.y+tile*.5,3,0,Math.PI*2);ctx.fill()}
    }else if(profile.biome==="ash"){
      if(h%4===0){ctx.strokeStyle=`rgba(255,86,35,${.12+.06*Math.sin(t+h)})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(s.x+5,s.y+10+(h%8));ctx.lineTo(s.x+tile*.45,s.y+tile*.55);ctx.lineTo(s.x+tile-6,s.y+tile-9);ctx.stroke()}
    }else if(profile.biome==="citadel"){
      if(h%5===0){ctx.strokeStyle="rgba(187,114,255,.19)";ctx.lineWidth=1;ctx.beginPath();ctx.arc(s.x+tile/2,s.y+tile/2,9+(h%5),0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(s.x+tile/2,s.y+7);ctx.lineTo(s.x+tile-8,s.y+tile-9);ctx.lineTo(s.x+8,s.y+tile-9);ctx.closePath();ctx.stroke()}
    }
    if(profile.role==="web-nest"&&h%2===0){ctx.strokeStyle="rgba(235,239,247,.28)";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s.x+2,s.y+3);ctx.quadraticCurveTo(s.x+tile*.45,s.y+tile*.55,s.x+tile-3,s.y+8);ctx.moveTo(s.x+4,s.y+tile-3);ctx.quadraticCurveTo(s.x+tile*.55,s.y+tile*.35,s.x+tile-5,s.y+5);ctx.stroke()}
    if(profile.rareRole&&h%3===0){ctx.strokeStyle="rgba(255,216,90,.18)";ctx.lineWidth=1;ctx.strokeRect(s.x+4,s.y+4,tile-8,tile-8)}
    ctx.restore();
  }

  function installTileWrapper(){
    if(state.installed.tile)return true;
    const base=window.drawTile;if(typeof base!=="function")return false;if(base.__ccgV142R6Environment){state.installed.tile=true;return true}
    const wrapped=function drawTileV142R6(x,y){const result=base.apply(this,arguments);try{const profile=profileAt(x,y),s=screenFor(x,y);if(profile&&s){const h=hash32(`${profile.dressingSeed}|${x},${y}`);if(unit(`${h}|draw`)<=profile.density+.22)drawFloorDressing(x,y,profile,h,s);state.tileFrames++}}catch(_){}return result};
    wrapped.__ccgV142R6Environment=true;wrapped.__ccgOriginal=base;window.drawTile=wrapped;state.installed.tile=true;return true;
  }

function r291AtmospherePlan(weather,v,seed,clock,limited){
  if(!v||![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.w<=0||v.h<=0)return [];
  const time=Number.isFinite(clock)?Math.max(0,clock):0,count=limited?5:12,hash=seed>>>0;
  const wrap=(x,span)=>((x%span)+span)%span;
  const fract=i=>((Math.imul(hash^Math.imul(i+1,0x9e3779b9),0x85ebca6b)>>>0)%10007)/10007;
  const scale=Math.max(.65,Math.min(1.3,Math.min(v.w,v.h)/520));
  if(weather==="rain")return Array.from({length:count},(_,i)=>{
    const depth=.45+.55*fract(i),speed=.11+.14*depth,dx=-.035-.025*depth;
    return {kind:"rain",x:v.x-22+wrap(fract(i+count)*(v.w+44)+time*dx,v.w+44),y:v.y-24+wrap(fract(i+count*2)*(v.h+48)+time*speed,v.h+48),length:(12+13*depth)*scale,slant:(-4-5*depth)*scale,alpha:.08+.11*depth,width:Math.max(.65,depth*scale)};
  });
  if(weather==="crypt-mist")return Array.from({length:limited?3:6},(_,i)=>{
    const radius=Math.min(138,Math.max(28,v.w*.16))*(.8+.38*fract(i));
    return {kind:"mist",x:v.x-radius+wrap(fract(i+7)*(v.w+2*radius)+time*(.010+.009*fract(i)),v.w+2*radius),y:v.y+v.h*(.57+.28*fract(i+17))+(limited?0:Math.sin(time/2400+i)*5),radius,alpha:.023+.021*fract(i+31)};
  });
  if(!["ashfall","arcane-dust","draft"].includes(weather))return [];
  return Array.from({length:count},(_,i)=>{
    const depth=.4+.6*fract(i),phase=fract(i+count*3)*Math.PI*2,timePhase=time/(1700+i*37)+phase;
    const drift=weather==="draft"?.048:weather==="ashfall"?.017:.012,fall=weather==="ashfall"?-.026:weather==="draft"?.007:-.005;
    const x=v.x-10+wrap(fract(i+count)*(v.w+20)+time*drift*depth+Math.sin(timePhase)*7,v.w+20);
    const y=v.y-10+wrap(fract(i+count*2)*(v.h+20)+time*fall*depth+Math.sin(timePhase*.74)*6,v.h+20);
    const glow=.65+.35*Math.sin(timePhase*.8);
    return {kind:weather,x,y,size:(.8+1.15*depth)*scale,alpha:(weather==="ashfall"?.28:weather==="arcane-dust"?.24:.15)*(.6+.4*glow),tail:weather==="draft"?5*depth*scale:weather==="ashfall"?3*depth*scale:0};
  });
}
function r291DrawAtmosphere(ctx,v,plan,accent){
  const colour=/^\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*$/.test(accent||"")?accent:"160,120,255";
  if(!plan.length)return false;
  ctx.save();try{
    ctx.beginPath();ctx.rect(v.x,v.y,v.w,v.h);ctx.clip();ctx.shadowBlur=0;ctx.lineCap="round";
    for(const q of plan){
      if(q.kind==="rain"){
        ctx.strokeStyle=`rgba(174,224,235,${q.alpha.toFixed(3)})`;ctx.lineWidth=q.width;
        ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(q.x+q.slant,q.y+q.length);ctx.stroke();
        if(q.width>.8){ctx.strokeStyle=`rgba(215,238,236,${(q.alpha*.48).toFixed(3)})`;ctx.beginPath();ctx.moveTo(q.x+q.slant*.68,q.y+q.length*.68);ctx.lineTo(q.x+q.slant,q.y+q.length);ctx.stroke()}
      }else if(q.kind==="mist"){
        ctx.save();try{
          ctx.translate(q.x,q.y);ctx.scale(1,.37);const g=ctx.createRadialGradient(0,0,0,0,0,q.radius);
          g.addColorStop(0,`rgba(139,165,132,${q.alpha.toFixed(3)})`);g.addColorStop(.5,`rgba(111,143,111,${(q.alpha*.55).toFixed(3)})`);g.addColorStop(1,"rgba(70,88,68,0)");
          ctx.fillStyle=g;ctx.fillRect(-q.radius,-q.radius,q.radius*2,q.radius*2);
        }finally{ctx.restore()}
      }else{
        const rgb=q.kind==="ashfall"?"255,151,74":q.kind==="draft"?"213,196,163":colour;
        if(q.tail>0){ctx.strokeStyle=`rgba(${rgb},${(q.alpha*.48).toFixed(3)})`;ctx.lineWidth=Math.max(.6,q.size*.58);ctx.beginPath();ctx.moveTo(q.x-q.tail,q.y+(q.kind==="ashfall"?q.tail*.55:0));ctx.lineTo(q.x,q.y);ctx.stroke()}
        ctx.fillStyle=`rgba(${rgb},${q.alpha.toFixed(3)})`;ctx.fillRect(Math.round(q.x),Math.round(q.y),Math.max(1,q.size),Math.max(1,q.size));
      }
    }
    return true;
  }finally{ctx.restore()}
}
  function drawAtmosphere(p,v){
    if(severe()||reduced()||typeof ctx==="undefined"||!v)return;
    const hostState=currentHost(),env=hostState?.v142Environment;if(!env)return;
    const plan=r291AtmospherePlan(env.weather,v,hash32(env.seedKey),performance.now(),constrained());
    if(r291DrawAtmosphere(ctx,v,plan,env.accent))state.atmosphereFrames++;
  }

  function installViewWrapper(){
    if(state.installed.view)return true;
    const base=window.renderView;if(typeof base!=="function")return false;if(base.__ccgV142R6Environment){state.installed.view=true;return true}
    const wrapped=function renderViewV142R6(p,v){const result=base.apply(this,arguments);try{drawAtmosphere(p,v)}catch(_){}return result};
    wrapped.__ccgV142R6Environment=true;wrapped.__ccgOriginal=base;window.renderView=wrapped;state.installed.view=true;return true;
  }

  function installRenderers(){installTileWrapper();installViewWrapper();return state.installed.tile&&state.installed.view}
  installRenderers();
  addEventListener("ccg:v142-ready",()=>{installRenderers();const w=currentWorld(),h=currentHost(),r=currentRun();if(w&&h&&r&&!h.v142Environment)applyEnvironment(w,h,r)},{once:false});
  document.addEventListener("ccg:floor-start",()=>{const w=currentWorld(),h=currentHost(),r=currentRun();if(w&&h&&r)applyEnvironment(w,h,r);installRenderers()});

  window.CCGLostSizzlerV142R6BiomeEnvironmentDirector={version:"V10.42-r6",BIOMES,applyEnvironment,profileRoom,installRenderers,get state(){return state}};
})();