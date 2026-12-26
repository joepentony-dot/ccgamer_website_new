// Trusted orchestration contract only; no route, live rights authority, renderer or publish transport.
import {auditMediaRights} from './media-rights.mjs';
import {planMatch} from './production-plan.mjs';
import {withVerifiedAssets} from '../media-production/asset-preflight.mjs';
const fail=m=>{throw new Error(m);};
const revision=x=>typeof x==='string'&&x.length>0&&x.length<=128;
export async function withStagedMatch({root,matchId,readCurrent,clock,through,consume}){
 if(typeof readCurrent!=='function'||typeof clock!=='function'||typeof consume!=='function')fail('Trusted server adapters required');
 async function verified(){
  const input=await readCurrent();
  if(!revision(input?.stateRevision)||!revision(input?.rightsRevision)||!input.state)fail('Missing revision proof');
  const at=clock(),audit=auditMediaRights(input.catalogue,input.ledger,{at,through});
  const plan=planMatch({state:input.state,matchId,catalogue:audit.eligible,grants:audit.grants,reviewAt:at,plannedThrough:through,draftVotingSource:input.draftVotingSource});
  // Bind authoritative revisions, match+asset identities and rights grants; time itself may advance.
  const {reviewAt,...stable}=plan;
  return {plan,signature:JSON.stringify([input.stateRevision,input.rightsRevision,stable,audit.grants])};
 }
 const initial=await verified();
 return withVerifiedAssets({root,assets:initial.plan.players.flatMap(p=>[p.artwork,p.footage])},async(inputs,receipt)=>{
  if((await verified()).signature!==initial.signature)fail('Rights or match state changed before rendering');
  const result=await consume({plan:structuredClone(initial.plan),inputs,receipt,publishEnabled:false});
  if((await verified()).signature!==initial.signature)fail('Rights or match state changed during rendering');
  return result; // Private fixture result only. Caller must independently verify before any publication.
 });
}
