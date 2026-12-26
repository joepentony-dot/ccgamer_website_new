import {createAztecFirstGauntletBoundary} from './first-gauntlet-boundary.mjs?ccg_rev=20261226_aztec_owner_d64_local_v2';

// Local display only. A continuation keeps the first five-life result.
// Never grant a receipt or infer a fresh ranked attempt from a scorecard.
export function createAztecLocalAttempt({localDiagnosticMediaSha256}={}){
 let boundary=null,frame=0;
 return Object.freeze({
  observe(sample,display){
   const {ram,ran}=sample;
   // Preserve only an already confirmed local result on an idle callback.
   // Incomplete evidence still requires an uninterrupted sequence.
   if(ran===false&&ram?.[8]===1&&boundary?.final)return boundary.final;
   if(ran!==true||ram[8]!==1){boundary=null;return null;}
   const player=display?.kind==='scorecard'&&display.selectedPlayers===1?display.players[0]:null;
   if(player&&player.level===1&&player.phase===1&&player.score===0&&ram[2]===0&&
      (!boundary||boundary.phase==='invalid'||boundary.final?.score>0)){
    boundary=createAztecFirstGauntletBoundary({localDiagnosticMediaSha256});
    frame=0;
   }
   if(!boundary)return null;
   if(!boundary.final)boundary.observe({...sample,frame:++frame});
   return boundary.final;
  }
 });
}
