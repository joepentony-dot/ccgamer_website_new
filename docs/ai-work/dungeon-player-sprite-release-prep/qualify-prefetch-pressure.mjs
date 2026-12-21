import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {createPlayerFrameRuntime} from './player-frame-runtime.mjs';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const ctx=createCanvas(240,180).getContext('2d');
const queue=[];
let idleClock=1000;
const art=createPlayerFrameRuntime({createCanvas:()=>createCanvas(64,64),schedule:fn=>queue.push(fn),clock:()=>idleClock,limit:160});
const actor=(i=0)=>({id:'actor-'+i,rx:1,ry:1,x:1,y:1,dir:[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}][i%4],wearables:{},armor:i%13,torchMs:500,meleeWeapon:{id:['archive-sword','sid-sabre','gold-medal-greatsword','zzap-power-blade'][Math.floor(i/4)%4]}});
const opt=(frame=0,over={})=>({cx:80,cy:80,tile:42,pose:{state:'move',frame},visual:{gun:false},now:1000,still:false,...over});
const go=(p,o=opt())=>{const previous=JSON.stringify(p);const result=art.draw(ctx,p,o);assert.ok(result);assert.equal(JSON.stringify(p),previous);return result};
const drain=()=>{while(queue.length)queue.shift()({timeRemaining:()=>12})};
// Same next art requested by different actors: only one physical idle task.
for(let i=0;i<20;i++)go(actor());
assert.equal(queue.length,1,'same next-frame requests must be globally deduplicated');
drain();assert.equal(art.diagnostics().prefetches,1);
art.clear();const group=Array.from({length:40},(_,i)=>actor(i));
for(const p of group)go(p);
assert.ok(queue.length<=4,'global speculative queue must be bounded');assert.ok(art.diagnostics().prefetchPending<=4);
assert.ok(art.diagnostics().cacheSize<=160);drain();assert.equal(art.diagnostics().prefetchPending,0);
// Old state must not generate cold visuals after armour/torch/weapon change.
art.clear();const p=actor(4);go(p);assert.equal(queue.length,1);
p.wearables.body={kind:'wearable',name:'LEGENDARY BREASTPLATE'};p.torchMs=0;p.meleeWeapon={id:'zzap-power-blade'};
go(p);const beforeStale=art.diagnostics().generated;drain();assert.equal(art.diagnostics().generated,beforeStale,'obsolete queued art must not rasterize');
assert.ok(art.diagnostics().prefetchStale>=1);assert.equal(art.lastTorchOrigin(p,1000,42),null);
go(p);assert.equal(queue.length,1);drain();const warmed=art.diagnostics().generated;go(p,opt(1));assert.equal(art.diagnostics().generated,warmed,'current equipment next phase must warm');
// Legacy fallback, invalid draw and cache reset all invalidate light origin/queued work.
art.clear();drain();p.torchMs=500;go(p);assert.ok(art.lastTorchOrigin(p,1000,42));art.forget(p);assert.equal(art.lastTorchOrigin(p,1000,42),null);
const beforeForget=art.diagnostics().generated;drain();assert.equal(art.diagnostics().generated,beforeForget);
go(p);assert.ok(art.lastTorchOrigin(p,1000,42));assert.equal(art.draw(ctx,p,opt(0,{tile:0})),null);assert.equal(art.lastTorchOrigin(p,1000,42),null);
drain();go(p);assert.ok(art.lastTorchOrigin(p,1000,42));art.clear();const beforeClear=art.diagnostics().generated;assert.equal(art.lastTorchOrigin(p,1000,42),null);
assert.equal(art.diagnostics().cacheSize,0);drain();assert.equal(art.diagnostics().generated,beforeClear);assert.equal(art.diagnostics().cacheSize,0);
// Low budget does not rasterize and does not strand queue capacity.
go(p);const beforeBudget=art.diagnostics().generated;queue.shift()({timeRemaining:()=>2});assert.equal(art.diagnostics().generated,beforeBudget);assert.equal(art.diagnostics().prefetchPending,0);go(p);drain();
// A vanished/off-screen actor must not consume resources when a delayed idle
// callback runs. Continuous visibility refresh keeps current speculation valid.
art.clear();go(p);const offscreen=art.diagnostics().generated;idleClock+=500;drain();assert.equal(art.diagnostics().generated,offscreen);
go(p);idleClock+=100;go(p);idleClock+=100;drain();assert.equal(art.diagnostics().generated,offscreen+1);
const doubleQueue=[];const double=createPlayerFrameRuntime({createCanvas:()=>createCanvas(64,64),schedule:fn=>doubleQueue.push(fn),clock:()=>idleClock});
assert(double.draw(ctx,p,opt()));const cb=doubleQueue.shift();cb({timeRemaining:()=>10});cb({timeRemaining:()=>10});assert.equal(double.diagnostics().prefetchPending,0);assert.equal(double.diagnostics().prefetches,1);
const throwing=createPlayerFrameRuntime({createCanvas:()=>createCanvas(64,64),schedule:()=>{throw Error('idle scheduling unavailable')},clock:()=>idleClock});
assert(throwing.draw(ctx,p,opt()));assert.equal(throwing.diagnostics().prefetchPending,0);assert.equal(throwing.diagnostics().failures,0);
// Simulate rapid cache-key churn with real raster+Canvas2D draws at native and compact tile scales.
const bench=createPlayerFrameRuntime({createCanvas:()=>createCanvas(64,64),schedule:null,limit:160});
const times=[],warm=[];const directions=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}];
const gunNames=['pulse','spread','fire','shock','pierce','repeater'];
const coldRows=[];
for(let i=0;i<240;i++){
 const a=actor(i);a.dir=directions[i%4];a.torchMs=i%3===0?0:500;a.armor=i%13;
 const o=opt(i%5,{tile:i%2?42:28,pose:{state:'fire',frame:i%5},visual:{gun:true,pattern:gunNames[i%6],tier:1+i%6,refinement:i%4},now:1000+i*140});
 const t=performance.now();assert.ok(bench.draw(ctx,a,o));times.push(performance.now()-t);coldRows.push([a,o]);
 assert.ok(bench.diagnostics().cacheSize<=160);
}
const last=coldRows.slice(-32),startWarm=bench.diagnostics().generated;
for(let i=0;i<1024;i++){const [a,o]=last[i%last.length],t=performance.now();assert.ok(bench.draw(ctx,a,o));warm.push(performance.now()-t)}
assert.equal(bench.diagnostics().generated,startWarm,'warm draw loop never rerasterizes');
assert.equal(bench.diagnostics().failures,0);assert.equal(art.diagnostics().failures,0);
function ms(v){const sorted=[...v].sort((a,b)=>a-b);return {median:+sorted[Math.floor(sorted.length*.5)].toFixed(3),p95:+sorted[Math.floor(sorted.length*.95)].toFixed(3),max:+sorted.at(-1).toFixed(3)}}
console.log(JSON.stringify({nativeCanvas:'pass',queueGlobalBound:4,duplicateActorRequests:20,pressureActors:40,staleEquipForgetClearInvalidAndInvisibleDraw:'pass',schedulerThrowAndRepeat:'pass',coldDraws:times.length,warmDraws:warm.length,coldDrawMs:ms(times),warmDrawMs:ms(warm),runtime:art.diagnostics(),benchmark:bench.diagnostics(),fullBrowser:false},null,2));
