import {arenaIdentity,sameArenaSignIn,createArenaSupabaseTransport} from './arena-supabase-transport.mjs?ccg_rev=20261229_community_arena_v1';
/** Browser-local, per-account Arena participation preference. Server authorization remains authoritative. */
export function createArenaParticipation({win,onChange=()=>{},onInvalidate=()=>{}}){
 let identity=null,state=Object.freeze({mode:"checking"}),generation=0,disposed=false;
 // Keep the last confirmed binding for invalidation only. A transient
 // session error hides the member from callers without granting a new run.
 let lastMember=null,startEpoch=0;
 let pendingLookup=null,lastRetry=-Infinity;
 const clock=()=>win.performance?.now?.()??Date.now();
 // A failed membership read must be recoverable without changing tabs.
 // Never queue a start or adopt the press that requested this refresh.
 function retryMembership(){
  if(disposed||state.mode!=="checking")return;
  const now=clock();
  if(pendingLookup?.generation===generation&&now-pendingLookup.at<10000)return;
  if(now-lastRetry<1000)return;
  lastRetry=now;
  void refresh();
 }
 const key=id=>"ccg.arena.participation.v1."+id;
 const read=id=>{try{return win.localStorage.getItem(key(id))==="yes";}catch{return false;}};
 function publish(next){
  state=Object.freeze(next);
  if(next.memberId)lastMember=state;
  try{onChange(state);}catch{}
 }
 function invalidate(){startEpoch++;lastMember=null;identity=null;generation++;try{onInvalidate();}catch{}}
 function consentLost(){return lastMember?.consent===true&&!read(lastMember.memberId);}
 async function refresh(){
  if(disposed)return false;
  // Focus can precede the storage event. Retire an unfinished run before
  // waiting for auth, then check again when the profile lookup completes.
  if(consentLost()){invalidate();publish({mode:"checking"});}
  const g=++generation;
  pendingLookup={generation:g,at:clock()};
  try{
   const client=await win.ccgSupabase?.getClient?.();
   if(disposed||g!==generation)return false;
   const first=await client?.auth?.getSession?.();
   if(disposed||g!==generation)return false;
   if(!first||first.error){if(consentLost())invalidate();publish({mode:"checking"});return false;}
   const id=first.data?.session?.user?.id;
   if(!id){if(lastMember)invalidate();publish({mode:"guest"});return true;}
   const auth=win.ccgCommunityAuth;
   // Standalone emulator pages load the shared client without the community
   // modal. Never auto-create a missing profile or substitute a metadata name.
   let profile,standalone=null;
   if(auth?.getProfileReady)profile=await auth.getProfileReady();
   else if(auth?.getProfile)profile=auth.getProfile();
   else if(!auth&&win.location?.origin==='https://www.cheekycommodoregamer.co.uk'&&
     win.CCG_SUPABASE_URL?.replace(/\/$/,'')==='https://lcslgxpgmttaexsorxik.supabase.co'){
    standalone=arenaIdentity(first.data.session);
    if(standalone&&client.from){
     const result=await client.from('profiles').select('id,display_name').eq('id',id).maybeSingle();
     if(!result?.error)profile=result?.data;
    }
   }
   if(disposed||g!==generation)return false;
   const again=await client.auth.getSession();
   if(disposed||g!==generation)return false;
   const next=arenaIdentity(again?.data?.session);
   if(again?.error||again?.data?.session?.user?.id!==id||(standalone&&next?.sid!==standalone.sid)||profile?.id!==id||typeof profile.display_name!=="string"||!profile.display_name.trim()){
    invalidate();publish({mode:"checking"});return false;
   }
   const name=profile.display_name,consent=read(id);
   if(lastMember&&(lastMember.memberId!==id||lastMember.displayName!==name||(lastMember.consent&&!consent)))invalidate();
   if(identity&&(!next||next.sid!==identity.sid))invalidate();
   identity=next;
   publish({mode:consent?"ranked":"local",memberId:id,displayName:name,consent});return true;
  }catch{if(!disposed&&g===generation){invalidate();publish({mode:"checking"});}return false;}
  finally{if(pendingLookup?.generation===g)pendingLookup=null;}
 }
 function setEnabled(enabled){
  if(disposed||!state.memberId||typeof enabled!=="boolean")return false;
  const id=state.memberId,name=state.displayName;
  try{win.localStorage.setItem(key(id),enabled?"yes":"no");}catch{if(enabled)return false;}
  if(state.consent!==enabled){const prior=identity;invalidate();identity=prior;}
  publish({mode:enabled?"ranked":"local",memberId:id,displayName:name,consent:enabled});return true;
 }
 // Capture the consent boundary before any asynchronous auth read. A
 // matching refresh can replace the token, never the member or session.
 function makeTransport(options,open=createArenaSupabaseTransport){
  const epoch=startEpoch,owner=identity,name=state.displayName;
  // The storage event can lag behind a reply in another tab. Check only
  // at receipt boundaries, never in the per-frame observer.
  function consentCurrent(){
   if(disposed||epoch!==startEpoch||!owner)return false;
   if(read(owner.id))return true;
   const prior=identity,member=state;
   invalidate();
   if(member.memberId===owner.id){
    identity=prior;
    publish({...member,mode:"local",consent:false});
   }
   return false;
  }
  function startIdentity(publishName){
   if(disposed||epoch!==startEpoch||!owner||state.mode!=="ranked"||state.consent!==true||
      state.memberId!==owner.id||identity?.sid!==owner.sid||name!==state.displayName||
      publishName!==name||!consentCurrent())return null;
   return {id:owner.id,sid:owner.sid};
  }
  return open({...options,startIdentity,consentCurrent});
 }
 function authChanged(e){if(e?.detail?.event==="TOKEN_REFRESHED"&&sameArenaSignIn(e,identity))return;
  if(sameArenaSignIn(e,identity)&&state.memberId===identity.id&&read(identity.id)===state.consent){void refresh();return;}
  invalidate();publish({mode:"checking"});void refresh();}
 function storageChanged(e){if(e?.key===null||e?.key===key(lastMember?.memberId)){invalidate();publish({mode:"checking"});void refresh();}}
 win.addEventListener?.("ccg:auth-changed",authChanged);
 win.addEventListener?.("storage",storageChanged);
 return Object.freeze({getState:()=>state,refresh,retryMembership,setEnabled,makeTransport,dispose(){if(disposed)return;disposed=true;invalidate();win.removeEventListener?.("ccg:auth-changed",authChanged);win.removeEventListener?.("storage",storageChanged);}});
}
