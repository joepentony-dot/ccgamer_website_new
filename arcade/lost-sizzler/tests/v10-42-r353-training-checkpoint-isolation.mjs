import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");

function verify(main,prog,assert){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const api=new Function("localStorage",
  'const window={},checkpointStorageKey="checkpoint",inventoryCapacity=()=>5,compactInventory=()=>{};'+
  cut(prog,"  function isTrainingSandbox(","  function bankFloor(")+
  cut(prog,"  function checkpointClone(","  function dossierKey(")+
  "return {makeCheckpoint,saveCheckpointData,loadCheckpoint,clearCheckpoint,window}"
 )(localStorage);
 const campaign=api.makeCheckpoint({floor:7},{inventory:[]},null,100,"solo");
 assert(api.saveCheckpointData(campaign));
 const before=storage.get("checkpoint");
 const practice=api.makeCheckpoint({floor:7,tutorialSandbox:true},{inventory:[]},null,999,"solo");
 assert(!api.saveCheckpointData(practice));assert(storage.get("checkpoint")===before);
 api.window.CCGLostSizzlerOnboardingV120={state:{active:true}};
 assert(!api.clearCheckpoint());assert(storage.get("checkpoint")===before);
 api.window.CCGLostSizzlerOnboardingV120.state.active=false;
 storage.set("checkpoint",JSON.stringify(practice));assert(api.loadCheckpoint()===null);
 storage.set("checkpoint",before);assert(api.loadCheckpoint().run.floor===7);
 const wrapper=cut(main,"function installFloorCheckpointContinuity(){","function hideStaticPanels(");
 const owners=new Function("PGR", 
 'let run={floor:1,tutorialSandbox:true},p1={inventory:[]},p2=null,score=200,playMode="solo",floorEntryCheckpoint={old:true},mode="playing";'+
 'let captureFloorEntryCheckpoint,saveFloorCheckpoint,offerFloorSave,resumeSavedRun,updateSavedRunButton,beginRun=()=>true;'+
 'const UI={savePanel:{}};const window={},$=()=>null;'+
 wrapper+
 'return {capture:()=>captureFloorEntryCheckpoint(),save:()=>saveFloorCheckpoint(),offer:()=>offerFloorSave(),entry:()=>floorEntryCheckpoint,set:r=>run=r};'
 )(api);
 assert(owners.capture()===null);assert(owners.entry()===null);assert(owners.save()===false);assert(owners.offer()===false);assert(storage.get("checkpoint")===before);
 owners.set({floor:1});assert(owners.capture().floor===1);
}
verify(read("game-main.js"),read("progression.js"),assert);
console.log("R353 training checkpoint storage and final owner isolation PASS");
