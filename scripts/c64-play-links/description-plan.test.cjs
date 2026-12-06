const {test} = require('node:test');
const assert = require('node:assert/strict');
const {plan} = require('./description-plan.cjs');
const route = {slug:'1942',videoId:'oi-AwIG7MYg',status:'play',shortUrl:'https://www.cheekycommodoregamer.co.uk/play/1942/',fallback:'/games/1942/',target:'/emulator/c64/?game=blast-0003&amp;autoplay=1'};
const before='Original intro\n👉 https://www.cheekycommodoregamer.co.uk/games/1942/\n\nOriginal chapters and links\n#tags';
test('only inserts beneath the canonical URL and is idempotent',()=>{
 const r=plan(route,'1942',before);assert.equal(r.status,'ready');
 assert.equal(r.description.replace('\n🕹️ CLICK TO PLAY: 1942\n'+route.shortUrl,''),before);
 assert.equal(plan(route,'1942',r.description).status,'unchanged');
});
test('migrates only the exact known backed-up long-link block',()=>{
 const block='\n🕹️ Play it here – directly in your browser:\n👉 https://www.cheekycommodoregamer.co.uk/emulator/c64/?game=blast-0003&autoplay=1';
 const old=before.replace('/games/1942/','/games/1942/'+block);
 assert.equal(plan(route,'1942',old).status,'hold');
 assert.equal(plan(route,'1942',old,block).description,plan(route,'1942',before).description);
 assert.equal(plan(route,'1942',old,block+'x').status,'hold');
});
test('holds ambiguous, foreign, repeated or absent anchors and oversized descriptions',()=>{
 for(const s of ['no anchor',before+'\n'+before,before.replace('/games/1942/','/games/1942/ extra'),before+'x'.repeat(5000)])assert.equal(plan(route,'1942',s).status,'hold');
 assert.equal(plan({...route,shortUrl:'https://example.com'},'1942',before).status,'hold');
 assert.equal(plan(route,'1942\nInjected',before).status,'hold');
});
test('retains the two recorded edition holds',()=>{
 for(const slug of ['master-of-magic','wonder-boy'])assert.equal(plan({...route,slug},slug,before).reason,'Unresolved runtime substitution edition');
});
test('accepts the exact canonical path without a trailing slash and preserves it',()=>{
 const old=before.replace('/games/1942/','/games/1942');
 const r=plan(route,'1942',old);assert.equal(r.status,'ready');
 assert.equal(r.description.replace('\n🕹️ CLICK TO PLAY: 1942\n'+route.shortUrl,''),old);
 assert.equal(plan(route,'1942',r.description).status,'unchanged');
 assert.equal(plan(route,'1942',old+'\n'+before).status,'hold');
});
test('known legacy game-info lines require exact video identities and remain unchanged',()=>{
 for(const [slug,id,url] of [['insects-in-space','rn_hzXvVYes','/game/insects-in-space'],['ollie-s-follies','V9JD67SRm8w','/games/ollies-follies/']]){
  const r={...route,slug,videoId:id,shortUrl:'https://www.cheekycommodoregamer.co.uk/play/'+slug+'/',fallback:'/games/'+slug+'/'};
  const old='Original intro\n👉 https://www.cheekycommodoregamer.co.uk'+url+'\n\nOriginal chapters';
  const p=plan(r,slug,old);assert.equal(p.status,'ready');
  assert.equal(p.description.replace('\n🕹️ CLICK TO PLAY: '+slug+'\n'+r.shortUrl,''),old);
  assert.equal(plan({...r,videoId:'abcdefghijk'},slug,old).status,'hold');
  assert.equal(plan(r,slug,p.description).status,'unchanged');
 }
});
