/* Dungeon Carnage original whole-actor sprite bundle — generated from checkpoint modules. */
(()=>{
"use strict";
if(window.CCGDungeonPlayerFrameArt)return;
// Dungeon Carnage: original whole-frame character art, including R501 directional silhouettes.
// All artwork is freshly authored as fitted pixel geometry; no external assets.
// This module has no game state mutation, network access or DOM side effects.
const SIZE=64;
const SLOTS=Object.freeze(["head","body","hands","feet","trinket"]);
const GEAR_NAMES=Object.freeze({
  head:["SCOUT HOOD","ARCHIVE HOOD","TORCHFINDER HELM","WARDEN CIRCLET","LEGENDARY VISOR"],
  body:["PADDED VEST","SCAVENGER JACKET","ARCHIVE CUIRASS","WARDEN PLATE","LEGENDARY BREASTPLATE"],
  hands:["UTILITY GLOVES","SCAVENGER GLOVES","VAULTGRIP GLOVES","WARDEN GAUNTLETS","LEGENDARY GAUNTLETS"],
  feet:["EXPLORER BOOTS","RUNNER BOOTS","VAULT RUNNER BOOTS","WARDEN BOOTS","LEGENDARY BOOTS"],
  trinket:["COPPER TOKEN","DUNGEON CHARM","ARCHIVE TALISMAN","WARDEN AMULET","LEGENDARY RELIC"]
});
const DIRECTIONS=["south","east","north","west"];
const POSES=["idle","step-a","step-b","windup","strike","fire","hurt"]; // compatible proof-atlas labels
const PHASE_COUNTS=Object.freeze({idle:6,move:8,melee:8,fire:5,hurt:4});
const MELEE=["archive-sword","sid-sabre","gold-medal-greatsword","zzap-power-blade"];
const GUNS=["pulse","spread","fire","shock","pierce","repeater"];
const RARITIES=["COMMON","UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"];
const TIER_FALLBACK={COMMON:0,RARE:1,SUPERIOR:2,ENCHANTED:3,LEGENDARY:4};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const integer=(v,min,max,fallback=min)=>Number.isFinite(Number(v))?clamp(Math.floor(Number(v)),min,max):fallback;
function gearIndex(item,slot){
  if(!item||typeof item!=="object"||(item.kind&&item.kind!=="wearable"))return -1;
  const name=String(item.name||"").toUpperCase().trim();
  const candidates=GEAR_NAMES[slot];
  const exact=candidates.indexOf(name);
  const matched=exact!==-1?exact:candidates.map((n,i)=>({n,i})).filter(({n})=>name.endsWith(" "+n)).sort((a,b)=>b.n.length-a.n.length)[0]?.i??-1;
  if(matched!==-1)return matched;
  const rarity=RARITIES.indexOf(String(item.rarity||"").toUpperCase());
  if(rarity!==-1)return rarity;
  return TIER_FALLBACK[String(item.gearTier||"").toUpperCase()]??-1;
}
// Only actual equipment determines the named outfit. Carried inventory and
// armour durability never replace or remove a named wearable.
function outfitFromPlayer(p){
  return Object.fromEntries(SLOTS.map(slot=>[slot,gearIndex(p?.wearables?.[slot],slot)]));
}
// Preserve the legacy non-wearable ARMOUR pickup's visible protection when
// no named body piece is equipped. This is a separate visual identity, not
// a fake wearable item; named clothing wins even when durability reaches zero.
function protectionFromPlayer(p,outfit=outfitFromPlayer(p)){
  const n=Number(p?.armor);if(outfit.body>=0||!Number.isFinite(n)||n<=0)return 0;
  return n>12?5:n>=10?4:n>=7?3:n>=4?2:1;
}
function actorState(p,pose="idle",now=0,still=false,visual=null){
  const canonical=pose&&typeof pose==="object",action=canonical&&Object.hasOwn(PHASE_COUNTS,pose.state)?pose.state:null;
  const melee=action==="melee"||(!canonical&&["windup","strike"].includes(pose));
  const d=(melee&&p?._meleeSwingDir)||p?.dir||{};
  const dir=d.y>0?"south":d.y<0?"north":d.x<0?"west":"east";
  const gun=visual?Boolean(visual.gun):Boolean(!melee&&p?.firearmUnlocked&&p?.weapon&&(Number(p.mana)>0||action==="fire"||pose==="fire"));
  const raw=String(visual?.pattern||p?.weapon?.patternOverride||p?.weapon?.id||"pulse").toLowerCase();
  const id=gun?(GUNS.includes(raw)?raw:"pulse"):MELEE.includes(p?.meleeWeapon?.id)?p.meleeWeapon.id:MELEE[0];
  const phase=action?integer(pose.frame,0,PHASE_COUNTS[action]-1):undefined;
  const outfit=outfitFromPlayer(p);
  return {outfit,protection:protectionFromPlayer(p,outfit),dir,pose:canonical?"idle":pose,action,phase,still:Boolean(still),
    aim:d.y?Math.sign(Number(d.x)||0):0,
    torch:Number(p?.torchMs)>0,flame:Number(p?.torchMs)>0&&!still?Math.floor(Math.max(0,now)/140)%3:0,
    sigil:Boolean(p?.sigilReveal||p?.sigilWard||p?.sigilBind||p?.sigilBanish),relics:Array.isArray(p?.relics)?Math.min(3,p.relics.length):0,
    weapon:id,tier:gun?integer(visual?.tier||p?.weapon?.evolutionTier||p?.weaponEvolutionTier,1,6):1,refinement:gun?integer(visual?.refinement??p?.weapon?.refinement,0,3):0};
}
function normalize(state={}){
  const weapon=[...MELEE,...GUNS].includes(state.weapon)?state.weapon:MELEE[0];
  const action=Object.hasOwn(PHASE_COUNTS,state.action)?state.action:null,still=Boolean(state.still);
  const phase=action?(still?({idle:0,move:0,melee:4,fire:0,hurt:1})[action]:integer(state.phase,0,PHASE_COUNTS[action]-1)):0;
  const outfit=Object.fromEntries(SLOTS.map(s=>[s,integer(state.outfit?.[s],-1,4,-1)]));
  return {outfit,protection:outfit.body>=0?0:integer(state.protection,0,5),dir:DIRECTIONS.includes(state.dir)?state.dir:"south",
    pose:action?"idle":POSES.includes(state.pose)?state.pose:"idle",action,phase,still,aim:integer(state.aim,-1,1,0),
    torch:Boolean(state.torch),flame:state.torch&&!still?integer(state.flame,0,2):0,
    sigil:Boolean(state.sigil),relics:integer(state.relics,0,3),
    weapon,tier:GUNS.includes(weapon)?integer(state.tier,1,6):1,refinement:GUNS.includes(weapon)?integer(state.refinement,0,3):0};
}
function frameKey(state){
  const s=normalize(state);
  return [SLOTS.map(k=>s.outfit[k]+1).join(""),s.dir,s.action||s.pose,s.phase,s.still?1:0,s.aim,s.torch?1:0,s.flame,s.sigil?1:0,s.relics,s.weapon,s.tier,s.refinement,s.protection].join("|");
}
// Direct RGBA raster. Filled geometry uses pixel centres, with zero antialiasing.
const RGB=new Map(), rgb=s=>{
  if(!RGB.has(s))RGB.set(s,[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)]);
  return RGB.get(s);
};
function raster(){
  const data=new Uint8ClampedArray(SIZE*SIZE*4);let clipped=0;
  const put=(x,y,c)=>{
    x=Math.round(x);y=Math.round(y);
    if(x<0||x>=SIZE||y<0||y>=SIZE){clipped++;return;}
    const i=(y*SIZE+x)*4,v=rgb(c);data[i]=v[0];data[i+1]=v[1];data[i+2]=v[2];data[i+3]=255;
  };
  const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)put(i,j,c)};
  const line=(x0,y0,x1,y1,c,width=1)=>{
    x0=Math.round(x0);x1=Math.round(x1);y0=Math.round(y0);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
    for(;;){rect(x0-Math.floor(width/2),y0-Math.floor(width/2),width,width,c);if(x0===x1&&y0===y1)break;let t=2*e;if(t>=dy){e+=dy;x0+=sx}if(t<=dx){e+=dx;y0+=sy}}
  };
  const poly=(p,c,edge)=>{
    const xs=p.map(v=>v[0]),ys=p.map(v=>v[1]);
    for(let y=Math.floor(Math.min(...ys));y<=Math.ceil(Math.max(...ys));y++)for(let x=Math.floor(Math.min(...xs));x<=Math.ceil(Math.max(...xs));x++){
      let inside=false;for(let k=0,j=p.length-1;k<p.length;j=k++){
        const [a,b]=p[k],[d,e]=p[j];
        if((b>y+.5)!==(e>y+.5)&&x+.5<(d-a)*(y+.5-b)/(e-b)+a)inside=!inside;
      }if(inside)put(x,y,c);
    }
    if(edge)for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];line(...a,...b,edge)}
  };
  return {data,rect,line,poly,put,get clipped(){return clipped}};
}
const O="#171725",INK="#21202d",DARK="#302139",SKIN="#b67855",SKIN_LIGHT="#e8b783",SKIN_HI="#ffdbab",HAIR="#3c292d",HAIR_HI="#84563a",GOLD="#d9ae62",GOLD_HI="#f4de93";
const palettes=[
  ["#4d3027","#896044","#c89c70","#e9c997","#c8a367","#9fb7b1"],
  ["#25453b","#497363","#8bb49a","#d0e3b6","#d2b06f","#a1e9bb"],
  ["#27384e","#496e91","#9cbed4","#e2f0ea","#d7b684","#9be8ee"],
  ["#503628","#956739","#ddb171","#fff0ae","#f1d078","#e7aefe"],
  ["#3b2953","#7552a1","#c999e7","#f0d4fe","#f4ce82","#ff8fd8"]
];
const cloth=["#2c2238","#523965","#926aa6","#c39cc7","#c4a461","#b2a5c8"];
const baseBoot=["#302529","#5a4034","#926a49","#c09a71","#b39361","#b39361"];
// Original neutral metal protection, distinct from any named wearable palette.
const protectionPalettes=[
  ["#3b3540","#686573","#aaa6b4","#d8d6dd","#aa946e","#d5c7a8"],
  ["#303a40","#596e72","#9cb0ae","#d7e5db","#b6a083","#bfd2cf"],
  ["#26323b","#526873","#9fb7c4","#e3eef0","#c0a46f","#c2dbe3"],
  ["#273039","#667b87","#bccad2","#edf5f3","#ddbf83","#cce4e6"],
  ["#242d37","#6b8292","#c4d8e0","#f4faf3","#e8c36b","#9bd4e2"]
];
const pfor=(i,base=cloth)=>i>=0?palettes[i]:base;
function transform(art,mirror,dy){
  const t=(x,y)=>[mirror?SIZE-1-x:x,y+dy];
  return {put:(x,y,c)=>art.put(...t(x,y),c),rect:(x,y,w,h,c)=>art.rect(mirror?SIZE-x-w:x,y+dy,w,h,c),
    line:(x,y,x2,y2,c,w=1)=>art.line(...t(x,y),...t(x2,y2),c,w),
    poly:(points,c,e)=>art.poly(points.map(([x,y])=>t(x,y)),c,e)};
}
function boot(a,x,y,index,side=false){
  const [s,m,h,hi,trim]=pfor(index,baseBoot),w=index>=3?9:7;
  const toe=side?4:1;
  a.poly([[x-w/2,y-7],[x+w/2,y-7],[x+w/2,y-2],[x+w/2+toe,y],[x+w/2+toe,y+3],[x-w/2-1,y+3],[x-w/2-1,y]],s,O);
  a.rect(x-Math.floor(w/2)+1,y-5,w-1,4,m);
  a.line(x-Math.floor(w/2)+1,y-6,x+Math.floor(w/2)-1,y-6,h);
  a.line(x-Math.floor(w/2),y+1,x+Math.floor(w/2)+toe-1,y+1,m);
  const tip=x+Math.floor(w/2)+toe;
  a.line(x-2,y,tip-2,y,h);a.line(x-1,y-1,tip-3,y-1,m);
  a.put(x-2,y,hi);a.rect(tip-1,y+1,1,2,s);
  if(index<2){a.line(x-2,y-5,x+1,y-4,s);a.line(x-1,y-3,x+2,y-4,h)}
  if(index>=1)a.line(x-Math.floor(w/2)+1,y-3,x+Math.floor(w/2)-1,y-3,trim);
  if(index>=2){a.rect(x-1,y-4,2,4,h);a.put(x,y-4,hi)}
  if(index===4){a.rect(x-1,y-6,2,2,trim);a.put(x,y-6,hi)}
}
function leg(a,x,y,offset,index,side=false){
  a.poly([[x-4,39],[x+4,39],[x+3,y-5],[x+offset+4,y-3],[x+offset-4,y-3],[x-4,44]],"#373044",O);
  a.line(x-2,41,x+offset-2,y-5,"#75617e",2);
  boot(a,x+offset,y,index,side);
}
function hand(a,x,y,index,back=false){
  const [s,m,h,hi,trim]=pfor(index,[SKIN,SKIN_LIGHT,SKIN_HI,SKIN_HI,GOLD,GOLD]);
  const w=index>=3?8:6;
  a.poly([[x-w/2,y-3],[x+w/2,y-3],[x+w/2+1,y+1],[x+2,y+4],[x-3,y+4],[x-w/2-1,y]],s,O);
  a.rect(x-2,y-2,4,4,m);a.line(x-2,y-2,x+2,y-2,h);
  a.line(x-2,y+1,x,y+1,s);a.put(x+1,y-1,h);
  if(index>=1)a.line(x-3,y+2,x+3,y+2,trim);
  if(index>=2){a.rect(x-1,y-1,3,2,h);a.put(x,y-1,hi)}
  if(index===4)a.put(x+2,y,trim);
}
function arm(a,shoulder,grip,body,handIndex,side=false,palette=null){
  const [s,m,h,hi,trim]=palette||pfor(body);
  const [sx,sy]=shoulder,[x,y]=grip,ex=Math.round((sx+x)/2),ey=Math.round((sy+y)/2);
  a.line(sx,sy,ex,ey,O,8);a.line(ex,ey,x,y,O,7);
  a.line(sx,sy,ex,ey,s,6);a.line(ex,ey,x,y,m,5);
  a.line(sx-1,sy-2,ex-1,ey-1,h,2);
  if(body>=2){a.rect(sx-2,sy-2,5,3,m);a.line(sx-2,sy-2,sx+2,sy-2,hi);a.line(ex-2,ey-1,ex+2,ey-1,trim);}
}
// Weapon geometry is oriented around the actual glove position. The grip is
// covered by the hand to prevent detached weapons. Distinct weapon silhouettes.
function weapon(a,x,y,id,tier,refinement,angle){
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const v=(t,s)=>[Math.round(x+dx*t-dy*s),Math.round(y+dy*t+dx*s)];
  const poly=(pts,c,e=O)=>a.poly(pts.map(([t,s])=>v(t,s)),c,e);
  const line=(p,q,c,w=1)=>a.line(...v(...p),...v(...q),c,w);
  if(MELEE.includes(id)){
    const n=MELEE.indexOf(id),len=[18,21,22,22][n],width=[2,2,4,3][n],metal=["#bcc8d1","#73d8df","#ebc778","#df8bd5"][n],highlight=["#f4f9e7","#d4ffff","#fff0bd","#ffd8f3"][n];
    poly([[-5,-1],[-5,1],[3,1],[3,-1]],"#775237");
    poly([[2,-(width+3)],[4,-(width+3)],[4,width+3],[2,width+3]],GOLD);
    if(n===1){
      poly([[4,-2],[len-7,-3],[len-2,-5],[len,-5],[len-3,0],[len-9,2],[4,2]],metal);
      line([5,-1],[len-6,-2],highlight);line([len-6,-2],[len-2,-4],highlight);
    }else if(n===3){
      poly([[4,-3],[10,-4],[15,-3],[len-3,-2],[len,0],[len-3,2],[15,3],[10,4],[4,3]],metal);
      line([5,0],[len-3,0],"#fff1ff",2);line([7,-2],[11,-3],highlight);
      poly([[6,-2],[8,0],[6,2],[4,0]],"#98259d");
    }else{
      poly([[4,-width],[len-5,-width],[len,0],[len-5,width],[4,width]],metal);
      line([5,-width+1],[len-5,-width+1],highlight);
      line([5,0],[len-4,0],n===2?"#a47039":"#5e778d");
    }
    // Expose the crossguard beyond the glove at tile scale. The blade
    // and all ornaments rotate about the same grip as the striking arm.
    for(const sign of [-1,1]){
      const span=sign*(width+3),tip=n===1?4:n===3?8:6;
      line([3,sign*3],[tip,span],O,4);
      line([3,sign*3],[tip,span],n===0?GOLD:highlight,2);
      a.put(...v(tip-1,span),metal);
    }
    if(n===2)poly([[7,-2],[10,0],[7,2],[5,0]],"#ba3d52");
    if(n===1)line([6,1],[10,0],"#21799e");
    a.put(...v(-5,0),GOLD_HI);
    return;
  }
  const barrel=id==="pierce"?20:id==="fire"?18:15+(tier>3?2:0);
  const accent={pulse:"#86e4e8",spread:"#c5ede2",fire:"#ff9958",shock:"#a7bfff",pierce:"#d3b7fe",repeater:"#ebc886"}[id];
  const base=tier>=6?"#c5954c":tier>=4?"#765f8e":"#596e81",shine=tier>=6?"#ffe1a2":"#b5ced6";
  poly([[-5,-3],[4,-4],[barrel-2,-3],[barrel,-2],[barrel,2],[4,3],[0,6],[-4,5]],base);
  line([-4,-2],[barrel-2,-2],shine);line([6,0],[barrel-3,0],accent,2);
  if(id==="spread"){line([5,-4],[barrel,-4],O,3);line([6,-4],[barrel,-4],accent);line([5,4],[barrel,4],O,3);line([6,4],[barrel,4],accent);}
  if(id==="fire"){poly([[7,-4],[barrel-2,-4],[barrel,0],[barrel-2,4],[7,4]],"#b46939");line([8,0],[barrel-2,0],accent,2);}
  if(id==="shock"){for(let t=5;t<barrel-2;t+=4)line([t,-5],[t,5],accent,2)}
  if(id==="pierce"){line([9,0],[barrel,0],accent,2);line([10,-2],[barrel-2,-2],shine)}
  if(id==="repeater"){poly([[6,2],[10,2],[10,7],[5,7],[5,4]],"#676054");line([6,6],[9,6],accent)}
  // A dark collar gives the glowing centre contrast against light stone.
  line([barrel-1,-2],[barrel-1,2],INK,2);
  line([barrel-1,-1],[barrel-1,1],accent);
  a.put(...v(barrel,0),"#fff5ce");
  if(id==="fire"){for(let i=7;i<=13;i+=3)line([i,-3],[i,-2],GOLD_HI)}
  if(id==="shock"){for(let i=5;i<barrel-2;i+=4)a.put(...v(i,-4),"#faf6ff")}
  if(tier>=3)line([1,-4],[5,-4],shine,2);
  if(tier>=5)line([barrel-3,-3],[barrel-3,3],GOLD_HI);
  for(let i=0;i<refinement;i++)a.put(...v(2+i*3,1),GOLD_HI);
  return {point:v(barrel,0),angle};
}
function torch(a,x,y,flame){
  a.line(x,y+6,x,y-12,O,5);a.line(x,y+5,x,y-11,"#815335",3);a.line(x-1,y+4,x-1,y-9,"#c69455");
  a.rect(x-3,y-12,7,4,"#57372b");a.line(x-2,y-10,x+2,y-10,GOLD);
  const shift=[-2,2,0][flame];
  a.line(x-2,y-11,x-2,y-9,GOLD_HI);
  a.line(x-1,y-7,x+1,y-6,"#643123");
  a.poly([[x-4,y-12],[x-5,y-17],[x-2,y-21],[x+shift,y-25],[x+2,y-19],[x+5,y-17],[x+4,y-12]],"#d45625",O);
  a.poly([[x-3,y-13],[x-3,y-16],[x+shift,y-22],[x+2,y-17],[x+3,y-14],[x+2,y-12]],"#ff9f3c");
  a.poly([[x-1,y-13],[x-1,y-16],[x+1+Math.sign(shift),y-19],[x+2,y-14],[x+1,y-12]],"#ffe888");
  a.put(x,y-14,"#fff8d2");
}
function torso(a,body,side,back,palette=null){
  const [s,m,h,hi,trim,g]=palette||pfor(body);
  const L=side?24:21,R=side?41:43;
  const corners=body>=3?[[L-3,28],[L,25],[27,24],[37,24],[R,25],[R+3,28],[R,34],[40,42],[24,42],[L,34]]:
    [[L,29],[L+2,25],[27,24],[37,24],[R-2,25],[R,29],[39,42],[25,42]];
  a.poly(corners,s,O);
  a.poly([[L+2,28],[28,26],[36,26],[R-2,28],[38,38],[26,38]],m);
  a.line(L+2,28,L+4,33,h,2);a.line(26,27,side?35:37,27,h);
  if(body<0){
    a.line(29,26,29,36,h,3);a.line(36,27,36,36,m,3);
    a.line(37,32,37,37,s,2);a.put(27,36,hi);a.line(31,37,33,37,h);
    if(back||side){
      // Leather field pack with a buckled flap on the unarmoured tunic.
      const x=side?21:26;
      a.poly([[x,29],[x+10,29],[x+11,37],[x+9,39],[x+1,39],[x-1,37]],"#633838",O);
      a.rect(x+1,31,8,6,"#91543b");a.line(x,33,x+9,33,"#502e2f");
      a.line(x+1,30,x+8,30,"#e09b50");a.rect(x+4,32,2,3,GOLD_HI);
    }
    if(!back){a.line(side?32:L+2,28,39,39,"#b59061",2);a.put(34,33,GOLD_HI)}
    a.poly([[24,26],[32,25],[40,26],[39,28],[33,30],[26,28]],"#a33839",O);
    a.line(27,27,33,28,"#fa7941");a.line(34,28,38,27,"#d54435");
  }else if(body===0){
    for(let y=29;y<38;y+=3){a.line(L+3,y,R-3,y,s);for(let x=L+4;x<R-3;x+=4)a.put(x+(y%2),y-1,h)}
    a.line(L+2,29,28,27,hi);
  }else if(body===1){
    a.line(32,28,32,38,s,2);a.line(34,28,34,37,trim);
    a.rect(L+4,31,5,4,s);a.line(L+4,31,L+8,31,h);a.rect(R-9,34,5,3,s);
    if(back)a.line(27,28,36,38,h,2);
  }else{
    a.poly([[L+5,28],[32,30],[R-5,28],[R-4,33],[38,38],[26,38],[L+4,33]],h,s);
    a.line(L+6,29,31,31,hi);a.line(33,31,R-6,29,hi);a.line(28,35,36,35,s);a.line(29,36,35,36,m);
    if(body>=3){a.poly([[L-2,28],[L+2,25],[L+6,27],[L+5,32],[L,33]],h,s);a.poly([[R+2,28],[R-2,25],[R-6,27],[R-5,32],[R,33]],m,s);a.line(L,27,L+3,26,hi);a.line(R-4,27,R-1,28,trim);}
    if(body===4){a.poly([[32,29],[35,33],[32,36],[29,33]],g,s);a.put(32,31,hi);a.line(L+1,31,L+4,30,trim);a.line(R-4,30,R-1,31,trim);}
    if(back){
      a.poly([[L+6,28],[R-6,28],[R-5,34],[38,38],[26,38],[L+5,34]],m,s);
      a.line(L+6,29,R-6,29,h);a.line(32,29,32,37,s,2);
      for(let y=32;y<=36;y+=2){a.line(27,y,30,y,h);a.line(34,y,37,y,h)}
      if(body===4){a.poly([[32,28],[35,31],[32,34],[29,31]],trim,s);a.put(32,30,g)}
    }
  }
  a.rect(25,39,14,3,"#4d362b");a.line(26,39,37,39,trim);
  a.rect(30,39,5,4,trim);a.rect(31,40,3,2,s);a.put(31,39,hi);
}
// The split hem sits behind the legs. Its displacement follows the existing
// stride phases, independent of frame rate and suppressed for reduced motion.
function mantle(a,q,side,palette){
  const [s,m,h,hi,trim]=palette||pfor(q.outfit.body);
  const stride=q.action==="move"&&!q.still?[1,2,3,2,0,1,2,1][q.phase]:0;
  const edge=side?17-stride:17, hem=side?44-Math.floor(stride/2):44;
  const lining=q.outfit.body<0&&!palette?"#983c3f":s;
  a.poly([[26,25],[36,25],[side?36:46,hem],[37,42],[34,40],
    [31,43],[26,41],[edge,hem+2],[edge+2,hem-3],[edge-1,hem-2],[23,32]],lining,O);
  a.line(24,31,edge+2,hem-4,m,2);
  a.line(edge+1,hem,23,hem-2,trim);a.put(edge+2,hem,hi);
  if(!side){a.line(39,33,44,42,m);a.line(40,41,44,42,trim)}
  else{a.line(23,37,edge+4,hem-3,h);a.line(24,39,edge+6,hem-2,s)}
}
function eyes(a,x,y,side,flinch){
  for(const i of side?[x]:[x,64-x]){
    const d=i<32?1:-1;
    a.line(i-d,y-2,i+d,y-1,HAIR);
    if(flinch){a.line(i-d,y+1,i+d,y,INK);continue}
    a.rect(i-1,y,3,2,INK);a.put(i-d,y,SKIN_HI);
  }
}
function head(a,index,side,back,flinch){
  const [s,m,h,hi,trim,g]=pfor(index);
  // The baseline human has a readable profile and warm face; equipment changes
  // the whole head silhouette instead of blitting an item icon over the face.
  const face=side?[[27,13],[37,13],[41,17],[41,20],[43,21],[40,23],[38,26],[28,26],[25,22],[25,16]]:
    [[26,13],[38,13],[41,17],[41,22],[37,26],[27,26],[23,22],[23,17]];
  a.poly(face,back?HAIR:SKIN,O);
  if(back){a.poly([[25,16],[27,13],[38,13],[40,16],[39,24],[36,25],[27,24]],HAIR);a.line(27,15,36,15,HAIR_HI,2);a.line(27,16,26,21,HAIR_HI)}
  else{
    a.poly(side?[[29,15],[37,15],[39,18],[39,22],[36,24],[29,24],[27,21],[27,17]]:[[27,16],[37,16],[39,19],[38,23],[35,25],[29,25],[26,22],[25,19]],SKIN_LIGHT);
    a.line(side?33:27,17,37,17,SKIN_HI);a.put(side?38:28,20,INK);if(!side)a.put(36,20,INK);
    a.put(side?40:32,22,SKIN_HI);a.line(side?35:31,24,side?39:34,24,"#a7624c");
  }
  if(index<0){
    a.poly(side?[[24,15],[26,10],[35,10],[40,13],[39,17],[34,14],[30,17],[27,20],[24,19]]:[[24,15],[26,10],[36,10],[40,13],[41,17],[37,16],[35,14],[29,17],[25,20],[23,18]],HAIR,O);
    a.line(27,12,35,12,HAIR_HI,2);a.line(27,13,25,16,HAIR_HI);
    if(back){
      a.poly([[24,16],[29,14],[35,12],[39,14],[39,21],[36,25],[26,23]],HAIR);
      a.line(30,15,34,13,HAIR_HI);a.line(27,17,29,16,HAIR_HI);
    }
    a.poly([[23,18],[22,13],[25,13],[24,9],[29,10],[33,7],[37,10],[31,12],[26,17]],HAIR,O);
    a.line(25,11,28,12,HAIR_HI);a.line(30,11,33,9,HAIR_HI);a.line(30,13,34,12,"#be8051");
    a.line(24,17,25,22,HAIR,2);
    if(back){a.line(26,19,28,23,HAIR_HI);a.line(38,18,37,22,HAIR_HI)}
    else{
      eyes(a,side?38:28,20,side,flinch);
      a.line(side?30:26,19,side?31:26,21,HAIR);
      if(!side)a.line(39,18,38,22,HAIR);
      a.line(side?33:27,17,side?35:29,16,HAIR_HI);
      a.line(side?33:28,24,side?38:36,24,HAIR_HI);a.line(side?35:30,25,side?38:34,25,HAIR);
      a.line(side?34:30,23,side?37:33,23,SKIN_HI);
    }
    return;
  }
  if(index<=1){
    a.poly([[22,18],[24,12],[28,9],[36,8],[41,12],[43,18],[40,25],[38,28],[26,28],[23,24]],s,O);
    a.poly([[24,17],[26,12],[29,10],[36,10],[40,13],[41,17],[38,21],[26,21]],m);
    a.line(25,15,28,11,h,2);a.line(30,10,35,10,hi);
    if(!back){a.poly(side?[[31,16],[37,15],[40,19],[40,23],[36,25],[31,24],[29,20]]:[[27,16],[37,16],[40,19],[38,24],[32,26],[26,24],[24,19]],O);
      a.poly(side?[[33,17],[37,17],[39,20],[38,23],[32,24],[31,20]]:[[28,18],[36,18],[38,20],[36,23],[29,24],[26,20]],SKIN_LIGHT);
      eyes(a,side?37:29,20,side,flinch);
      a.line(side?32:27,23,side?38:37,23,s);a.line(side?33:29,24,side?37:35,24,m);
    }else{a.line(32,11,32,25,h);a.line(27,25,37,25,m)}
    if(index===0){
      a.poly([[24,15],[21,16],[23,12],[27,9],[31,8],[35,9],[28,11]],m,O);
      a.line(25,12,30,9,h);a.put(29,10,hi);
      a.line(23,19,25,24,m);a.line(24,18,27,15,h);
    }
    if(index===1){
      a.poly([[23,15],[21,10],[26,11],[32,6],[39,11],[36,11],[32,10],[28,13]],s,O);
      a.line(26,12,32,8,h);a.line(33,9,37,11,m);
      a.poly([[31,12],[33,10],[35,12],[33,15]],trim,s);a.put(33,12,g);
      a.line(24,17,27,14,trim);a.line(37,14,40,17,trim);a.put(32,10,trim)}
    return;
  }
  if(index===2){
    a.poly([[22,17],[24,12],[29,8],[36,8],[41,12],[43,17],[42,24],[38,27],[26,27],[22,24]],s,O);
    a.poly([[24,16],[27,12],[31,10],[36,10],[40,14],[41,18],[39,23],[26,23]],m);
    a.line(28,11,35,10,h,2);a.line(24,17,40,17,hi);
    if(!back){a.rect(side?32:26,19,side?10:13,3,O);a.line(side?33:27,19,39,19,g);a.rect(30,23,5,2,h);}
    else a.line(32,11,32,25,h,2);
    const ridge=side?37:32;
    a.poly([[ridge-3,13],[ridge-2,7],[ridge+2,7],[ridge+3,13]],h,O);
    a.line(ridge-1,8,ridge-1,12,hi);
    a.rect(ridge-2,13,5,4,s);a.rect(ridge-1,13,3,3,trim);a.put(ridge,14,hi);
    if(!back){
      a.rect(ridge,18,1,6,h);
      for(let i=-3;i<=3;i+=2)a.rect(ridge+i,23,1,3,O);
      a.line(side?24:23,18,side?29:25,18,h);a.put(side?27:24,20,trim);
    }
    return;
  }
  if(index===3){
    a.poly([[23,16],[24,11],[27,14],[31,8],[34,13],[39,9],[41,15],[43,17],[41,20],[23,20]],m,O);
    a.line(24,16,41,16,h,2);a.line(24,15,40,15,hi);
    if(!back){
      const x=side?37:32;
      a.poly([[x-3,14],[x,10],[x+3,14],[x,18]],trim,O);
      a.rect(x-1,13,3,3,"#8a3655");a.put(x,13,hi);a.put(x-1,14,g);
    }else{a.line(29,14,35,14,s);a.put(32,16,trim)}
    if(!back){
      a.line(26,19,39,19,SKIN);a.rect(side?32:27,20,side?7:11,3,SKIN_LIGHT);
      eyes(a,side?37:28,21,side,flinch);
      a.line(31,23,34,23,SKIN_HI);
    }
    for(const dx of [-1,1]){
      const x=32+dx*9;
      a.poly([[x,18],[x+dx*4,11],[x+dx*3,18],[x+dx,21]],h,O);
      a.line(x,17,x+dx*2,15,hi);
    }
    a.rect(23,19,3,5,m);a.rect(39,19,3,5,m);return;
  }
  a.poly([[21,17],[23,12],[28,8],[32,6],[37,9],[41,12],[43,17],[42,25],[37,28],[27,28],[22,24]],s,O);
  a.poly([[23,16],[27,11],[32,9],[37,11],[41,16],[40,23],[36,26],[28,26],[24,23]],m);
  a.line(27,11,32,8,hi,2);a.line(33,10,39,14,h,2);
  if(!back){a.poly([[24,17],[39,17],[41,20],[38,23],[26,22],[23,20]],O);
    const bridge=side?38:32;
    a.line(side?31:25,18,bridge-2,20,g,2);a.line(bridge+1,20,41,18,g,2);
    a.line(bridge-4,19,bridge-2,20,hi);a.put(bridge+2,19,hi);
    a.poly([[bridge-2,17],[bridge,15],[bridge+2,17],[bridge,24]],trim,s);
    a.put(bridge,17,hi);a.line(bridge-3,24,bridge,26,h);
    if(!side)a.line(bridge,26,bridge+3,24,h);
  }else{a.line(32,11,32,25,h,2);a.line(26,24,38,24,trim)}
  for(const dx of side?[-1]:[-1,1]){
    const x=32+dx*9;
    a.poly([[x,23],[x+dx*4,19],[x+dx*2,18],[x+dx*5,11],[x+dx*4,6],[x+dx,12],[x-dx,14]],s,O);
    a.line(x,16,x+dx*4,9,h,2);a.line(x,18,x+dx*3,16,trim);
    a.put(x+dx*3,11,hi);a.put(x,17,hi);
  }
}
function pendant(a,i,side,back){
  if(i<0)return;
  const [s,m,h,hi,trim,g]=pfor(i);
  if(back){a.line(30,26,34,26,trim);a.put(32,27,g);return}
  const x=side?34:32;
  a.line(27,26,x,30,trim);a.line(side?38:37,26,x,30,trim);
  if(i===0){a.rect(x-1,30,3,3,s);a.put(x,31,trim)}
  else if(i===1){a.poly([[x,29],[x+2,31],[x,34],[x-2,31]],g,s);a.put(x,30,hi)}
  else if(i===2){a.poly([[x-2,29],[x+2,29],[x+2,32],[x,34],[x-2,32]],m,s);a.put(x,31,g);a.line(x-1,30,x+1,30,hi)}
  else if(i===3){a.poly([[x,29],[x+3,31],[x+2,34],[x-2,34],[x-3,31]],trim,s);a.rect(x-1,31,3,2,g);a.put(x,31,hi)}
  else {a.poly([[x,28],[x+3,30],[x+2,34],[x,35],[x-2,34],[x-3,30]],trim,s);a.poly([[x,29],[x+2,31],[x,34],[x-2,31]],g);a.put(x,30,hi)}
}
// Full eight-phase animation follows canonical draw timing, retaining the same
// body contact anchor. Offsets affect stride, limb articulations and grip, not
// gameplay position. The whole torso/gear is fitted to the same actor pose.
const WALK_PHASES=Object.freeze([
  [-2,2,0,2,-1],[-3,1,2,0,-2],[-1,0,2,0,0],[2,-2,2,0,1],
  [3,-1,0,2,2],[0,1,0,2,0],[-2,1,1,0,-1],[0,0,0,0,0]
]);
const MELEE_GRIPS=Object.freeze({
  east:[[42,35,-.55],[39,30,-1.45],[36,28,-1.82],[40,32,-.5],[40,35,.05],[39,38,.43],[40,36,.15],[41,35,-.35]],
  north:[[45,34,-1.02],[43,29,-1.75],[39,29,-2.1],[42,32,-1.5],[42,32,-.8],[41,36,-.45],[42,35,-.7],[44,34,-1]],
  south:[[19,34,2.15],[21,29,-2],[23,30,-1.5],[25,32,2.9],[19,36,2.2],[20,37,1.6],[21,36,1.9],[19,34,2.3]]
});
function geometry(q){
  const side=q.dir==="east"||q.dir==="west",back=q.dir==="north",mirror=q.dir==="west",
        oldAnim=q.pose==="step-a"?-1:q.pose==="step-b"?1:0;
  const walk=q.action==="move"?WALK_PHASES[q.phase]:oldAnim===-1?WALK_PHASES[0]:oldAnim===1?WALK_PHASES[4]:WALK_PHASES[7];
  const [lOff,rOff,lLift,rLift,armSwing]=q.still?[0,0,0,0,0]:walk;
  const hurt=q.action==="hurt"?q.phase:q.pose==="hurt"?1:-1;
  // Global canonical bob/recoil is applied once by the game renderer.
  const dy=0;
  let weaponGrip=side?[42,35]:back?[45,34]:[19,34],
      torchGrip=side?[19,33]:back?[19,33]:[45,33],angle=side?-.48:back?-1.02:2.15;
  const meleePhase=q.action==="melee"?q.phase:q.pose==="windup"?1:q.pose==="strike"?4:-1;
  if(meleePhase>=0&&!GUNS.includes(q.weapon)){
    const [x,y,a]=MELEE_GRIPS[side?"east":back?"north":"south"][meleePhase];weaponGrip=[x,y];angle=a;
  }
  if(GUNS.includes(q.weapon)){
    const recoil=q.action==="fire"&&!q.still?[0,3,2,1,0][q.phase]:0;
    angle=side?-.17:back?-1.07:1.98;
    weaponGrip=side?[39-recoil,q.action==="fire"?34:35]:back?[43,34+recoil]:[19,34-recoil];
  }
  if(q.action==="idle"&&!q.still){const breath=[0,-1,-1,0,1,0][q.phase];weaponGrip[1]+=breath;torchGrip[1]-=breath}
  if(!q.still){weaponGrip[1]+=armSwing;torchGrip[1]-=armSwing;}
  if(hurt>=0&&!q.still){const flinch=[-1,1,0,2][hurt];weaponGrip[1]+=flinch;torchGrip[1]-=flinch;}
  // Four cardinal torso profiles; for diagonal aim, bias the held weapon's
  // angle toward lateral aim. Canonical directional combat FX retain true aim.
  if(!side&&q.aim!==0&&!GUNS.includes(q.weapon)){
    angle+=(back?1:-1)*q.aim*.12;
    if(back)weaponGrip[0]=Math.min(42,weaponGrip[0]);
    if(!back&&weaponGrip[0]<21&&angle>2.6)weaponGrip[0]=21;
  }
  if(GUNS.includes(q.weapon)&&(q.action==="fire"||q.pose==="fire"||q.aim!==0)){
    // Cardinal body profile is a visual choice; the barrel and muzzle use
    // the full actual attack vector. West receives the existing raster mirror.
    angle=side?0:Math.atan2(back?-1:1,q.aim);
    if(!side&&q.aim!==0)weaponGrip[0]=back?40:23;
    // Keep long barrels within the 64px authored frame at vertical angles.
    if(!side&&!back)weaponGrip[1]=Math.min(weaponGrip[1],36);
  }
  return {side,back,mirror,dy,weaponGrip,torchGrip,angle,
    left:[side?28:27,50-lLift,side?lOff:-lOff],right:[side?35:36,50-rLift,side?rOff:-rOff],
    ws:side?[38,29]:back?[41,29]:[23,29],ts:side?[25,29]:back?[23,29]:[41,29]};
}
function charmVisual(a,q,side,back){
  if(q.sigil){
    const x=side?37:back?35:36;
    a.poly([[x,38],[x+2,40],[x,42],[x-2,40]],"#a78deb",O);
    a.put(x,39,"#e9d1ff");
  }
  for(let i=0;i<q.relics;i++){const x=back?27+i*2:26+i*2;a.put(x,41,GOLD_HI);a.put(x,42,"#a87844")}
}
function renderFrame(state={}){
  const q=normalize(state),r=raster(),g=geometry(q),{side,back,mirror,dy,weaponGrip,torchGrip,angle,left,right,ws,ts}=g;
  const a=transform(r,mirror,dy),gear=q.outfit;
  const body=q.protection?Math.min(4,q.protection-1):gear.body,palette=q.protection?protectionPalettes[q.protection-1]:null;
  mantle(a,q,side,palette);
  leg(a,...left,gear.feet,side);leg(a,...right,gear.feet,side);
  arm(a,ts,torchGrip,body,gear.hands,side,palette);
  if(q.torch)torch(a,...torchGrip,q.flame);
  hand(a,...torchGrip,gear.hands,back);
  torso(a,body,side,back,palette);pendant(a,gear.trinket,side,back);charmVisual(a,q,side,back);
  head(a,gear.head,side,back,q.action==="hurt"&&!q.still&&q.phase<2);
  arm(a,ws,weaponGrip,body,gear.hands,side,palette);
  const gun=weapon(a,...weaponGrip,q.weapon,q.tier,q.refinement,angle);
  hand(a,...weaponGrip,gear.hands,back);
  const point=(x,y)=>({x:mirror?SIZE-1-x:x,y:y+dy});
  const muzzle=gun?{...point(...gun.point),angle:mirror?Math.PI-gun.angle:gun.angle}:null;
  const flame=q.torch?point(torchGrip[0],torchGrip[1]-17):null;
  return {width:SIZE,height:SIZE,pixels:r.data,clipped:r.clipped,key:frameKey(q),anchors:{flame,muzzle}};
}
// Bounded frame cache: consumers of a future integration would construct a
// drawable once on miss and draw only the whole actor image on cache hits.
function makeFrameCache(limit=160,generate=renderFrame){
  const max=integer(limit,1,512,160),map=new Map();
  return {
    get(state){const key=frameKey(state);if(map.has(key)){const value=map.get(key);map.delete(key);map.set(key,value);return value;}
      const value=generate(state);map.set(key,value);while(map.size>max)map.delete(map.keys().next().value);return value;},
    has(state){return map.has(frameKey(state));},clear(){map.clear();},get size(){return map.size;},get limit(){return max;}
  };
}

