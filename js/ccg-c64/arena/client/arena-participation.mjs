import {arenaIdentity,sameArenaSignIn} from './arena-supabase-transport.mjs?ccg_rev=20261227_arena_results_v1';
/** Browser-local, per-account Arena participation preference. Server authorization remains authoritative. */
export function createArenaParticipation({win,onChange=()=>{},onInvalidate=()=>{}}){
 let identity=null,state=Object.freeze({mode:"checking"}),generation=0,disposed=false;
 const key=id=>"ccg.arena.participation.v1."+id;
 const read=id=>{try{return win.localStorage.getItem(key(id))==="yes";}catch{return false;}};
 function publish(next){state=Object.freeze(next);try{onChange(state);}catch{}}
 function invalidate(){identity=null;generation++;try{onInvalidate();}catch{}}
 async function refresh(){
  if(disposed)return false;
  const g=++generation;
  try{
   const client=await win.ccgSupabase?.getClient?.();
   const first=await client?.auth?.getSession?.();
   if(disposed||g!==generation)return false;
   if(!first||first.error){publish({mode:"checking"});return false;}
   const id=first.data?.session?.user?.id;
   if(!id){if(state.memberId)invalidate();publish({mode:"guest"});return true;}
   const auth=win.ccgCommunityAuth;
   const profile=auth?.getProfileReady?await auth.getProfileReady():auth?.getProfile?.();
   const again=await client.auth.getSession();
   if(disposed||g!==generation)return false;
   if(again?.error||again?.data?.session?.user?.id!==id||profile?.id!==id||typeof profile.display_name!=="string"||!profile.display_name.trim()){
    invalidate();publish({mode:"checking"});return false;
   }
   const name=profile.display_name;
   if(state.memberId&&(state.memberId!==id||state.displayName!==name))invalidate();
   const next=arenaIdentity(again.data.session);
   if(identity&&(!next||next.sid!==identity.sid))invalidate();
   identity=next;
   const consent=read(id);
   publish({mode:consent?"ranked":"local",memberId:id,displayName:name,consent});return true;
  }catch{if(!disposed&&g===generation){invalidate();publish({mode:"checking"});}return false;}
 }
 function setEnabled(enabled){
  if(disposed||!state.memberId||typeof enabled!=="boolean")return false;
  const id=state.memberId,name=state.displayName;
  try{win.localStorage.setItem(key(id),enabled?"yes":"no");}catch{if(enabled)return false;}
  if(state.consent!==enabled){const prior=identity;invalidate();identity=prior;}
  publish({mode:enabled?"ranked":"local",memberId:id,displayName:name,consent:enabled});return true;
 }
 function authChanged(e){if(e?.detail?.event==="TOKEN_REFRESHED"&&sameArenaSignIn(e,identity))return;
  if(sameArenaSignIn(e,identity)&&state.memberId===identity.id&&read(identity.id)===state.consent){void refresh();return;}
  invalidate();publish({mode:"checking"});void refresh();}
 function storageChanged(e){if(e?.key===null||e?.key===key(state.memberId)){invalidate();publish({mode:"checking"});void refresh();}}
 win.addEventListener?.("ccg:auth-changed",authChanged);
 win.addEventListener?.("storage",storageChanged);
 return Object.freeze({getState:()=>state,refresh,setEnabled,dispose(){if(disposed)return;disposed=true;invalidate();win.removeEventListener?.("ccg:auth-changed",authChanged);win.removeEventListener?.("storage",storageChanged);}});
}
