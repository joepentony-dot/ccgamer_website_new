import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../../js/v10-42-controller-runtime-bundle.js',import.meta.url),'utf8');
const env=vm.createContext({get navigator(){throw Error('unexpected hardware access')},get document(){throw Error('unexpected DOM access')},requestAnimationFrame(){throw Error('unexpected scheduling')}});
vm.runInContext(source,env);const api=env.CCGDungeonControllerRuntime;assert.ok(api);assert.equal(Object.keys(api.modules).length,14);assert.ok(Object.isFrozen(api));vm.runInContext(source,env);assert.equal(env.CCGDungeonControllerRuntime,api);
const names=['controller-profiles','controller-capture','controller-slots','input-ownership','controller-input-boundary','controller-action-runtime','controller-settings-navigation','controller-settings','controller-gameplay-dispatch','controller-r219-external-port','controller-r219-keyboard-port','controller-r220-legacy-bridge','controller-r219-host','controller-r220-game-install'];
for(const name of names){const esm=await import('./'+name+'.mjs');assert.deepEqual(Object.keys(api.modules[name]).sort(),Object.keys(esm).sort());}
const pad={index:0,id:'Classic fixture',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
const esm=(await import('./controller-action-runtime.mjs')).createControllerActionRuntime();const classic=api.createControllerActionRuntime();
const run=(r)=>{const frames=[];const options={context:'playing',active:true};frames.push(r.sample([pad],options));pad.buttons[0]={pressed:true,value:1};frames.push(r.sample([pad],options));pad.buttons[0]={pressed:false,value:0};frames.push(r.sample([pad],options));return JSON.stringify(frames)};assert.equal(run(esm),run(classic));
console.log('PASS classic bundle export parity, idle loading, idempotence and runtime output parity');
