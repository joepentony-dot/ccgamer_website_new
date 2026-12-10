// Deterministic, restricted classic-script packaging for the ordered game loader.
// No network, no dependencies, no runtime auto-installation or polling.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const names=['controller-profiles','controller-capture','controller-slots','input-ownership','controller-input-boundary','controller-action-runtime','controller-settings-navigation','controller-settings','controller-gameplay-dispatch','controller-r219-external-port','controller-r219-keyboard-port','controller-r220-legacy-bridge','controller-r219-host','controller-r220-game-install'];
const modules=new Map();
for(const name of names)modules.set(name,fs.readFileSync(path.join(root,name+'.mjs'),'utf8'));
const id=createHash('sha256').update(JSON.stringify([...modules])).digest('hex');
const ready=new Set();let body='const modules=Object.create(null);\n';
for(const [name,source] of modules){
 const exports=[];
 const code=source.replace(/^import \{([^}]+)\} from '\.\/([^']+)\.mjs';$/gm,(_,imports,dependency)=>{
   if(!ready.has(dependency)||!imports.split(',').every(s=>/^\w+$/.test(s.trim())))throw Error('Unsupported import in '+name);
   return 'const {'+imports+'}=modules['+JSON.stringify(dependency)+'];';
 }).replace(/^export (const|function) (\w+)/gm,(_,type,key)=>{exports.push(key);return type+' '+key});
 if(/^\s*(import|export)\s/m.test(code)||!exports.length)throw Error('Unsupported module syntax in '+name);
 body+='modules['+JSON.stringify(name)+']=(()=>{\n'+code+'\nreturn Object.freeze({'+exports.join(',')+'});\n})();\n';ready.add(name);
}
const result='/* Generated from fourteen controller modules. Source identity '+id+' */\n(()=>{\n"use strict";\nconst build='+JSON.stringify(id)+';\nconst key="CCGDungeonControllerRuntime";\nif(Object.prototype.hasOwnProperty.call(globalThis,key)){if(globalThis[key]?.build===build)return;throw Error("Incompatible controller runtime already loaded");}\n'+body+'const api=Object.freeze({build,createControllerActionRuntime:modules["controller-action-runtime"].createControllerActionRuntime,createControllerSettings:modules["controller-settings"].createControllerSettings,createGameplayDispatch:modules["controller-gameplay-dispatch"].createGameplayDispatch,createExternalPort:modules["controller-r219-external-port"].createExternalPort,createKeyboardPort:modules["controller-r219-keyboard-port"].createKeyboardPort,createMovementWatchdogPort:modules["controller-r219-keyboard-port"].createMovementWatchdogPort,createControllerHost:modules["controller-r219-host"].createControllerHost,installGameController:modules["controller-r220-game-install"].installGameController,modules:Object.freeze(modules)});\nObject.defineProperty(globalThis,key,{value:api,writable:false,configurable:false});\n})();\n';
const output=path.resolve(root,'../../js/v10-42-controller-runtime-bundle.js');
if(process.argv.includes('--check')){if(fs.readFileSync(output,'utf8')!==result)throw Error('Generated bundle differs');console.log('Bundle matches source modules: '+id)}else{fs.writeFileSync(output,result);console.log('Generated bundle: '+id)}
