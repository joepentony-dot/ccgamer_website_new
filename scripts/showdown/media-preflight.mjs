import {planMatch} from './production-plan.mjs';
import {verifyAssetBytes} from '../media-production/asset-preflight.mjs';
// Recompute approved plan from trusted fresh ledger and state; no caller-supplied plan authorizes assets.
export async function preflightMatch(input,{root,maxBytes,maxTotalBytes}={}){
 const plan=planMatch(input);
 const bytes=await verifyAssetBytes({root,assets:plan.players.flatMap(p=>[p.artwork,p.footage]),maxBytes,maxTotalBytes});
 return {plan,bytes,mode:'private-preflight',publishEnabled:false};
}
