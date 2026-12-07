import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('../js/',import.meta.url));
const sources=['v10-41-lake-item-safety.js','v10-41-progression-recovery.js','v10-41-r43-solo-save-continue.js'].map(f=>[f,fs.readFileSync(path.join(base,f),'utf8')]);
const lake=(x,y)=>({x,y,roomId:3,type:'sanctuaryLake',structural:true});
function boot({retain=false,mode='',terminal=false}={}){
 let now=0,fail=true,makeCount=0,writeCount=0,broadcasts=0,syncs=0;
 const items=[{id:'sig',kind:'exitSigil',originX:null,originY:null,spawnX:5,spawnY:5},{id:'potion',kind:'potion'}];
 const cache={id:'old-cache',x:8,y:8,active:true,inventory:items,progressionItems:[{...items[0]}]};
 const crate={type:'crate',x:4,y:4};
 // A world-only stale lake tile near the intended recovery site; unrelated far tile and crate must survive.
 const host={items:[],deathCaches:[cache],progressionRecoveryMarkers:[],sanctuaryScenes:[{roomId:3,lake:[lake(12,12)]}],blockingDecor:[crate,lake(12,12)],doors:[],revision:0};
 const world={map:Array.from({length:16},()=>Array(16).fill(0)),start:{x:2,y:3},decor:[lake(4,5),crate,lake(12,12)]};
 const run={seed:'test',floor:1,stats:{deaths:0}}; const player={x:2,y:3,level:1,inventory:[]};
 const storage=new Map(), timers=new Map(), queued=[], toasts=[];let seq=0;
 const document={body:{dataset:{runActive:'true',specialMode:mode}},querySelector:()=>null,getElementById:()=>null,addEventListener(){},createElement:()=>({setAttribute(){}}),head:{appendChild(){}}};
 const PGR={loadCheckpoint:()=>null,clearCheckpoint:()=>true,saveCheckpointData:()=>true,makeCheckpoint:(r,p,p2,score,playMode)=>{makeCount++;return {run:structuredClone(r),player:structuredClone(p),floor:r.floor,score,playMode}}};
 const win={CCG_CONFIG:{maxFloors:15},CCGProgression:PGR,addEventListener(){},hurtPlayer(){run.stats.deaths++;if(terminal)run.xpGameOver=true;host.deathCaches=retain?[{...cache}]:[{id:'new-cache',active:true,inventory:[]}];player.x=world.start.x;player.y=world.start.y;return 'death-result'}};
 const sandbox=vm.createContext({window:win,document,host,world,run,p1:player,p2:null,mode:'playing',playMode:'solo',score:7,PGR,localStorage:{getItem:k=>storage.get(k)||null,setItem(k,v){if(k==='ccg-lost-sizzler-solo-save-v2'){writeCount++;if(fail)throw Error('test storage error')}storage.set(k,v)},removeItem:k=>storage.delete(k)},performance:{now:()=>now},MutationObserver:class{observe(){}disconnect(){}},setInterval(cb,ms){timers.set(++seq,{cb,ms});return seq},clearInterval:id=>timers.delete(id),setTimeout:cb=>queued.push(cb),queueMicrotask:cb=>queued.push(cb),requestAnimationFrame:cb=>queued.push(cb),addEventListener(){},broadcastWorld(){broadcasts++},sync(){syncs++},showToast:(...args)=>toasts.push(args),console:{warn(){}}});
 for(const [name,source] of sources)vm.runInContext(source,sandbox,{filename:name,timeout:2000});
 const tick=ms=>{for(const t of [...timers.values()])if(t.ms===ms)t.cb()};
 return {host,world,run,player,document,win,cache,toasts,storage,tick,now:v=>now=v,allowWrites:()=>fail=false,counts:()=>({makeCount,writeCount,broadcasts,syncs}),save:win.CCGLostSizzlerV141R43SoloSave,lake:win.CCGLostSizzlerV141LakeItemSafety,progress:win.CCGLostSizzlerV141ProgressionRecovery};
}
const tests=[
 ['death recovery and lake repair cooperate without duplicate item or marker',()=>{const b=boot();b.tick(100);assert.equal(b.win.hurtPlayer(),'death-result');const sig=b.host.items.filter(x=>x.id==='sig');assert.equal(sig.length,1);assert.deepEqual([sig[0].x,sig[0].y],[5,5]);assert.equal(b.host.progressionRecoveryMarkers.length,1);assert.equal(b.lake.repair(),1);assert(!b.world.decor.some(x=>x.type==='sanctuaryLake'&&x.x===4&&x.y===5));assert(b.world.decor.some(x=>x.type==='crate'));assert(b.world.decor.some(x=>x.type==='sanctuaryLake'&&x.x===12));assert.equal(b.lake.repair(),0);assert.equal(b.host.revision,2)}],
 ['successful retry preserves entrance snapshot across death recovery and lake cleanup',()=>{const b=boot();b.tick(100);assert.equal(b.save.readEnvelope(),null);b.win.hurtPlayer();b.lake.repair();b.player.x=10;b.player.inventory.push({kind:'key'});b.allowWrites();b.now(1000);b.tick(100);const saved=b.save.readEnvelope();assert(saved);assert.equal(saved.checkpoint.player.x,2);assert.equal(saved.checkpoint.player.inventory.length,0);assert.equal(saved.checkpoint.run.stats.deaths,0);assert.equal(b.run.stats.deaths,1);assert.equal(b.counts().makeCount,1);assert.equal(b.counts().writeCount,2);b.tick(100);assert.equal(b.counts().writeCount,2)}],
 ['retained cache does not trigger lake cleanup or restoration',()=>{const b=boot({retain:true});assert.equal(b.win.hurtPlayer(),'death-result');assert.equal(b.host.items.length,0);assert.equal(b.host.progressionRecoveryMarkers.length,0);assert.equal(b.lake.repair(),0);assert.equal(b.host.deathCaches[0].id,'old-cache');assert.equal(b.host.revision,0)}],
 ['terminal death does not restore or clear lake tiles',()=>{const b=boot({terminal:true});b.win.hurtPlayer();assert.equal(b.host.items.length,0);assert.equal(b.lake.repair(),0);assert.equal(b.host.revision,0)}],
 ['Horde lake and autosave exclusions remain intact together',()=>{const b=boot({mode:'horde-survivor'});b.host.items.push({kind:'key',x:5,y:5,active:true});b.allowWrites();b.tick(100);b.tick(300);assert.equal(b.lake.state.repairs,0);assert.equal(b.counts().writeCount,0);assert.equal(b.save.readEnvelope(),null)}],
 ['new floor save remains independent after recovery and initial storage failure',()=>{const b=boot();b.tick(100);b.win.hurtPlayer();b.lake.repair();b.run.floor=2;b.player.x=7;b.allowWrites();b.now(100);b.tick(100);assert.equal(b.save.readEnvelope()?.checkpoint.floor,2);assert.equal(b.save.readEnvelope()?.checkpoint.player.x,7);assert.equal(b.counts().makeCount,2)}]
];let passed=0;for(const [name,test] of tests){try{test();console.log('PASS',name);passed++}catch(e){console.log('FAIL',name,e.message)}}console.log(`${passed}/${tests.length} passed`);process.exitCode=passed===tests.length?0:1;

