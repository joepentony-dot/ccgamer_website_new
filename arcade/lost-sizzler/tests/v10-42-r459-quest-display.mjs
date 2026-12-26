import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const s=fs.readFileSync(new URL('../js/game-play.js',import.meta.url),'utf8');
const c=vm.createContext({});vm.runInContext(s.slice(s.indexOf('function r459QuestDisplay('),s.indexOf('function r418OpenDialogue(')),c);
const d=(action,progress,goal=4)=>c.r459QuestDisplay({action,progress,quest:{goal}});
assert.equal(d('progress',2).remaining,2);assert.equal(d('progress',-2).progress,0);assert.equal(d('claim',9).progress,4);assert.equal(d('done',4).status,'Reward collected');assert.equal(d('accept',0).status,'Available contract');assert.equal(d('claim',4).status,'Ready to claim');assert.equal(c.r459QuestDisplay({}),null);assert.equal(d('progress',NaN,0).goal,1);console.log('R459: 8 display assertions passed');
