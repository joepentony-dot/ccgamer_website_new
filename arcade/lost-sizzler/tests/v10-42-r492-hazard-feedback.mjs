// R492 isolated exact-source dedicated-gallery feedback contract.
import fs from "node:fs";
import assert from "node:assert/strict";
const source=fs.readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const harness="const events=[],messages=[],sounds=[],bursts=[];let mode=opts.mode||\"playing\",authoritativeTrapDamageDepth=0,shake=0,damageFlash=0;\nconst p={id:\"p1\",x:4,y:5,health:opts.health??8,armor:3,invuln:100,mana:10,maxHealth:8};\nconst run={stats:{damageTaken:0,deaths:0},daily:!!opts.daily};const world={r491BriefingRoomId:opts.briefing?1:null};\nconst hazard={id:\"h\",type:opts.type||\"crusher\",title:\"TEST\",roomId:1,period:3000,cells:[{x:4,y:5}]};\nconst host={hazardRooms:[hazard],floorElapsed:1500,traps:[]};\nconst W={roomAt:()=>1},SYS={inSanctuary:()=>!!opts.sanctuary,hazardCellState:()=>({active:true,warning:false,cycle:0,group:0})};\nconst localPlayers=()=>[p],r491InBriefing=()=>!!opts.briefing;\nconst PGR={absorbGuardianCharm:()=>!!opts.charm,difficulty:()=>({damageGraceMs:800})};\nconst C={player:{hitStunMs:180,ammoFlashMs:100},stalker:{name:\"Death Stalker\"}},P={orange:\"orange\",green:\"green\",cyan:\"cyan\",red:\"red\",gold:\"gold\"};\nconst S={sfx:n=>sounds.push(n)},window={},performance={now:()=>1000},CustomEvent=function(name,o){this.name=name;this.detail=o.detail},dispatchEvent=e=>events.push(e);\nconst floatText=(x,y,t,c)=>messages.push(t),burst=(...a)=>bursts.push(a),ring=()=>{},sync=()=>{},showToast=()=>{},endRun=()=>{mode=\"ended\"},say=()=>{};\n",tail="\nupdateDedicatedHazards(16);if(opts.repeat)updateDedicatedHazards(16);return {health:p.health,armor:p.armor,mana:p.mana,mode,messages,sounds,damage:run.stats.damageTaken,events:events.map(e=>e.name),bursts:bursts.length};",scenarios=[{"name":"briefing","briefing":true},{"name":"sanctuary","sanctuary":true},{"name":"paused","mode":"paused"},{"name":"charm","charm":true},{"name":"normal","repeat":true},{"name":"lethal daily","health":1,"daily":true},{"name":"siphon","type":"siphonGrate","repeat":true}];
function test(src,opts){const a=src.indexOf("function hurtPlayer("),b=src.indexOf("const runtimeDeathRecovery",a),c=src.indexOf("const r298HazardSamples=new WeakMap();"),d=src.indexOf("function surroundingsTick()",c);assert(a>=0&&b>a&&c>=0&&d>c);return Function("opts",harness+src.slice(a,b)+src.slice(c,d)+tail)(opts)}

for(const opts of scenarios){
 const after=test(source,opts), damaging=["normal","lethal daily"].includes(opts.name);
 assert.equal(after.health, opts.name==="normal"?7:opts.name==="lethal daily"?0:8);
 assert.equal(after.armor,3);
 assert.equal(after.mana,opts.name==="siphon"?7:10);
 assert.equal(after.damage,damaging?1:0);
 assert.equal(after.mode,opts.daily?"ended":opts.mode||"playing");
 assert.equal(after.messages.filter(x=>x==="HAZARD -1").length,damaging?1:0);
 assert.deepEqual(after.events,damaging?["ccg:player-damage","ccg:hazard-damage"]:[]);
 if(opts.charm)assert(after.messages.includes("CHARM BROKEN"));
 if(opts.name==="siphon")assert.deepEqual(after.messages,["AMMO -3"]);
 console.log("PASS",opts.name);
}