// R211 completion-sharing URL and asynchronous credits lifecycle regressions.
const finale=fs.readFileSync(path.join(base,'v10-4-final-ui.js'),'utf8');
const shareStart=finale.indexOf('  function completionShareUrl(){');
const shareEnd=finale.indexOf('  async function shareCompletion(){',shareStart);
assert.ok(shareStart>=0&&shareEnd>shareStart);
const share=vm.runInNewContext(finale.slice(shareStart,shareEnd)+'\ncompletionShareUrl',{URL,location:{href:'https://www.cheekycommodoregamer.co.uk/arcade/c64-dungeon-carnage/?playtest=PRIVATE#secret'}});
const canonical='https://www.cheekycommodoregamer.co.uk/arcade/c64-dungeon-carnage/';
assert.equal(share(),canonical);
for(const [href,expected] of [
 [canonical+'?playtest=private#secret',canonical],
 ['https://cheekycommodoregamer.co.uk/arcade/lost-sizzler/index.html?x=y#z','https://cheekycommodoregamer.co.uk/arcade/lost-sizzler/index.html'],
 ['http://127.0.0.1:4444/?token=private',canonical],
 ['file:///C:/Users/private/game/index.html',canonical],
 ['https://evil.example/arcade/c64-dungeon-carnage/',canonical],
 ['https://www.cheekycommodoregamer.co.uk/private/',canonical],
 ['https://private@www.cheekycommodoregamer.co.uk/arcade/c64-dungeon-carnage/',canonical],
 ['https://www.cheekycommodoregamer.co.uk:444/arcade/c64-dungeon-carnage/',canonical],
 ['not a URL',canonical],
]){
 const fn=vm.runInNewContext(finale.slice(shareStart,shareEnd)+'\ncompletionShareUrl',{URL,location:{href}});
 assert.equal(fn(),expected,href);
}
assert.match(finale,/const result=finalRunHighlights\(\),url=completionShareUrl\(\);/);
const wrapperStart=finale.indexOf('  if(typeof endRun===\"function\"){');
const wrapperEnd=finale.indexOf('  const style=document.createElement(\"style\");',wrapperStart);
assert.ok(wrapperStart>=0&&wrapperEnd>wrapperStart);
for(const change of ['none','menu','new run','replacement panel','hidden panel']){
 let renders=0,done; const current={id:'ended'};
 let hidden=false;const box=vm.createContext({run:current,mode:'playing',UI:{endText:{},end:{classList:{contains:()=>hidden}}},renderRetroCredits:()=>renders++,loadGameSlugs:()=>new Promise(resolve=>{done=resolve})});
 box.endRun=()=>{box.mode='ended';return 'result'};
 vm.runInContext(finale.slice(wrapperStart,wrapperEnd),box);
 assert.equal(box.endRun(),'result'); assert.equal(renders,1);
 if(change==='menu'){box.mode='menu';box.run=null}
 if(change==='new run'){box.mode='playing';box.run={id:'next'}}
 if(change==='replacement panel')box.UI.endText={};
 if(change==='hidden panel')hidden=true;
 done();await Promise.resolve();
 assert.equal(renders,change==='none'?2:1,change);
}
console.log('PASS R211 completion sharing and late catalogue credits guards');
