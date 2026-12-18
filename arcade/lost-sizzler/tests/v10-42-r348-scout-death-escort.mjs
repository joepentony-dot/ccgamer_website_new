import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");

function verify(source,assert){
  const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i,"source anchors");return source.slice(i,j)};
  const escort=cut("function r348LeaveScoutAtDeathCache(","function triggerArena("),tick=cut("function updateRescue(){","function updateStalker(");
  const api=new Function(escort+tick+
    "\nlet host={rescue:null},run={},mode='playing',world={},p={id:'P1',x:0,y:0},explored=new Map(),completions=0;"+
    "\nconst md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),localPlayers=()=>[p],performance={now:()=>20000},window={},setTimeout=()=>{},showToast=()=>{};"+
    "\nconst SYS={inSanctuary:(w,x,y)=>x===0&&y===0,pathStep:(w,h,r,p)=>({x:r.x+Math.sign(p.x-r.x),y:r.y+Math.sign(p.y-r.y)}),updateObjective:()=>completions++};"+
    "\nconst PGR={roomCompletion:()=>0};"+
    "\nreturn {drop:r348LeaveScoutAtDeathCache,set:r=>host.rescue=r,get:()=>host.rescue,player:p,tick:updateRescue,join:()=>triggerRescue(p),completions:()=>completions}")();
  for(const active of [true,false]){
    const r={x:4,y:3,rx:4,ry:3,found:true,following:true,rescued:false,_ccgLaggingVoiceAt:10,_ccgSanctuaryVoice:true};
    api.set(r);api.player.x=0;api.player.y=0;
    const before=api.completions();
    assert(api.drop({rescue:r},{x:7,y:0,active}),"escort detaches even without loot");
    assert(r.x===7&&r.y===0&&r.rx===7&&r.ry===0,"scout at final cache coordinates");
    assert(!r.following&&!r.rescued&&r.found&&r.r348WaitingAtDeath,"waiting state");
    assert(!("_ccgLaggingVoiceAt" in r)&&!("_ccgSanctuaryVoice" in r),"reset dialogue flags");
    api.set(JSON.parse(JSON.stringify(r)));
    for(let n=0;n<20;n++)api.tick();
    assert(api.get().x===7&&!api.get().rescued&&api.completions()===before,"respawn in sanctuary does not rescue");
    api.join();assert(!api.get().following,"cannot rejoin remotely");
    api.player.x=6;api.join();assert(api.get().following&&!api.get().r348WaitingAtDeath,"rejoin locally");
    assert(!api.get().rescued,"rejoin alone does not complete");
    api.player.x=0;
    // The real escort stops one tile away from its target, so have the
    // player walk one tile beyond the sanctuary before the final step.
    for(let n=0;n<10;n++)api.tick();
    assert(!api.get().rescued,"player in sanctuary alone is insufficient");
    api.player.x=-1;api.tick();
    assert(api.get().rescued&&!api.get().following&&api.completions()===before+1,"scout physically reaches sanctuary");
    api.tick();assert(api.completions()===before+1,"completion exactly once");
    assert(!api.drop({rescue:api.get()},{x:3,y:3}),"completed scout unaffected");
  }
  const waiting={x:9,y:9,following:false,rescued:false,found:false};
  assert(!api.drop({rescue:waiting},{x:3,y:3})&&waiting.x===9,"unfound scout unaffected");
  const escorting={x:9,y:9,following:true,rescued:false};
  assert(!api.drop({rescue:escorting},{x:NaN,y:3})&&escorting.following,"invalid cache ignored");
  const death=cut("const deathX=p.x","const canonicalPlayerDamage=hurtPlayer;");
  assert(death.indexOf("r348LeaveScoutAtDeathCache(host,cache)")>death.indexOf("host.deathCaches.push(cache)"),"use final cache");
  assert(death.indexOf("r348LeaveScoutAtDeathCache(host,cache)")<death.indexOf("p.x=world.start.x"),"detach before respawn");
}
verify(source,assert);
console.log("R348 scout waits at death cache, rejoin and physical sanctuary completion PASS");
