import test from 'node:test';
import assert from 'node:assert/strict';
import {mobileBezelSlots} from '../js/ccg-c64/artwork/mobile-bezel-geometry.mjs';
test('uses only spare space',()=>{
 const s={left:10,top:100,right:390,bottom:600};
 const g={left:10,top:200,right:390,bottom:470};
 assert.deepEqual(mobileBezelSlots(s,g),{upper:{left:0,top:0,width:380,height:96},lower:{left:0,top:374,width:380,height:126}});
});
test('hides panels on tight screens',()=>{
 const s={left:0,top:0,right:320,bottom:250};
 assert.deepEqual(mobileBezelSlots(s,{left:0,top:10,right:320,bottom:240}),{upper:null,lower:null});
});
test('rejects overflowing gameplay',()=>{
 assert.equal(mobileBezelSlots({left:0,top:0,right:320,bottom:250},{left:0,top:-1,right:320,bottom:240}),null);
});
test('rejects unsafe geometry options',()=>{
 const s={left:0,top:0,right:320,bottom:500};
 const g={left:0,top:100,right:320,bottom:350};
 for(const options of [{gap:-1},{gap:NaN},{minHeight:0},{minHeight:Infinity}]) assert.equal(mobileBezelSlots(s,g,options),null);
});

test('keeps full-width panels clear of touch controls',()=>{
 const s={left:0,top:0,right:320,bottom:600};
 const g={left:0,top:150,right:320,bottom:400};
 const controls=[{left:0,top:450,right:90,bottom:550}];
 assert.deepEqual(mobileBezelSlots(s,g,{exclusions:controls}),{upper:{left:0,top:0,width:320,height:146},lower:{left:0,top:554,width:320,height:46}});
});
test('ignores controls entirely outside stage horizontally',()=>{
 const s={left:0,top:0,right:320,bottom:600};
 const g={left:0,top:150,right:320,bottom:400};
 assert.deepEqual(mobileBezelSlots(s,g,{exclusions:[{left:320,top:0,right:400,bottom:600}]}),mobileBezelSlots(s,g));
});
test('hides occupied panels and rejects malformed exclusions',()=>{
 const s={left:0,top:0,right:320,bottom:600};
 const g={left:0,top:150,right:320,bottom:400};
 assert.equal(mobileBezelSlots(s,g,{exclusions:[{left:0,top:400,right:90,bottom:600}]}).lower,null);
 assert.equal(mobileBezelSlots(s,g,{exclusions:[{}]}),null);
});