// Browser-neutral whole-actor Canvas2D integration. No player state mutations.
// This is intended for the protected game loader as a classic bundled script.

const TILE_RATIO=56/42;
const FOOT_Y=54;
const MAX_PENDING_PREFETCH=4;
const MAX_PREFETCH_VISIBILITY_AGE_MS=120;
function actorBounds(cx,cy,tile){
  const side=Math.max(1,Math.round(tile*TILE_RATIO));
  return {x:Math.round(cx-side/2),y:Math.round(cy+tile*.4-FOOT_Y*side/SIZE),side};
}
function createPlayerFrameRuntime({
  createCanvas=()=>{const c=document.createElement("canvas");c.width=SIZE;c.height=SIZE;return c;},
  limit=160,
  schedule=(typeof requestIdleCallback==="function"?fn=>requestIdleCallback(fn,{timeout:250}):null),
  clock=()=>typeof performance==="object"&&typeof performance.now==="function"?performance.now():Date.now(),
  onError=error=>console.warn("Dungeon Carnage full-frame artwork fallback",error)
}={}){
  let generated=0,draws=0,failures=0,prefetches=0,prefetchStale=0,prefetchDeduped=0,prefetchLimited=0,epoch=0;
  let last=new WeakMap();
  const pending=new WeakMap(),pendingKeys=new Map();
  const cache=makeFrameCache(limit,state=>{
    const f=renderFrame(state);
    if(f.clipped)throw new Error("Full actor frame clipped: "+f.key);
    const canvas=createCanvas();canvas.width=SIZE;canvas.height=SIZE;
    const c=canvas.getContext("2d");if(!c)throw new Error("Actor canvas unavailable");
    const img=c.createImageData(SIZE,SIZE);img.data.set(f.pixels);c.putImageData(img,0,0);
    generated++;
    return {image:canvas,key:f.key,anchors:f.anchors};
  });
  function pointInWorld(point,rect){
    if(!point)return null;
    const scale=rect.side/SIZE;
    return {x:rect.x+(point.x+.5)*scale,y:rect.y+(point.y+.5)*scale,...(Number.isFinite(point.angle)?{angle:point.angle}:{})};
  }
  function forget(p){if(p&&typeof p==="object")last.delete(p)}
  function prefetchNext(p,state,visibleKey){
    if(!schedule||!p||pending.has(p)||state.still||!state.action||!Object.hasOwn(PHASE_COUNTS,state.action))return;
    const count=PHASE_COUNTS[state.action],nextPhase=state.phase+1;
    if(nextPhase>=count&&["melee","fire","hurt"].includes(state.action))return;
    const next={...state,phase:nextPhase%count},nextKey=frameKey(next);
    if(cache.has(next))return;
    // A shared sprite state needs only one speculative job. Bound outstanding
    // browser callbacks globally, including stale actors awaiting their callback.
    if(pendingKeys.has(nextKey)){prefetchDeduped++;return}
    if(pendingKeys.size>=MAX_PENDING_PREFETCH){prefetchLimited++;return}
    const ticket={epoch,visibleKey,nextKey,done:false};
    pending.set(p,ticket);pendingKeys.set(nextKey,ticket);
    const finish=()=>{
      if(ticket.done)return false;
      ticket.done=true;
      if(pending.get(p)===ticket)pending.delete(p);
      if(pendingKeys.get(nextKey)===ticket)pendingKeys.delete(nextKey);
      return true;
    };
    try{schedule(deadline=>{
      if(!finish())return;
      // Equip/unequip, torch, pose, mode fallback, cache reset and actor
      // removal can all make this speculation obsolete before idle time.
      const visible=last.get(p);
      if(ticket.epoch!==epoch||visible?.result.key!==ticket.visibleKey||clock()-visible.seenAt>MAX_PREFETCH_VISIBILITY_AGE_MS){prefetchStale++;return}
      try{
        if(deadline&&typeof deadline.timeRemaining==="function"&&deadline.timeRemaining()<6)return;
        if(cache.has(next))return;
        const before=generated;cache.get(next);if(generated!==before)prefetches++;
      }catch(_){/* Actual visible render owns fallback and error reporting. */}
    })}catch(_){finish()}
  }
  function draw(ctx,p,{cx,cy,tile,pose,visual,now,still=false,freezeFlame=false}={}){
    try{
      if(!ctx||!p||typeof p!=="object"||![cx,cy,tile,now].every(Number.isFinite)||tile<=0){forget(p);return null;}
      // Freeze only flame phase; the real draw timestamp owns anchor freshness.
      const state=actorState(p,pose,freezeFlame?0:now,still,visual);
      const frame=cache.get(state),rect=actorBounds(cx,cy,tile);
      ctx.save();
      try{ctx.imageSmoothingEnabled=false;ctx.shadowBlur=Math.min(3,Math.max(0,Number(ctx.shadowBlur)||0));ctx.drawImage(frame.image,rect.x,rect.y,rect.side,rect.side)}finally{ctx.restore()}
      const result={rect,key:frame.key,flame:pointInWorld(frame.anchors.flame,rect),muzzle:pointInWorld(frame.anchors.muzzle,rect)};
      last.set(p,{result,now,tile,rx:p.rx,ry:p.ry,seenAt:clock()});draws++;
      prefetchNext(p,state,frame.key);
      return result;
    }catch(error){forget(p);failures++;if(failures===1)try{onError(error)}catch(_){}return null;}
  }
  function lastTorchOrigin(p,now,tile){
    const row=p&&last.get(p);
    if(!(p?.torchMs>0)||!row||row.tile!==tile||row.rx!==p.rx||row.ry!==p.ry||now<row.now||now-row.now>100||!row.result.flame)return null;
    return {flameX:row.result.flame.x,flameY:row.result.flame.y};
  }
  return Object.freeze({draw,forget,lastTorchOrigin,clear:()=>{epoch++;last=new WeakMap();cache.clear()},
    diagnostics:()=>({generated,draws,failures,prefetches,prefetchStale,prefetchDeduped,prefetchLimited,
      prefetchPending:pendingKeys.size,prefetchLimit:MAX_PENDING_PREFETCH,cacheSize:cache.size,cacheLimit:cache.limit,rawPixelCapacityBytes:cache.limit*SIZE*SIZE*4})});
}

window.CCGDungeonPlayerFrameArt=createPlayerFrameRuntime();
})();
