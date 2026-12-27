import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=name=>readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
function exercise(read,assert){
 const core=read("game-core.js"),local=read("game-local-runtime.js"),legacy=read("v10-25-melee-ammo-balance.js"),ui=read("v10-42-r80-wearable-equipment.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
 const owner=cut(core,"function r492TrainingHudMode(","function sync(")+(core.includes("function r498RecoveryPotionReserved(")?cut(core,"function r498RecoveryPotionReserved(","function trainingRecoveryObjective("):"");
 const window={};new Function("window",read("config.js")+"\n"+read("progression.js"))(window);
 const PGR=window.CCGProgression;
 const buttons=[{dataset:{use:"0"}},{dataset:{drop:"0"}}],document={getElementById:()=>({querySelectorAll:()=>buttons})};
 const body=owner+cut(local,"function usePotion(","\n")+cut(local,"function useInventorySlot(","function dropInventorySlot(")+local.slice(local.indexOf("function dropInventorySlot(")).split("\n")[0]+cut(legacy,"function installSurvival(","function installHud(")+(ui.includes("function renderRecoveryPractice(")?cut(ui,"function renderRecoveryPractice(","function renderLoadout("):"")+
 '\nlet run,world,host;const installed={},messages=[];const S={sfx(){}};const C=window.CCG_CONFIG;function sync(){} function showToast(...a){messages.push(a)} function renderInventoryPanel(){} function hurtPlayer(){} function r423LocalLootCell(){return {x:1,y:1}} function noteTrainingPotion(){} return {set:(r,w,h)=>{run=r;world=w;host=h;messages.length=0},use:p=>usePotion(p),inventory:(p,i)=>useInventorySlot(p,i),drop:(p,i)=>dropInventorySlot(p,i),install:installSurvival,render:p=>typeof renderRecoveryPractice==="function"&&renderRecoveryPractice(p),messages};';
 const api=new Function("PGR","window","document",body)(PGR,window,document);
 function fixture(scenario,qty=1){
  const run={tutorialSandbox:true,trainingChamber:"recovery-basics"},world={r413Training:true},f={id:"recovery-basics",roomId:1,hazardId:"training-recovery-embers",complete:false},host={trainingFixture:f,hazardRooms:[{id:f.hazardId,roomId:1}],items:[],revision:0};
  const p={id:"P1",health:1,maxHealth:8,mana:0,maxMana:20,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
  assert.ok(PGR.inventoryAdd(p,{kind:"potion",name:"Potion",qty}));
  if(scenario==="campaign"){run.tutorialSandbox=false;world.r413Training=false}
  if(scenario==="stale-world")world.r413Training=false;
  if(scenario==="stale-run")run.tutorialSandbox=false;
  if(scenario==="wrong-lesson")run.trainingChamber="bridge-basics";
  if(scenario==="wrong-fixture")f.id="bridge-basics";
  if(scenario==="wrong-hazard")host.hazardRooms[0].id="other";
  if(scenario==="wrong-room")host.hazardRooms[0].roomId=2;
  if(scenario==="P2")p.id="P2";
  if(scenario==="complete")f.complete=true;
  if(scenario==="respawned")f.confirmed=true;
  api.set(run,world,host);return {p,host};
 }
 let cases=0;
 for(const installed of [false,true]){
  if(installed)api.install();
  for(const method of ["use","inventory","drop"])for(const scenario of ["lesson","respawned","campaign","stale-world","stale-run","wrong-lesson","wrong-fixture","wrong-hazard","wrong-room","P2","complete","surplus"]){
   const qty=scenario==="surplus"?2:1,{p,host}=fixture(scenario,qty),protect=scenario==="lesson"||scenario==="respawned";
   api[method](p,0);
   assert.equal(PGR.inventoryKindCount(p,"potion"),protect?1:qty-1,method+" "+scenario+" installed="+installed);
   if(protect){assert.equal(p.health,1);assert.equal(host.items.length,0);assert.match(api.messages.at(-1)[1],/death-cache/)}
   else if(method==="drop")assert.equal(host.items.length,1);
   else assert.equal(p.health,5);
   cases++;
  }
 }
 for(const scenario of ["lesson","campaign","surplus","complete"]){
  const {p}=fixture(scenario,scenario==="surplus"?2:1);
  for(const b of buttons){b.disabled=false;b.title=""}
  api.render(p);assert.equal(buttons.every(b=>b.disabled),scenario==="lesson","inventory controls "+scenario);cases++;
 }
 return cases;
}
console.log("PASS "+exercise(read,assert)+" recovery potion owner and inventory-control cases");
