import test from 'node:test';import assert from 'node:assert/strict';import {createSettingsNavigation} from './controller-settings-navigation.mjs';
const pad=(pressed=[],axes=[0,0],id='a')=>({index:0,id,connected:true,mapping:'standard',axes,buttons:Array.from({length:16},(_,i)=>({pressed:pressed.includes(i),value:+pressed.includes(i)}))});
const run=(frames)=>{const nav=createSettingsNavigation();return frames.map(([p,o])=>nav.sample(p,o));};const n=pad();
for(const [name,frames,expected] of [
 ['held confirm cannot activate on entry',[[pad([0])],[n],[pad([0])],[n]],[null,null,null,'confirm']],
 ['back activates on release',[[n],[pad([1])],[pad([1])],[n]],[null,null,null,'back']],
 ['direction edge not repeated',[[n],[pad([13])],[pad([13])],[n],[pad([13])]],[null,'down',null,null,'down']],
 ['analogue up',[[n],[pad([],[0,-1])]],[null,'up']],
 ['D-pad overrides analogue',[[n],[pad([12],[0,1])]],[null,'up']],
 ['capture disables menu',[[n],[pad([0]),{enabled:false}],[n,{enabled:false}],[pad([0])],[n]],[null,null,null,null,null]],
 ['phase transition cancels pending confirm',[[n,{context:'review'}],[pad([0]),{context:'review'}],[n,{context:'applied'}]],[null,null,null]],
 ['hotplug cancels pending confirm',[[n],[pad([0])],[pad([], [0,0],'b')]],[null,null,null]],
 ['disconnect cancels pending confirm',[[n],[pad([0])],[null],[n]],[null,null,null,null]],
 ['chord cancels confirmation',[[n],[pad([0])],[pad([0,1])],[n]],[null,null,null,null]],
 ['direction during confirm cancels',[[n],[pad([0])],[pad([0],[1,0])],[n]],[null,null,null,null]],
 ['opposed directions do not navigate',[[n],[pad([12,13])],[n]],[null,null,null]],
 ['diagonal rejected',[[n],[pad([],[1,1])],[n]],[null,null,null]],
 ['invalid axis disarms',[[n],[pad([],[NaN,0])],[pad([0])],[n]],[null,null,null,null]]
])test(name,()=>assert.deepEqual(run(frames),expected));
