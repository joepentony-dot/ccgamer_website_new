import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
const root=process.argv[2];assert.ok(root,'Extracted archive root required');
for(const trial of ['one-player-first-failure','two-player-first-failure']){
 const observer=createAztecFirstGauntletBoundary(); let events=[];
 for(let frame=940;frame<=1500;frame++){
 const path=`${root}/ram-evidence/${trial}/${trial}-${String(frame).padStart(5,'0')}`;
 const m=JSON.parse(readFileSync(path+'.json'));const ram=readFileSync(path+'.ram');
 assert.equal(m.frame,frame); assert.equal(ram.length,65536);assert.equal(createHash('sha256').update(ram).digest('hex'),m.ramSha256);
 const old=observer.phase;const event=observer.observe({ram,screenBase:m.screen.base,vic:m.vic,ran:true,frame});
 if(old!==observer.phase)console.log(trial,frame,old,'->',observer.phase);
 if(event)events.push(event);
 }
 console.log(trial,JSON.stringify(events));
 if(process.argv.includes('--expect')) { if(trial.startsWith('one')){assert.deepEqual(events,[{kind:'aztec-first-gauntlet-evidence',score:10,frame:1423,stableFrames:25,verified:false,eligibleForSubmission:false}]);}else{assert.equal(events.length,0);assert.equal(observer.phase,'invalid');}}
}
