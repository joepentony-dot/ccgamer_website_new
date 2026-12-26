// Isolated candidate for the shared observed-game host. NOT mounted, admitted,
// or network-capable. A caller must create a new instance after exact-media
// verification on a genuinely fresh machine, never a continued scorecard.
import {createAztecFirstGauntletBoundary} from './first-gauntlet-boundary.mjs?ccg_rev=20261226_aztec_owner_d64_local_v2';
import {readAztecScorecard,readAztecLocalScore} from '../../view/future-local-score.mjs';
const KINDS=new Set(['aztec-first-gauntlet-evidence','aztec-second-challenge-evidence',
 'aztec-third-challenge-evidence','aztec-fourth-challenge-evidence',
 'aztec-fifth-challenge-evidence','aztec-sixth-challenge-evidence','aztec-seventh-challenge-evidence']);
export const isAztecFreshScorecard=({ram,screenBase,vic}={})=>{
 if(!(ram instanceof Uint8Array)||ram.length!==65536||ram[8]!==1||ram[3]!==0x31||ram[2]!==0||ram.subarray(0x60,0x68).some(x=>x!==0))return false;
 const p=readAztecScorecard(ram,screenBase,vic)?.players[0];
 return p?.slot===1&&p.score===0&&p.level===1&&p.phase===1;
};
export function createAztecRankedObserverCandidate({mediaVerified=false,freshMachine=false}={}){
 if(mediaVerified!==true||freshMachine!==true)return null;
 let phase='waiting',boundary=null,readyCount=0,index=0,wait=0,spent=false,reason=null;
 const fail=r=>{phase='invalid';spent=true;readyCount=0;reason=r;return null;};
 function reset(){
  // The shared host may reset on sign-out. It cannot certify a new machine.
  // Once armed/played, a new verified instance is required to start again.
  if(spent||['armed','running','completed','invalid'].includes(phase)){fail('fresh-machine-required');return;}
  phase='waiting';boundary=null;readyCount=0;index=0;wait=0;reason=null;
 }
 return Object.freeze({
  get phase(){return phase;},get canArm(){return phase==='waiting'&&!spent&&readyCount===25;},get invalidReason(){return reason;},
  reset,abandonLocal(){if(phase==='waiting')fail('local-start');},arm(){if(!this.canArm)return false;spent=true;phase='armed';wait=0;return true;},
  observe(sample,ran=true){
   if(phase==='completed'||phase==='invalid')return null;
   if(ran!==true||sample?.ran===false||!(sample?.ram instanceof Uint8Array)||sample.ram.length!==65536)return fail('frame-not-run');
   const {ram,screenBase,vic}=sample;
   if(ram[8]===2)return fail('two-player');
   if(phase==='waiting'){
    if(!isAztecFreshScorecard(sample)){
     const live=readAztecLocalScore(ram,screenBase,vic);
     if(boundary||live?.kind==='live-ram'||live?.kind==='scorecard')return fail('nonfresh-or-unarmed-run');
     return null;
    }
    if(!boundary)boundary=createAztecFirstGauntletBoundary();
    boundary.observe({ram,screenBase,vic,ran:true,frame:++index});
    if(boundary.phase!=='ready')return fail('initial-card-code-mismatch');
    readyCount=Math.min(25,readyCount+1);return null;
   }
   if(++wait>600&&phase==='armed')return fail('start-timeout');
   const event=boundary.observe({ram,screenBase,vic,ran:true,frame:++index});
   if(boundary.phase==='invalid')return fail('native-boundary');
   if(phase==='armed'){
    if(boundary.phase==='gauntlet'){phase='running';return null;}
    if(boundary.phase!=='ready')return fail('unexpected-start');
    return null;
   }
   if(event){
    if(!KINDS.has(event.kind)||event.verified!==false||event.eligibleForSubmission!==false||
      !Number.isSafeInteger(event.score)||event.score<0||event.score>99999999||event.stableFrames!==25||boundary.phase!=='completed')return fail('terminal-evidence-invalid');
    phase='completed';
    // Match the shared host's local candidate contract, not an authenticated receipt.
    return event.score===0?null:Object.freeze({kind:'aztec-crt-local-final-candidate',score:event.score,stableFrames:25,verified:false,eligibleForSubmission:false});
   }
   return null;
  }
 });
}
