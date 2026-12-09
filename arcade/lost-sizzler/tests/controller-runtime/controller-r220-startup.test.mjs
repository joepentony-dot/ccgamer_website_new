import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
import {finalOwnerCheck,stampEntry,transformVersion,transformBootstrap,oldCache,newCache,newBuild} from './integrate-r220-release.mjs';
const host={frame(){},isSuspended(){return false}};
const poller={processSnapshot(){},state:{raf:1,r220SharedHost:true}};
const check=(h,p)=>vm.runInNewContext(finalOwnerCheck,{window:{CCGDungeonControllerHost:h,CCGLostSizzlerV141R49GamepadInput:p}});
test('R220 readiness rejects absent host or poller, stale R219 marker and stopped RAF',()=>{
 for(const [h,p] of [[null,poller],[host,null],[host,{...poller,state:{raf:1}}],[host,{...poller,state:{r220SharedHost:true,raf:0}}]])assert.throws(()=>check(h,p),/R220 controller input owner did not initialise/);
});
test('R220 readiness accepts the real-shaped host and poller even if loading in background',()=>{
 assert.doesNotThrow(()=>check(host,poller));assert.doesNotThrow(()=>check({...host,isSuspended(){return true}},poller));
});
const version='{"game":"C64 Dungeon Carnage"}';
test('exact-source transformations fail closed on unrelated or stale inputs',()=>{
 assert.throws(()=>transformVersion(version),/Source drift/);assert.throws(()=>transformBootstrap('const BUILD="V10.42 r219";'),/Source drift/);
});
const entry=`<meta name="ccg-lost-sizzler-build" content="V10.42 r219"><meta name="ccg-lost-sizzler-cache" content="${oldCache}"><summary>Latest Build Changes · V10.42 R219</summary><p>ACTIVE BUILD: V10.42 R219</p><li>R219 expands inventory to five starting and eight maximum slots, reduces ordinary potion availability, and equips chest gear into empty matching equipment positions.</li><script type="application/ccg-protected-runtime" data-ccg-protected-runtime src="js/v10-42-controller-runtime-bundle.js?v=${oldCache}"></script>`;
test('entry stamp preserves R219 history, protects runtime and replaces only build/cache identity',()=>{
 const s=stampEntry(entry);assert(s.includes(newBuild));assert(s.includes(newCache));assert(!s.includes(oldCache));assert(s.includes('R219 expands inventory'));assert(s.includes('R220 adds configurable controller controls'));assert(s.includes('type="application/ccg-protected-runtime"'));assert.throws(()=>stampEntry(s),/Anchor drift/);
});
