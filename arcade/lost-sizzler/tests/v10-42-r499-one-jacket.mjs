import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=name=>fs.readFileSync(new URL("../js/"+name+".js",import.meta.url),"utf8");
const core=read("game-core"),play=read("game-play");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j)};
for(const variant of ["inventory","early","campaign","stale","wrong-player"]){
 const fixture={id:"equipment-basics",gearStage:0,complete:false};
 const run={tutorialSandbox:variant!=="campaign",trainingChamber:fixture.id};
 const player={id:variant==="wrong-player"?"P2":"P1",inventory:[],inventoryCapacityVersion:2,inventorySlots:5,armor:0};
 let closes=0,opens=0;
 const element=()=>({style:{},dataset:{},setAttribute(){},append(){},focus(){},remove(){}});
 const ctx=vm.createContext({window:{},console,performance,document:{querySelector:()=>null,getElementById:()=>null,createElement:element,body:element(),head:{appendChild(){}}},
  run,host:{trainingFixture:fixture},world:{r413Training:variant!=="stale"},p1:player,mode:"playing",
  r418Dialogue:null,r418DialogueReopen:null,input:{clear(){}},UI:{},fireBuffer1:0,fireBuffer2:0,
  r492QuestAfterCommit:(_,fn)=>fn(),focusGameplayKeyboard(){},sync(){},
  toggleInventory(){opens++;ctx.mode="inventory"},
  returnToGameFromPanel(){closes++;ctx.mode="playing"}
 });
 for(const name of ["config","progression","v10-42-r80-wearable-equipment"])vm.runInContext(read(name),ctx);
 vm.runInContext('const PGR=window.CCGProgression;'+cut(core,'function seedTrainingEquipment(','function prepareTrainingMerchant(')+
  cut(core,'function r493EquipmentPracticeStatus(','function noteTrainingPotion(')+cut(core,'function r492TrainingHudMode(','function sync(')+
  cut(play,'function r418CloseDialogue(','// R459:')+cut(play,'function r491InstructorDialogue(','function r418DialogueKey('),ctx);
 const api=ctx.window.CCGLostSizzlerV142R80WearableEquipment;
 if(variant==="campaign")player.inventory.push(api.makeTrainingKit()[0]);
 else assert(ctx.seedTrainingEquipment(player,run,ctx.host));
 assert.equal(player.inventory.length,1);
 if(variant==="campaign")assert.equal(ctx.r491InstructorDialogue({}),false);
 else if(variant!=="early"){
  assert(ctx.r491InstructorDialogue({title:"Equipment",copy:"Choose the jacket"}));
  const open=ctx.r418Dialogue.buttons[0];
  assert.equal(open.textContent,["campaign","stale"].includes(variant)?"Begin practice":"Open Items");
  open.onclick();open.onclick();assert.equal(opens,["campaign","stale"].includes(variant)?0:1);
 }
 assert.equal(api.equipWearable(player,99),false);
 assert.equal(fixture.complete,false);
 const limit=ctx.window.CCGProgression.armourCap(player);
 assert.equal(api.equipWearable(player,0),true);
 assert.equal(ctx.window.CCGProgression.armourCap(player),limit+2);
 assert.equal(player.armor,0,"increasing the limit must not grant a repair");
 assert.equal(player.wearables.body.trainingGearId,"rare-body");
 assert.equal(player.inventory.length,0);
 assert.equal(fixture.complete,["inventory","early"].includes(variant));
 assert.equal(closes,variant==="inventory"?1:0);
 assert.equal(api.equipWearable(player,0),false);
 assert.equal(closes,variant==="inventory"?1:0);
 console.log("R499 real jacket transaction PASS",variant);
}
