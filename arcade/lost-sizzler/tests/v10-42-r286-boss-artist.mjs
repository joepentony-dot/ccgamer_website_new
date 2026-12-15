import fs from "node:fs";
const s=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8"),a=s.indexOf("function r286BossArtistCell("),b=s.indexOf("function drawGrotesqueBossSprite(",a);
if(a<0||b<=a)throw Error("Missing artist boss renderer");
const n=new Function("let n=0,depth=0,ops=[],fail=false;const check=(v,m)=>{if(!v)throw Error(m+\" \"+n);n++};const art={complete:true,naturalWidth:512,naturalHeight:512};const lostSizzlerPixelAssets={npcArtistR286:art};const ctx={save(){depth++},restore(){depth--},scale(...v){ops.push([\"scale\",...v])},drawImage(...v){if(fail)throw Error(\"decode\");ops.push([\"draw\",...v])}};"+s.slice(a,b)+"for(const [floor,row] of [[1,332],[5,332],[10,380],[14,380],[15,428]])for(const state of [\"idle\",\"hurt\",\"attack\"])for(const still of [true,false])for(let now=0;now<1200;now+=45)for(const face of [-1,1]){const pose={state},c=r286BossArtistCell(floor,pose,now,still),e=Object.freeze({facing:{x:face},flash:1});const frame=still?(state===\"attack\"?2:0):Math.floor(now/(state===\"attack\"?95:180))%4;check(c.x===(state===\"attack\"?144:16)+frame*32&&c.y===row&&c.w===32&&c.h===36,\"original named atlas cell\");ops=[];check(r286DrawBossArtist(e,floor,pose,now,still),\"draw\");check(ops[0][1]===face&&ops[1].slice(2,6).join(\",\")===[c.x,c.y,32,36].join(\",\"),\"mirror and source\");check(ops[1].slice(6).join(\",\")===\"-44,-72,88,99\"&&depth===0,\"aspect and balanced canvas\");}fail=true;check(!r286DrawBossArtist({},15,{state:\"idle\"},0,false)&&depth===0,\"decode fallback\");fail=false;art.complete=false;check(!r286DrawBossArtist({},15,{state:\"idle\"},0,false),\"missing decode\");return n;")();
console.log("R286 original boss art PASS",n);


{
 const start=s.indexOf("function r286BossNameRect("),end=s.indexOf("function drawEnemy(",start);
 if(start<0||end<=start)throw Error("Missing boss name geometry");
 const view={x:0,y:0,w:240,h:360},ops=[];let depth=0,checks=0;
 const check=(v,m)=>{if(!v)throw Error(m+" "+checks);checks++};
 const ctx={save(){depth++},restore(){depth--},measureText(t){return {width:t.length*8}},fillRect(...v){ops.push(["rect",...v])},strokeRect(...v){ops.push(["stroke",...v])},fillText(...v){ops.push(["text",...v])}};
 const api=new Function("ctx","view","C","run",s.slice(start,end)+"\nreturn {r286BossNameRect,r286DrawBossName}")(ctx,view,{tile:42},{floor:15});
 for(const bounds of [{x:0,y:0,w:240,h:360},{x:20,y:30,w:800,h:500},{x:0,y:0,w:128,h:180}]){
  for(const scale of [1,1.08,1.18])for(let x=bounds.x;x<=bounds.x+bounds.w;x+=17)for(let y=bounds.y;y<=bounds.y+bounds.h;y+=19){
   const r=api.r286BossNameRect(x,y,280,bounds,scale);if(!r)continue;
   check(r.x>=bounds.x+3&&r.y>=bounds.y+3&&r.x+r.w<=bounds.x+bounds.w-3&&r.y+r.h<=bounds.y+bounds.h-3,"camera containment");
   check(r.y>=Math.round(y+48*scale)||r.y+r.h<=Math.round(y-101*scale)||r.x>=Math.round(x+62*scale)||r.x+r.w<=Math.round(x-62*scale),"no sprite overlap");
  }
 }
 for(const [state,status] of [[{hitStunMs:10},"STUNNED"],[{aiState:"chase"},"!"],[{aiState:"search"},"?"]]){
  const e=Object.freeze({r114BossFloor:15,...state}),before=JSON.stringify(e);ops.length=0;
  check(api.r286DrawBossName(e,{x:99,y:140},"BOSS","red"),"draw");
  const t=ops.find(x=>x[0]==="text");check(t[1].includes(status)&&t[4]<=228,"readable status");check(depth===0&&JSON.stringify(e)===before,"balanced immutable");
 }
 check(s.includes("if(e.r114GrotesqueBoss){r286DrawBossName(e,s,name,P.red);return}"),"single name route");
 console.log("R286 bounded boss name placard PASS",checks);
}


{
 const start=s.indexOf("let r286MobileLabels=null;"),end=s.indexOf("function label(",start);
 if(start<0||end<=start)throw Error("Missing mobile label layout");
 const C={tile:42},ctx={},api=new Function("C","ctx",s.slice(start,end)+"\nreturn {r286MobileLabelPriority,r286MobileLabelRect}")(C,ctx);
 let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};
 const bounds={x:0,y:0,w:240,h:360};
 check(api.r286MobileLabelPriority("FLOOR EXIT — OBJECTIVE REQUIRED")===0,"exit priority");check(api.r286MobileLabelPriority("SPIKE TRAP")===1,"trap priority");check(api.r286MobileLabelPriority("Crypt Skeleton")===2,"enemy priority");
 for(let x=-80;x<320;x+=11)for(let y=-80;y<440;y+=13){
  const occupied=[{x:40,y:100,w:120,h:30},{x:60,y:200,w:140,h:40}];
  const rect=api.r286MobileLabelRect({cx:x,y,w:280},bounds,occupied);
  if(!rect)continue;
  check(rect.x>=3&&rect.y>=3&&rect.x+rect.w<=237&&rect.y+rect.h<=357,"bounded");
  check(!occupied.some(o=>rect.x<o.x+o.w+2&&rect.x+rect.w+2>o.x&&rect.y<o.y+o.h+2&&rect.y+rect.h+2>o.y),"no collision");
 }
 const occupied=[];for(let i=0;i<12;i++){const rect=api.r286MobileLabelRect({cx:120,y:180,w:210},bounds,occupied);if(rect)occupied.push(rect)}
 check(occupied.length>1&&occupied.length<=7,"bounded crowded placement");
 check(api.r286MobileLabelRect({cx:-1000,y:180,w:200},bounds,[])===null,"offscreen rejected");
 console.log("R286 mobile placard geometry PASS",n);
}
