// Server-only synthetic integration candidate for the existing CCG backend
// verifyExisting proof contract. Never decodes a JWT, provisions a member,
// contacts Supabase, or authorises production ranking.
import {createHmac} from 'node:crypto';
import {createSessionAuthority} from './session-authority.mjs';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const zero='00000000-0000-0000-0000-000000000000';
const keys=['id','role','session_version','source_session_id'];
const validUuid=value=>typeof value==='string'&&uuid.test(value)&&value!==zero;
export const MEMBER_PRODUCTION_RELEASE_ENABLED=false;

/**
 * verifyExisting(context) is a TRUSTED synchronous server-side adapter to
 * the already-authenticated backend identity. It must re-verify the original
 * website/session on EVERY call. A parsed browser payload is never proof.
 * The current candidate accepts only a synthetic test verifier; no live
 * transport implementation is bundled or authorised.
 */
export function createSyntheticMemberResolver({mode,verifyExisting,bindingKey}={}){
  if(mode!=='synthetic-rehearsal'||MEMBER_PRODUCTION_RELEASE_ENABLED)
    throw new Error('Member integration is restricted to synthetic rehearsal');
  if(typeof verifyExisting!=='function')throw new TypeError('Trusted existing-member verifier required');
  if(!Buffer.isBuffer(bindingKey)||bindingKey.length<32||bindingKey.length>64)
    throw new TypeError('Separate private binding key required');
  const key=Buffer.from(bindingKey);
  return context=>{
    let proof;
    try{
      proof=verifyExisting(context);
      if(proof instanceof Promise){void proof.catch(()=>{});return null;}
      // Match the existing backend verifyExisting result. No raw JWT, email,
      // password, browser claims, admin role, or unsafe PHP integer accepted.
      if(!proof||typeof proof!=='object'||Array.isArray(proof)||
        Object.keys(proof).length!==keys.length||!keys.every(k=>Object.hasOwn(proof,k))||
        proof.role!=='member'||!validUuid(proof.id)||!validUuid(proof.source_session_id)||
        !Number.isSafeInteger(proof.session_version)||proof.session_version<0)return null;
      const fingerprint=createHmac('sha256',key).update(
        'ccg-music-fixture-member-binding-v1\0'+proof.id+'\0'+proof.source_session_id+'\0'+proof.session_version
      ).digest('hex');
      // A local authority sees only an opaque binding, never member UUID,
      // source session, generation, token or email. No guest fallback.
      return Object.freeze({kind:'member',id:fingerprint});
    }catch{return null;}
  };
}

export function createSyntheticMemberChallenge({
  mode,verifyExisting,bindingKey,clock,random,recordReceipt,maxSessions
}={}){
  const authenticate=createSyntheticMemberResolver({mode,verifyExisting,bindingKey});
  // Explicit options only: a caller cannot replace authenticate by passing
  // through arbitrary options or expose a leaderboard operation.
  return createSessionAuthority({authenticate,clock,random,recordReceipt,maxSessions});
}
