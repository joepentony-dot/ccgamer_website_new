import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../js/'+name,import.meta.url),'utf8');

const extract=(source,start,end)=>{
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  if(a<0||b<=a)throw Error("Missing canonical source function: "+start);
  return source.slice(a,b);
};
function setup(core,progression,raw){
  const storage={raw,writes:0,fail:false,getItem(key){if(key!=="ccg-quest-collection")throw Error("Unexpected storage key");return this.raw},setItem(key,value){if(key!=="ccg-quest-collection")throw Error("Unexpected storage key");this.writes++;if(this.fail)throw Error("Simulated write failure");this.raw=value}};
  const run={floor:1,deepest:1,floorXP:30,bankedXP:0,floorGames:["Portal regression"],bankedGames:[],stats:{floors:0}};
  const source=extract(progression,"  function isTrainingSandbox(","  function cloneItem(")+extract(progression,"  function readTitleCollection(","  function dailyResultKey(");
  const PGR=new Function("window","localStorage",source+"\nreturn {bankFloor,persistentCollection};")({},storage);
  const bank=new Function("run","PGR",extract(core,"function bankClearedFloorProgress(","function floorComplete(")+"\nreturn bankClearedFloorProgress();");
  return {run,storage,bank:()=>bank(run,PGR)};
}
function verify(core,progression,assert){
  const a=setup(core,progression,'{"legacy":true}');
  a.bank();
  assert.equal(a.run.collectionSavePending,true,"Unreadable device collection stays pending");
  assert.equal(a.storage.raw,'{"legacy":true}');
  assert.equal(a.storage.writes,0);
  assert.equal(a.run.stats.floors,1);
  assert.equal(a.run.bankedXP,30);
  assert.deepEqual(a.run.bankedGames,["Portal regression"]);
  a.bank();
  assert.equal(a.storage.raw,'{"legacy":true}');
  assert.equal(a.run.stats.floors,1);
  assert.equal(a.storage.writes,0);
  a.storage.raw='["Existing title"]';
  assert.deepEqual(a.bank(),["Existing title","Portal regression"],"Re-entering the same cleared portal with no new progress must retry the pending collection");
  assert.equal(a.run.collectionSavePending,undefined);
  assert.equal(a.run.stats.floors,1);
  assert.equal(a.run.bankedXP,30);
  assert.equal(a.storage.writes,1);
  a.bank();
  assert.equal(a.storage.writes,1,"A successful retry must not write again on repeated EXIT");
  assert.deepEqual(a.run.bankedGames,["Portal regression"]);
  const b=setup(core,progression,'["Existing title"]');
  b.storage.fail=true;
  b.bank();
  assert.equal(b.run.collectionSavePending,true);
  assert.equal(b.storage.raw,'["Existing title"]');
  b.storage.fail=false;
  assert.deepEqual(b.bank(),["Existing title","Portal regression"]);
  assert.equal(b.run.collectionSavePending,undefined);
  assert.equal(b.storage.writes,2);
  assert.equal(b.run.stats.floors,1);
  assert.equal(b.run.bankedXP,30);
  const c=setup(core,progression,'[]');
  c.storage.fail=true;
  c.bank();
  c.run.floorXP=12;
  c.run.floorGames.push("Second title");
  c.storage.fail=false;
  assert.deepEqual(c.bank(),["Portal regression","Second title"]);
  assert.equal(c.run.bankedXP,42);
  assert.equal(c.run.stats.floors,1);
  assert.equal(c.run.collectionSavePending,undefined);
  c.run.floor=2;
  c.run.floorXP=7;
  c.run.floorGames.push("Floor two");
  assert.deepEqual(c.bank(),["Portal regression","Second title","Floor two"]);
  assert.equal(c.run.stats.floors,2);
  assert.equal(c.run.bankedXP,49);
  assert.equal(c.run.deepest,2);
}

verify(read('game-core.js'),read('progression.js'),assert);
console.log('R517 portal pending collection recovery passed');
